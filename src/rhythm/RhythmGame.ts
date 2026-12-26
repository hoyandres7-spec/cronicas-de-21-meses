import type * as ToneModule from 'tone'
import { audio } from '../audio/AudioManager'
import { barSeconds, type Note, notesOf, type Song, songSeconds } from './chart'
import { type Rating, Score, type Windows } from './judge'

const LEAD_IN = 2.4
/** Segundos que una nota tarda en llegar desde el horizonte hasta la línea. */
const APPROACH = 1.75
const COLORS = ['#f4c66a', '#e27a66', '#7fcfc0', '#b9a5ee'] as const
const KEY_LABELS = ['D', 'F', 'J', 'K'] as const
const MAX_PARTICLES = 160

export interface RhythmResult { accuracy: number; best: number; perfect: number; good: number; miss: number }

export interface HighwayLayout {
  w: number
  h: number
  horizonY: number
  hitY: number
  topHalfW: number
  bottomHalfW: number
}

interface Burst { lane: number; age: number; rating: Rating }

interface RhythmParticle {
  x: number
  y: number
  vx: number
  vy: number
  gravity: number
  age: number
  life: number
  size: number
  color: string
  star: boolean
}

export function makeHighwayLayout(w: number, h: number): HighwayLayout {
  return {
    w,
    h,
    horizonY: Math.max(46, h * 0.16),
    hitY: h - 92,
    topHalfW: Math.min(w * 0.16, 114),
    bottomHalfW: Math.min(w * 0.45, 250),
  }
}

export function perspectiveDepth(progress: number): number {
  if (progress <= 0) return 0
  if (progress <= 1) return progress ** 1.45
  return 1 + (progress - 1) * 1.45
}

export function highwayRow(layout: HighwayLayout, progress: number): {
  y: number
  halfW: number
  laneW: number
  scale: number
} {
  const p = perspectiveDepth(progress)
  const y = layout.horizonY + (layout.hitY - layout.horizonY) * p
  const halfW = layout.topHalfW + (layout.bottomHalfW - layout.topHalfW) * p
  return { y, halfW, laneW: (halfW * 2) / 4, scale: 0.48 + p * 0.52 }
}

/** Pulso normalizado (0..1) sincronizado al BPM exacto de `chart.ts`. */
export function beatPulse(time: number, bpm: number): number {
  const beat = 60 / bpm
  const phase = (((time / beat) % 1) + 1) % 1
  return (1 - phase) ** 3
}

/** Canción en curso. El reloj es el del audio; sin audio, el del navegador. */
export class RhythmGame {
  readonly score: Score
  onRating: (rating: Rating) => void = () => {}
  onEnd: (result: RhythmResult) => void = () => {}
  /** Se llama en cada frame para pulsar el contador de combo sin tocar estado React. */
  onPulse: (pulse: number) => void = () => {}
  private readonly song: Song
  private readonly notes: readonly Note[]
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D
  private readonly tone = audio.engine
  private readonly getOffsetMs: () => number
  private readonly voices: ToneModule.ToneAudioNode[] = []
  private analyser: ToneModule.Analyser | null = null
  private readonly pressedAt = [-9, -9, -9, -9]
  private bursts: Burst[] = []
  private readonly particles: RhythmParticle[] = []
  private waveEnergy = 0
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

  constructor(
    canvas: HTMLCanvasElement,
    song: Song,
    windows: Windows,
    getOffsetMs: () => number = () => 0,
  ) {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D no disponible')
    this.canvas = canvas
    this.ctx = ctx
    this.song = song
    this.notes = notesOf(song)
    this.getOffsetMs = getOffsetMs
    this.score = new Score(this.notes, windows)
    audio.setExclusive(true)
    if (this.tone) this.schedule(this.tone)
    this.frame = requestAnimationFrame(this.tick)
  }

  /** Segundo audible de la canción compensando `outputLatency` y calibración Bluetooth. */
  get time(): number {
    if (this.paused) return this.frozen
    const offsetSec = Math.min(0.25, Math.max(-0.25, this.getOffsetMs() / 1000))
    if (!this.tone) return performance.now() / 1000 - this.origin - LEAD_IN - offsetSec
    const context = this.tone.getContext()
    const raw = context.rawContext as AudioContext
    // `immediate` es lo que suena ahora; `now` va adelantado para programar.
    const heard = this.tone.immediate()
    // Hasta que arranca la canción, el transporte aún cuenta la música de la zona.
    const seconds = heard < this.startsAt ? 0 : this.tone.getTransport().getSecondsAtTime(heard)
    return seconds - LEAD_IN - (raw.outputLatency || 0) - offsetSec
  }

