import type * as ToneModule from 'tone'
import { audio } from '../audio/AudioManager'
import { barSeconds, type Note, notesOf, type Song, songSeconds } from './chart'
import { type Rating, Score, type Windows } from './judge'

const LEAD_IN = 2.4
/** Segundos que una nota tarda en llegar a la línea. */
const APPROACH = 1.7
const COLORS = ['#f4c66a', '#e27a66', '#7fcfc0', '#b9a5ee'] as const
const KEY_LABELS = ['D', 'F', 'J', 'K'] as const

export interface RhythmResult { accuracy: number; best: number; perfect: number; good: number; miss: number }

interface Burst { lane: number; age: number; rating: Rating }

/** Canción en curso. El reloj es el del audio; sin audio, el del navegador. */
export class RhythmGame {
  readonly score: Score
  onRating: (rating: Rating) => void = () => {}
  onEnd: (result: RhythmResult) => void = () => {}
  private readonly song: Song
  private readonly notes: readonly Note[]
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private readonly tone = audio.engine
  private readonly voices: ToneModule.ToneAudioNode[] = []
  private readonly pressedAt = [-9, -9, -9, -9]
  private bursts: Burst[] = []
  private frame = 0
  private ended = false
  private paused = false
  /** Reloj de reserva, en segundos del navegador. */
  private origin = performance.now() / 1000
  private frozen = 0
  private last = 0
  /** Hora de audio en que arranca la canción. */
  private startsAt = 0
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(canvas: HTMLCanvasElement, song: Song, windows: Windows) {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D no disponible')
    this.canvas = canvas
    this.ctx = ctx
    this.song = song
    this.notes = notesOf(song)
    this.score = new Score(this.notes, windows)
    audio.setExclusive(true)
    if (this.tone) this.schedule(this.tone)
    this.frame = requestAnimationFrame(this.tick)
  }

  /** Segundo audible de la canción; negativo durante la cuenta de entrada. */
  get time(): number {
    if (this.paused) return this.frozen
    if (!this.tone) return performance.now() / 1000 - this.origin - LEAD_IN
    const context = this.tone.getContext()
    const raw = context.rawContext as AudioContext
    // `immediate` es lo que suena ahora; `now` va adelantado para programar.
    const heard = this.tone.immediate()
    // Hasta que arranca la canción, el transporte aún cuenta la música de la zona.
    const seconds = heard < this.startsAt ? 0 : this.tone.getTransport().getSecondsAtTime(heard)
    return seconds - LEAD_IN - (raw.outputLatency || 0)
  }

  private schedule(tone: typeof ToneModule): void {
    const transport = tone.getTransport()
    transport.stop()
    transport.cancel()
    transport.position = 0
    const out = audio.musicOut
    const lead = new tone.PolySynth(tone.Synth, {
      volume: -13, oscillator: { type: 'triangle' }, envelope: { attack: 0.005, decay: 0.25, sustain: 0.15, release: 0.5 },
    })
    const bass = new tone.MonoSynth({
      volume: -17, oscillator: { type: 'triangle' }, envelope: { attack: 0.01, decay: 0.3, sustain: 0.4, release: 0.2 },
      filterEnvelope: { attack: 0.01, decay: 0.2, sustain: 0.4, baseFrequency: 160, octaves: 2 },
    })
    const kick = new tone.MembraneSynth({ volume: -13, octaves: 5, pitchDecay: 0.04 })
    const hat = new tone.NoiseSynth({ volume: -30, envelope: { attack: 0.001, decay: 0.05, sustain: 0 } })
    for (const voice of [lead, bass, kick, hat]) {
      if (out) voice.connect(out)
      else voice.toDestination()
      this.voices.push(voice)
    }
    for (const note of this.notes) transport.schedule((t) => lead.triggerAttackRelease(note.pitch, 0.25, t), LEAD_IN + note.time)
    const beat = 60 / this.song.bpm
    for (let i = 4; i > 0; i--) transport.schedule((t) => hat.triggerAttackRelease(0.05, t), LEAD_IN - i * beat)
    this.song.bars.forEach((_, b) => {
      const chord = this.song.chords[b % this.song.chords.length]
      if (!chord) return
      const start = LEAD_IN + b * barSeconds(this.song)
      for (let q = 0; q < 4; q++) {
        const at = start + q * beat
        if (q % 2 === 0) transport.schedule((t) => kick.triggerAttackRelease(55, 0.15, t), at)
        transport.schedule((t) => bass.triggerAttackRelease(chord.root / (q === 3 ? 1.335 : 2), beat * 0.8, t), at)
        transport.schedule((t) => hat.triggerAttackRelease(0.05, t), at + beat / 2)
      }
    })
    this.startsAt = tone.now()
    transport.start(this.startsAt)
  }

  press(lane: number): void {
    if (this.paused || this.ended) return
    const now = this.time
    this.pressedAt[lane] = now
    const rating = this.score.press(lane, now)
    if (!rating) return
    this.bursts.push({ lane, age: 0, rating })
    this.onRating(rating)
  }

