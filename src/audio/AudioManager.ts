import type * as ToneModule from 'tone'
import { soundsAt, type Track, type TrackId, TRACKS } from './music'

type Tone = typeof ToneModule

export const EFFECTS = ['step', 'dash', 'fragment', 'item', 'climate', 'hit', 'shield', 'portal', 'solve', 'victory', 'perfect', 'good', 'miss', 'page'] as const
export type EffectName = (typeof EFFECTS)[number]

const FADE = 1.5
/** Separación mínima entre repeticiones de un mismo efecto. */
const COOLDOWN: Partial<Record<EffectName, number>> = { step: 0.16, perfect: 0.02, good: 0.02, miss: 0.1 }
/** Efectos tonales: notas MIDI y separación entre ellas. */
const CHIMES: Partial<Record<EffectName, { notes: readonly number[]; gap: number; length: number }>> = {
  fragment: { notes: [72, 76, 79, 84, 88], gap: 0.09, length: 0.6 },
  item: { notes: [79, 84], gap: 0.07, length: 0.16 },
  climate: { notes: [88, 81, 76], gap: 0.05, length: 0.3 },
  shield: { notes: [64, 71], gap: 0.03, length: 0.2 },
  portal: { notes: [57, 64, 69, 76], gap: 0.12, length: 0.7 },
  solve: { notes: [67, 72, 76, 79], gap: 0.08, length: 0.35 },
  victory: { notes: [60, 64, 67, 72, 76, 79, 84], gap: 0.11, length: 0.7 },
  perfect: { notes: [96], gap: 0, length: 0.05 },
  good: { notes: [91], gap: 0, length: 0.05 },
}

/** Música de una zona: sintetizadores propios y un bucle de corcheas. */
class Player {
  private readonly gain: ToneModule.Gain
  private readonly nodes: ToneModule.ToneAudioNode[]
  private readonly loop: ToneModule.Loop
  private step = 0

  constructor(tone: Tone, track: Track, out: ToneModule.ToneAudioNode) {
    this.gain = new tone.Gain(0).connect(out)
    const echo = new tone.FeedbackDelay({ delayTime: 45 / track.bpm, feedback: 0.28, wet: 0.24 }).connect(this.gain)
    const lead = new tone.PolySynth(tone.Synth, {
      volume: track.lead, oscillator: { type: track.wave }, envelope: { attack: 0.01, decay: track.decay, sustain: 0, release: track.decay },
    }).connect(echo)
    const pad = new tone.PolySynth(tone.Synth, {
      volume: track.pad, oscillator: { type: 'triangle' }, envelope: { attack: 0.8, decay: 0.5, sustain: 0.7, release: 1.8 },
    }).connect(this.gain)
    const bass = new tone.Synth({ volume: -22, oscillator: { type: 'triangle' }, envelope: { attack: 0.02, decay: 0.4, sustain: 0.2, release: 0.3 } }).connect(this.gain)
    const kick = new tone.MembraneSynth({ volume: -20, octaves: 4, pitchDecay: 0.03 }).connect(this.gain)
    const hat = new tone.NoiseSynth({ volume: -36, envelope: { attack: 0.001, decay: 0.05, sustain: 0 } }).connect(this.gain)
    this.nodes = [lead, pad, bass, kick, hat, echo, this.gain]

    const eighth = 30 / track.bpm
    const pitch = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
    this.loop = new tone.Loop((time) => {
      const now = soundsAt(track, this.step++)
      if (now.chord) pad.triggerAttackRelease(now.chord.map(pitch), eighth * track.steps * 0.92, time)
      if (now.lead !== null) lead.triggerAttackRelease(pitch(now.lead), eighth, time, now.chord ? 0.9 : 0.65)
      if (now.bass !== null) bass.triggerAttackRelease(pitch(now.bass), eighth * 1.6, time)
      if (now.kick) kick.triggerAttackRelease(50, 0.1, time)
      if (now.hat) hat.triggerAttackRelease(0.04, time)
    }, eighth)
    const transport = tone.getTransport()
    if (transport.state !== 'started') transport.start()
    this.loop.start(transport.seconds + 0.05)
    this.gain.gain.rampTo(1, FADE)
  }

  /** Se apaga poco a poco y luego libera sus nodos. */
  stop(seconds = FADE): void {
    this.loop.stop()
    this.gain.gain.rampTo(0, seconds)
    setTimeout(() => {
      this.loop.dispose()
      for (const node of this.nodes) node.dispose()
    }, (seconds + 0.3) * 1000)
  }

  /** Quita el bucle del transporte antes de cederlo al minijuego. */
  release(): void {
    this.loop.dispose()
    this.gain.gain.rampTo(0, 0.2)
    setTimeout(() => { for (const node of this.nodes) node.dispose() }, 500)
  }
}

interface Rig {
  tone: Tone
  output: ToneModule.Volume
  music: ToneModule.Gain
  voice: ToneModule.Synth
  chime: ToneModule.PolySynth
  noise: ToneModule.NoiseSynth
  thump: ToneModule.MembraneSynth
}