  private schedule(tone: typeof ToneModule): void {
    const transport = tone.getTransport()
    transport.stop()
    transport.cancel()
    transport.position = 0
    const out = audio.musicOut
    try {
      if (typeof tone.Analyser === 'function' && out) {
        this.analyser = new tone.Analyser('waveform', 64)
        out.connect(this.analyser)
      }
    } catch {
      this.analyser = null
    }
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
    this.registerBurst(lane, rating)
    this.onRating(rating)
  }

  private registerBurst(lane: number, rating: Rating): void {
    this.bursts.push({ lane, age: 0, rating })
    if (rating === 'perfect') this.waveEnergy = Math.min(1, this.waveEnergy + 0.55)
    else if (rating === 'good') this.waveEnergy = Math.min(1, this.waveEnergy + 0.28)
    else this.waveEnergy = Math.max(0, this.waveEnergy - 0.18)

    if (this.calm) return
    const layout = makeHighwayLayout(this.canvas.clientWidth || 640, this.canvas.clientHeight || 360)
    const row = highwayRow(layout, 1)
    const x = layout.w / 2 - row.halfW + (lane + 0.5) * row.laneW
    const y = row.y
    const laneColor = COLORS[lane] ?? '#fff'

    const count = rating === 'perfect' ? 16 : rating === 'good' ? 8 : 5
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift()
      if (rating === 'perfect') {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.28
        const spd = 90 + Math.random() * 115
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 42,
          gravity: 170,
          age: 0,
          life: 0.42 + Math.random() * 0.26,
          size: 3 + Math.random() * 2.5,
          color: i % 3 === 0 ? '#fff8dc' : i % 3 === 1 ? '#ffe07a' : laneColor,
          star: i % 2 === 0,
        })
      } else if (rating === 'good') {
        const a = -Math.PI + ((i + 0.5) / count) * Math.PI
        const spd = 65 + Math.random() * 65
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 20,
          gravity: 140,
          age: 0,
          life: 0.34 + Math.random() * 0.16,
          size: 2.5 + Math.random() * 1.5,
          color: i % 2 === 0 ? '#a9c86a' : laneColor,
          star: false,
        })
      } else {
        this.particles.push({
          x: x + (Math.random() - 0.5) * 28,
          y: y + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 34,
          vy: 18 + Math.random() * 34,
          gravity: 180,
          age: 0,
          life: 0.32 + Math.random() * 0.18,
          size: 2.5,
          color: i % 2 === 0 ? '#7b83a6' : '#585f82',
          star: false,
        })
      }
    }
  }

  setPaused(paused: boolean): void {
    if (paused === this.paused || this.ended) return
    if (paused) {
      this.frozen = this.time
      this.tone?.getTransport().pause()
    } else {
      const offsetSec = Math.min(0.25, Math.max(-0.25, this.getOffsetMs() / 1000))
      this.origin = performance.now() / 1000 - this.frozen - LEAD_IN - offsetSec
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
    this.analyser?.dispose()
    this.analyser = null
    audio.setExclusive(false)
  }

  private readonly tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick)
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000))
    this.last = now
    const { time } = this
    if (!this.paused && !this.ended) {
      for (const lane of this.score.expire(time)) {
        this.registerBurst(lane, 'miss')
        this.onRating('miss')
      }
      for (const burst of this.bursts) burst.age += dt
      this.bursts = this.bursts.filter((b) => b.age < 0.52)
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i]
        if (!p) continue
        p.age += dt
        if (p.age >= p.life) {
          this.particles.splice(i, 1)
          continue
        }
        p.vy += p.gravity * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
      }
      this.waveEnergy = Math.max(0, this.waveEnergy - dt * 1.4)
      if (time > songSeconds(this.song) + 0.4) {
        this.ended = true
        const { score } = this
        this.onEnd({
          accuracy: score.accuracy,
          best: score.best,
          perfect: score.count('perfect'),
          good: score.count('good'),
          miss: score.count('miss'),
        })
      }
    }
    this.draw(time)
  }

  private drawAudioWave(
    ctx: CanvasRenderingContext2D,
    layout: HighwayLayout,
    time: number,
    pulse: number,
  ): void {
    const { w, horizonY } = layout
    const baseY = horizonY + 18
    let samples: Float32Array | null = null
    if (this.analyser) {
      try {
        const value = this.analyser.getValue()
        if (value instanceof Float32Array) {
          let sumSq = 0
          for (let i = 0; i < value.length; i++) sumSq += (value[i] ?? 0) ** 2
          if (Math.sqrt(sumSq / value.length) > 0.004) samples = value
        }
      } catch {
        samples = null
      }
    }

    const points = samples ? samples.length : 56
    const amp = this.calm ? 8 : 22 + pulse * 18 + this.waveEnergy * 16
    const trace = (sign: number) => {
      ctx.beginPath()
      for (let i = 0; i < points; i++) {
        const frac = i / (points - 1)
        const x = frac * w
        const env = Math.sin(frac * Math.PI) ** 1.2
        const raw = samples
          ? (samples[i] ?? 0) * 1.9
          : (
            Math.sin(frac * Math.PI * 6 + time * 4.2) * 0.52 +
            Math.sin(frac * Math.PI * 11 - time * 2.7) * 0.3 +
            Math.cos(frac * Math.PI * 17 + time * 5.8) * 0.18
          ) * (0.45 + pulse * 0.45 + this.waveEnergy * 0.35)
        const y = baseY + raw * amp * env * sign
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
    }

    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    ctx.lineCap = 'round'
    // Onda reactiva superior e inferior en espejo (brillo violeta-dorado + núcleo nítido).
    ctx.strokeStyle = 'rgba(185,165,238,0.28)'
    ctx.lineWidth = 5.5
    trace(1)
    ctx.stroke()
    trace(-1)
    ctx.stroke()

    ctx.strokeStyle = 'rgba(244,198,106,0.58)'
    ctx.lineWidth = 2.0
    trace(1)
    ctx.stroke()

    ctx.strokeStyle = 'rgba(255,244,212,0.8)'
    ctx.lineWidth = 1.0
    trace(1)
    ctx.stroke()
    ctx.restore()
  }

  private draw(time: number): void {
    const { canvas, ctx } = this
    const ratio = window.devicePixelRatio || 1
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (w <= 0 || h <= 0) return
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)

    const pulse = this.calm ? 0 : beatPulse(time, this.song.bpm)
    this.onPulse(pulse)

    const layout = makeHighwayLayout(w, h)
    const cx = w / 2
    const top = highwayRow(layout, 0)
    const hit = highwayRow(layout, 1)
    const bottom = highwayRow(layout, (h - layout.horizonY) / (layout.hitY - layout.horizonY))

    // Fondo nocturno de cine + foco proyectado que respira con el BPM.
    const bg = ctx.createLinearGradient(0, 0, 0, h)
    bg.addColorStop(0, '#0a0718')
    bg.addColorStop(0.45, '#190f32')
    bg.addColorStop(1, '#100a22')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)

    const glowR = Math.max(w, h) * 0.42
    const halo = ctx.createRadialGradient(cx, layout.horizonY + 12, 8, cx, layout.horizonY + 12, glowR)
    halo.addColorStop(0, `rgba(244,198,106,${0.18 + pulse * 0.14 + this.waveEnergy * 0.08})`)
    halo.addColorStop(0.45, `rgba(185,165,238,${0.09 + pulse * 0.06})`)
    halo.addColorStop(1, 'rgba(10,7,24,0)')
    ctx.fillStyle = halo
    ctx.fillRect(0, 0, w, h)

    // Cortinaje sutil en los laterales.
    const curtainW = Math.max(0, cx - bottom.halfW - 18)
    for (let i = 0; i * 28 < curtainW; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(122,36,56,0.42)' : 'rgba(94,26,46,0.34)'
      const sway = Math.sin(time * 1.1 + i) * 2.5 + pulse * 2.5
      ctx.fillRect(i * 28, 0, 28, h - 18 + sway)
      ctx.fillRect(w - (i + 1) * 28, 0, 28, h - 18 + sway)
    }

    // Onda de audio reactiva detrás del horizonte.
    this.drawAudioWave(ctx, layout, time, pulse)

    // Pista en perspectiva con brillo neón limpio.
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(cx - top.halfW, top.y)
    ctx.lineTo(cx + top.halfW, top.y)
    ctx.lineTo(cx + bottom.halfW, bottom.y)
    ctx.lineTo(cx - bottom.halfW, bottom.y)
    ctx.closePath()
    const deck = ctx.createLinearGradient(0, top.y, 0, bottom.y)
    deck.addColorStop(0, 'rgba(12,16,38,0.68)')
    deck.addColorStop(0.28, 'rgba(12,16,38,0.88)')
    deck.addColorStop(1, 'rgba(8,11,26,0.94)')
    ctx.fillStyle = deck
    ctx.fill()
    ctx.restore()

    // Destellos verticales por carril al pulsar.
    for (let i = 0; i < 4; i++) {
      const since = time - (this.pressedAt[i] ?? -9)
      const lit = since >= 0 && since < 0.2 ? 1 - since / 0.2 : 0
      if (lit <= 0.01) continue
      const tx0 = cx - top.halfW + i * top.laneW
      const tx1 = tx0 + top.laneW
      const bx0 = cx - bottom.halfW + i * bottom.laneW
      const bx1 = bx0 + bottom.laneW
      ctx.save()
      ctx.globalCompositeOperation = 'screen'
      const beam = ctx.createLinearGradient(0, hit.y, 0, top.y)
      beam.addColorStop(0, COLORS[i] ?? '#fff')
      beam.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.globalAlpha = lit * 0.34
      ctx.fillStyle = beam
      ctx.beginPath()
      ctx.moveTo(tx0, top.y)
      ctx.lineTo(tx1, top.y)
      ctx.lineTo(bx1, bottom.y)
      ctx.lineTo(bx0, bottom.y)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }

    // Líneas de pulso y compás deslizándose en perspectiva.
    const beat = 60 / this.song.bpm
    const firstBeat = Math.max(0, Math.floor((time - 0.1) / beat))
    const lastBeat = Math.ceil((time + APPROACH) / beat)
    for (let b = firstBeat; b <= lastBeat; b++) {
      const t = 1 - (b * beat - time) / APPROACH
      if (t < 0 || t > 1.15) continue
      const r = highwayRow(layout, t)
      const isBar = b % 4 === 0
      ctx.strokeStyle = isBar
        ? `rgba(244,198,106,${Math.min(0.55, t * 0.55)})`
        : `rgba(185,195,226,${Math.min(0.22, t * 0.22)})`
      ctx.lineWidth = isBar ? 1.8 * r.scale : 1 * r.scale
      ctx.beginPath()
      ctx.moveTo(cx - r.halfW, r.y)
      ctx.lineTo(cx + r.halfW, r.y)
      ctx.stroke()
    }

    // Rieles divisores de los 4 carriles y bordes exteriores neón.
    for (let i = 0; i <= 4; i++) {
      const outer = i === 0 || i === 4
      const tx = cx - top.halfW + i * top.laneW
      const bx = cx - bottom.halfW + i * bottom.laneW
      if (outer) {
        ctx.strokeStyle = `rgba(244,198,106,${0.25 + pulse * 0.18})`
        ctx.lineWidth = 6
        ctx.beginPath()
        ctx.moveTo(tx, top.y)
        ctx.lineTo(bx, bottom.y)
        ctx.stroke()
        ctx.strokeStyle = `rgba(255,238,194,${0.65 + pulse * 0.25})`
        ctx.lineWidth = 1.6
      } else {
        ctx.strokeStyle = 'rgba(185,195,226,0.24)'
        ctx.lineWidth = 1.2
      }
      ctx.beginPath()
      ctx.moveTo(tx, top.y)
      ctx.lineTo(bx, bottom.y)
      ctx.stroke()
    }

    // Línea de juicio y receptores neón.
    ctx.strokeStyle = `rgba(244,198,106,${0.32 + pulse * 0.28})`
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(cx - hit.halfW - 6, hit.y)
    ctx.lineTo(cx + hit.halfW + 6, hit.y)
    ctx.stroke()

    for (let i = 0; i < 4; i++) {
      const color = COLORS[i] ?? '#fff'
      const x = cx - hit.halfW + (i + 0.5) * hit.laneW
      const since = time - (this.pressedAt[i] ?? -9)
      const lit = since >= 0 && since < 0.18 ? 1 - since / 0.18 : 0
      const padW = hit.laneW - 14
      const padH = 26 + lit * 4
      ctx.save()
      ctx.fillStyle = lit > 0 ? color : 'rgba(14,18,38,0.85)'
      ctx.globalAlpha = lit > 0 ? 0.35 + lit * 0.35 : 0.85
      ctx.beginPath()
      ctx.roundRect(x - padW / 2, hit.y - padH / 2, padW, padH, 8)
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.strokeStyle = color
      ctx.lineWidth = 2.6 + lit * 3 + pulse * 1.2
      ctx.beginPath()
      ctx.roundRect(x - padW / 2, hit.y - padH / 2, padW, padH, 8)
      ctx.stroke()
      ctx.restore()

      ctx.fillStyle = lit > 0 ? '#fff9e6' : '#d8e1ff'
      ctx.font = 'bold 18px "Trebuchet MS", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(KEY_LABELS[i] ?? '', x, hit.y + 42)
    }

    // Notas en perspectiva.
    this.notes.forEach((note, i) => {
      if (this.score.ratings[i] !== null) return
      const t = 1 - (note.time - time) / APPROACH
      if (t < 0 || t > 1.22) return
      const r = highwayRow(layout, t)
      const color = COLORS[note.lane] ?? '#fff'
      const x = cx - r.halfW + (note.lane + 0.5) * r.laneW
      const nw = (r.laneW - 12 * r.scale)
      const nh = Math.max(8, 22 * r.scale)

      ctx.save()
      ctx.globalCompositeOperation = 'screen'
      ctx.fillStyle = color
      ctx.globalAlpha = Math.min(0.4, t * 0.38)
      ctx.beginPath()
      ctx.roundRect(x - nw / 2 - 4, r.y - nh / 2 - 3, nw + 8, nh + 6, 7 * r.scale + 2)
      ctx.fill()
      ctx.restore()

      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(x - nw / 2, r.y - nh / 2, nw, nh, Math.max(3, 6 * r.scale))
      ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.68)'
      ctx.fillRect(x - nw * 0.34, r.y - nh * 0.32, nw * 0.68, Math.max(2, nh * 0.22))
    })

    // Explosiones diferenciadas (anillos + pilar vertical en Perfecto).
    for (const burst of this.bursts) {
      const t = burst.age / 0.52
      const x = cx - hit.halfW + (burst.lane + 0.5) * hit.laneW
      const laneColor = COLORS[burst.lane] ?? '#fff'
      ctx.save()
      if (burst.rating === 'perfect') {
        const pillar = ctx.createLinearGradient(0, hit.y, 0, hit.y - 120)
        pillar.addColorStop(0, `rgba(255,232,160,${(1 - t) * 0.36})`)
        pillar.addColorStop(1, 'rgba(255,232,160,0)')
        ctx.fillStyle = pillar
        ctx.fillRect(x - hit.laneW * 0.38, hit.y - 120, hit.laneW * 0.76, 120)

        ctx.globalAlpha = 1 - t
        ctx.strokeStyle = '#ffe07a'
        ctx.lineWidth = 4.5 * (1 - t * 0.5)
        ctx.beginPath()
        ctx.arc(x, hit.y, 18 + t * 56, 0, Math.PI * 2)
        ctx.stroke()

        ctx.strokeStyle = '#fff9e6'
        ctx.lineWidth = 2.0
        ctx.beginPath()
        ctx.arc(x, hit.y, 10 + t * 42, 0, Math.PI * 2)
        ctx.stroke()
      } else if (burst.rating === 'good') {
        ctx.globalAlpha = (1 - t) * 0.9
        ctx.strokeStyle = laneColor
        ctx.lineWidth = 2.8 * (1 - t * 0.5)
        ctx.beginPath()
        ctx.arc(x, hit.y, 16 + t * 38, 0, Math.PI * 2)
        ctx.stroke()
      } else {
        ctx.globalAlpha = (1 - t) * 0.7
        ctx.strokeStyle = '#7b83a6'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(x, hit.y, Math.max(6, 22 - t * 12), 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()
    }

    // Partículas físicas de impacto.
    ctx.save()
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.age / p.life)
      ctx.globalAlpha = alpha
      ctx.fillStyle = p.color
      if (p.star) {
        const arm = p.size * (0.6 + alpha * 0.8)
        ctx.fillRect(p.x - arm, p.y - 0.8, arm * 2, 1.6)
        ctx.fillRect(p.x - 0.8, p.y - arm, 1.6, arm * 2)
      } else {
        const s = p.size * (0.5 + alpha * 0.5)
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s)
      }
    }
    ctx.restore()
  }
}