  setPaused(paused: boolean): void {
    if (paused === this.paused || this.ended) return
    if (paused) {
      this.frozen = this.time
      this.tone?.getTransport().pause()
    } else {
      this.origin = performance.now() / 1000 - this.frozen - LEAD_IN
      this.tone?.getTransport().start()
    }
    this.paused = paused
  }

  dispose(): void {
    cancelAnimationFrame(this.frame)
    this.ended = true
    const transport = this.tone?.getTransport()
    transport?.stop()
    transport?.cancel()
    for (const voice of this.voices) voice.dispose()
    audio.setExclusive(false)
  }

  private readonly tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick)
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    const { time } = this
    if (!this.paused && !this.ended) {
      for (const lane of this.score.expire(time)) {
        this.bursts.push({ lane, age: 0, rating: 'miss' })
        this.onRating('miss')
      }
      for (const burst of this.bursts) burst.age += dt
      this.bursts = this.bursts.filter((b) => b.age < 0.5)
      if (time > songSeconds(this.song) + 0.4) {
        this.ended = true
        const { score } = this
        this.onEnd({ accuracy: score.accuracy, best: score.best, perfect: score.count('perfect'), good: score.count('good'), miss: score.count('miss') })
      }
    }
    this.draw(time)
  }

  private draw(time: number): void {
    const { canvas, ctx } = this
    const ratio = window.devicePixelRatio || 1
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    const beat = 60 / this.song.bpm
    const phase = (((time / beat) % 1) + 1) % 1
    const pulse = this.calm ? 0 : (1 - phase) ** 3
    const lane = Math.min(110, w / 4.4)
    const left = w / 2 - lane * 2
    const line = h - 90

    // Sala de cine: haz de luz y telones que respiran con el tempo.
    ctx.fillStyle = '#140a22'
    ctx.fillRect(0, 0, w, h)
    const beam = ctx.createLinearGradient(0, 0, 0, line)
    beam.addColorStop(0, `rgba(255,232,180,${0.2 + pulse * 0.12})`)
    beam.addColorStop(1, 'rgba(255,232,180,.03)')
    ctx.fillStyle = beam
    ctx.beginPath()
    ctx.moveTo(w / 2 - lane * 0.6, 0)
    ctx.lineTo(w / 2 + lane * 0.6, 0)
    ctx.lineTo(w / 2 + lane * 2.6, h)
    ctx.lineTo(w / 2 - lane * 2.6, h)
    ctx.fill()
    const curtain = Math.max(0, left - 24)
    for (let i = 0; i * 26 < curtain; i++) {
      ctx.fillStyle = i % 2 ? '#7a2438' : '#5e1a2e'
      const sway = Math.sin(time * 1.2 + i) * 3 + pulse * 3
      ctx.fillRect(i * 26, 0, 27, h - 20 + sway)
      ctx.fillRect(w - (i + 1) * 26, 0, 27, h - 20 + sway)
    }

    for (let i = 0; i < 4; i++) {
      const x = left + i * lane
      const since = time - (this.pressedAt[i] ?? -9)
      const lit = since >= 0 && since < 0.16 ? 1 - since / 0.16 : 0
      ctx.fillStyle = `rgba(16,21,43,${0.72 - lit * 0.35})`
      ctx.fillRect(x + 2, 0, lane - 4, h)
      ctx.strokeStyle = COLORS[i] ?? '#fff'
      ctx.lineWidth = 3 + lit * 4 + pulse * 1.5
      ctx.beginPath()
      ctx.roundRect(x + 10, line - 15, lane - 20, 30, 8)
      ctx.stroke()
      ctx.fillStyle = '#f3f0ff'
      ctx.font = '20px "Trebuchet MS", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(KEY_LABELS[i] ?? '', x + lane / 2, line + 50)
    }
    this.notes.forEach((note, i) => {
      if (this.score.ratings[i] !== null) return
      const y = line - ((note.time - time) / APPROACH) * line
      if (y < -30 || y > h + 30) return
      ctx.fillStyle = COLORS[note.lane] ?? '#fff'
      ctx.beginPath()
      ctx.roundRect(left + note.lane * lane + 12, y - 12, lane - 24, 24, 7)
      ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,.55)'
      ctx.fillRect(left + note.lane * lane + 20, y - 8, lane - 40, 4)
    })
    for (const burst of this.bursts) {
      const t = burst.age / 0.5
      const x = left + (burst.lane + 0.5) * lane
      ctx.globalAlpha = 1 - t
      ctx.strokeStyle = burst.rating === 'miss' ? '#7b83a6' : COLORS[burst.lane] ?? '#fff'
      ctx.lineWidth = burst.rating === 'perfect' ? 5 : 2.5
      ctx.beginPath()
      ctx.arc(x, line, 18 + t * (burst.rating === 'miss' ? 12 : 52), 0, Math.PI * 2)
      ctx.stroke()
      if (burst.rating === 'perfect' && !this.calm) {
        ctx.fillStyle = '#fff4d0'
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2
          ctx.fillRect(x + Math.cos(a) * t * 70 - 2, line + Math.sin(a) * t * 70 - 2, 4, 4)
        }
      }
      ctx.globalAlpha = 1
    }
  }
}