/** Sonido procedural. Antes de `unlock()` todas las llamadas son silenciosas. */
class AudioManager {
  private rig: Rig | null = null
  private loading: Promise<void> | null = null
  private player: Player | null = null
  private wanted: TrackId | null = null
  private exclusive = false
  private volume = 0.7
  private muted = false
  private readonly last = new Map<string, number>()

  /** Debe llamarse dentro de un gesto; repetirla no tiene efecto. */
  unlock(): Promise<void> {
    this.loading ??= this.load()
    return this.loading
  }

  private async load(): Promise<void> {
    try {
      const tone = await import('tone')
      await tone.start()
      const limiter = new tone.Limiter(-3).toDestination()
      const output = new tone.Volume(0).connect(limiter)
      const music = new tone.Gain(1.6).connect(output)
      const effects = new tone.Gain(1).connect(output)
      this.rig = {
        tone, output, music,
        voice: new tone.Synth({ volume: -26, oscillator: { type: 'triangle' }, envelope: { attack: 0.002, decay: 0.04, sustain: 0, release: 0.02 } }).connect(effects),
        chime: new tone.PolySynth(tone.Synth, { volume: -19, oscillator: { type: 'triangle' }, envelope: { attack: 0.004, decay: 0.3, sustain: 0.1, release: 0.5 } }).connect(effects),
        noise: new tone.NoiseSynth({ volume: -34, noise: { type: 'brown' }, envelope: { attack: 0.002, decay: 0.07, sustain: 0 } }).connect(effects),
        thump: new tone.MembraneSynth({ volume: -14, octaves: 3, pitchDecay: 0.05 }).connect(effects),
      }
      this.applyVolume()
      this.syncMusic()
    } catch {
      // Sin audio el juego sigue; un gesto posterior puede reintentarlo.
      this.loading = null
    }
  }

  /** Tone.js ya desbloqueado, o null si aún no hay sonido. */
  get engine(): Tone | null {
    return this.rig?.tone ?? null
  }

  /** Bus de la música, para el minijuego de ritmo. */
  get musicOut(): ToneModule.ToneAudioNode | null {
    return this.rig?.music ?? null
  }

  setVolume(volume: number, muted: boolean): void {
    this.volume = volume
    this.muted = muted
    this.applyVolume()
  }

  private applyVolume(): void {
    if (!this.rig) return
    const { output, tone } = this.rig
    output.mute = this.muted || this.volume === 0
    if (!output.mute) output.volume.rampTo(tone.gainToDb(this.volume), 0.08)
  }

  /** Cambia de pista con un fundido cruzado. */
  playTrack(id: TrackId | null): void {
    if (id === this.wanted) return
    this.wanted = id
    if (this.exclusive) return
    this.player?.stop()
    this.player = null
    this.syncMusic()
  }

  private syncMusic(): void {
    if (this.rig && this.wanted && !this.player && !this.exclusive) this.player = new Player(this.rig.tone, TRACKS[this.wanted], this.rig.music)
  }

  /** El minijuego de ritmo toma el transporte y lo devuelve al terminar. */
  setExclusive(exclusive: boolean): void {
    this.exclusive = exclusive
    if (exclusive) {
      this.player?.release()
      this.player = null
    } else this.syncMusic()
  }

  effect(name: EffectName): void {
    if (!this.rig) return
    const at = this.slot(name, COOLDOWN[name] ?? 0.04)
    if (at === null) return
    const { chime, noise, thump } = this.rig
    const tones = CHIMES[name]
    if (tones) tones.notes.forEach((midi, i) => chime.triggerAttackRelease(440 * 2 ** ((midi - 69) / 12), tones.length, at + i * tones.gap))
    else if (name === 'hit') thump.triggerAttackRelease(70, 0.2, at)
    else if (name === 'miss') thump.triggerAttackRelease(95, 0.06, at, 0.35)
    else noise.triggerAttackRelease(name === 'dash' ? 0.16 : name === 'page' ? 0.12 : 0.05, at, name === 'step' ? 0.5 : 1)
  }

  /** Hora para un sonido, o null si sonó hace muy poco. Siempre creciente. */
  private slot(key: string, gap: number): number | null {
    if (!this.rig) return null
    const now = this.rig.tone.now()
    if (now - (this.last.get(key) ?? -1) < gap) return null
    this.last.set(key, now)
    return now
  }

  /** Nota breve de las melodías del cine. */
  note(pitch: number): void {
    const at = this.slot('chime', 0.02)
    if (at !== null) this.rig?.chime.triggerAttackRelease(pitch, 0.4, at)
  }

  /** Sonido breve por letra. `pitch` distingue a cada personaje. */
  letter(pitch: number, code: number): void {
    const at = this.slot('letter', 0.055)
    if (at !== null) this.rig?.voice.triggerAttackRelease(pitch * (1 + (code % 5) * 0.03), 0.03, at)
  }
}

export const audio = new AudioManager()
