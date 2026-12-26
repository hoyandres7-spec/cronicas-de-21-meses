import type * as ToneModule from 'tone'
import { AMBIENCE_FADE, type AmbienceId, AMBIENCE_SPECS, type AmbienceSpec } from './ambience'
import {
  LAYER_CROSSFADE,
  layerGainsFor,
  layerNotesAt,
  type MusicContext,
  type MusicLayer,
  REVERB_SEND,
  soundsAt,
  type Track,
  type TrackId,
  TRACKS,
} from './music'
import { STEP_RECIPES, stepFilterFrequency, type StepSurface, TONAL_RECIPES, voiceProfileFor } from './sfx'

type Tone = typeof ToneModule

export const EFFECTS = ['step', 'dash', 'fragment', 'item', 'climate', 'hit', 'shield', 'portal', 'solve', 'victory', 'perfect', 'good', 'miss', 'page'] as const
export type EffectName = (typeof EFFECTS)[number]
export type { AmbienceId, StepSurface }

/** Estado real del `AudioContext` en el navegador (incluye `interrupted` de Safari iOS). */
export type AudioRuntimeState = 'locked' | 'running' | 'suspended' | 'interrupted' | 'closed'

export function normalizeAudioState(raw: string | null | undefined): AudioRuntimeState {
  if (raw === 'running' || raw === 'suspended' || raw === 'interrupted' || raw === 'closed') return raw
  return 'locked'
}

export const needsAudioResume = (state: AudioRuntimeState): boolean =>
  state === 'suspended' || state === 'interrupted'

export const isBrowserAudioMuted = (state: AudioRuntimeState, userMuted: boolean, volume: number): boolean =>
  !userMuted && volume > 0 && state !== 'running'

type AudioContextCtor = typeof AudioContext
const getAudioContextCtor = (): AudioContextCtor | null => {
  if (typeof window === 'undefined') return null
  const win = window as Window & { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor }
  return win.AudioContext ?? win.webkitAudioContext ?? null
}

/** Configuración del bus maestro: compresor suave, reverb espacial paralela y limitador. */
export const MASTER_BUS_CONFIG = {
  compressor: { threshold: -16, ratio: 2.6, attack: 0.015, release: 0.22, knee: 18 },
  reverb: { decay: 2.4, preDelay: 0.025, wet: 1, lowpass: 4200 },
  limiterThreshold: -1.5,
  musicGain: 1.35,
  effectsGain: 1,
  ambienceGain: 0.55,
  rhythmReverbSend: 0.06,
} as const

const FADE = 1.5
const LAYER_EPSILON = 0.02
/** Separación mínima entre repeticiones de un mismo efecto. */
const COOLDOWN: Partial<Record<EffectName, number>> = { step: 0.16, perfect: 0.02, good: 0.02, miss: 0.1 }
const STEP_SURFACES: readonly StepSurface[] = ['stone', 'grass', 'snow']
const midiToHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

const LAYERS: readonly MusicLayer[] = ['harmony', 'pulse', 'warmth', 'frost']

/** Ruta pública esperada para una pista real opcional (`public/audio/<id>.mp3`). */
export function trackAudioUrl(id: TrackId, baseUrl: string = import.meta.env.BASE_URL): string {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  return `${base}audio/${id}.mp3`
}

/** Comprueba que la respuesta corresponda a audio real y no al HTML de reserva de una SPA. */
export function isAudioResponse(response: { ok: boolean; headers: { get(name: string): string | null } }): boolean {
  if (!response.ok) return false
  const raw = response.headers.get('content-type')
  if (!raw) return true
  const type = raw.toLowerCase().split(';')[0]?.trim() ?? ''
  return type.startsWith('audio/') || type === 'application/octet-stream' || type === 'binary/octet-stream'
}

interface TrackPlayer {
  setContext(context: MusicContext, fadeSeconds?: number): void
  stop(seconds?: number): void
  release(): void
}

/** Reproductor de archivo real opcional vía `Tone.Player`, conectado al bus `music` con fundidos. */
class FilePlayer implements TrackPlayer {
  private readonly gain: ToneModule.Gain
  private readonly source: ToneModule.Player
  private stopped = false

  constructor(tone: Tone, source: ToneModule.Player, out: ToneModule.ToneAudioNode) {
    this.gain = new tone.Gain(0).connect(out)
    this.source = source.connect(this.gain)
    this.source.loop = true
    this.source.start()
    this.gain.gain.rampTo(1, FADE)
  }

  setContext(): void {
    // Las pistas grabadas se reproducen íntegras sin mezclar capas procedurales de otra tonalidad.
  }

  stop(seconds = FADE): void {
    if (this.stopped) return
    this.stopped = true
    this.gain.gain.rampTo(0, seconds)
    setTimeout(() => this.dispose(), (seconds + 0.3) * 1000)
  }

  release(): void {
    if (this.stopped) return
    this.stopped = true
    this.gain.gain.rampTo(0, 0.2)
    setTimeout(() => this.dispose(), 500)
  }

  private dispose(): void {
    try {
      this.source.stop()
    } catch {
      // Ignora si el contexto de audio ya se cerró o la fuente terminó antes.
    }
    this.source.dispose()
    this.gain.dispose()
  }
}

/** Música procedural de una zona: sintetizadores base, capas dinámicas con crossfade y bucle de corcheas. */
class Player implements TrackPlayer {
  private readonly trackId: TrackId
  private readonly gain: ToneModule.Gain
  private readonly layerGains: Record<MusicLayer, ToneModule.Gain>
  private targets: Record<MusicLayer, number>
  private readonly nodes: ToneModule.ToneAudioNode[]
  private readonly loop: ToneModule.Loop
  private step = 0

  constructor(tone: Tone, trackId: TrackId, track: Track, out: ToneModule.ToneAudioNode, context: MusicContext) {
    this.trackId = trackId
    this.gain = new tone.Gain(0).connect(out)
    this.targets = layerGainsFor(trackId, context)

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

    // Capas dinámicas independientes para crossfade limpio por proximidad y clima.
    this.layerGains = {
      harmony: new tone.Gain(this.targets.harmony).connect(this.gain),
      pulse: new tone.Gain(this.targets.pulse).connect(this.gain),
      warmth: new tone.Gain(this.targets.warmth).connect(this.gain),
      frost: new tone.Gain(this.targets.frost).connect(this.gain),
    }
    const harmony = new tone.PolySynth(tone.Synth, {
      volume: -24, oscillator: { type: 'sine' }, envelope: { attack: 0.08, decay: 0.5, sustain: 0.22, release: 1.4 },
    }).connect(this.layerGains.harmony)
    const pulseKick = new tone.MembraneSynth({ volume: -22, octaves: 3, pitchDecay: 0.04 }).connect(this.layerGains.pulse)
    const pulseHat = new tone.NoiseSynth({ volume: -36, envelope: { attack: 0.002, decay: 0.04, sustain: 0 } }).connect(this.layerGains.pulse)
    const warmthFilter = new tone.Filter({ type: 'lowpass', frequency: 1450, rolloff: -12 }).connect(this.layerGains.warmth)
    const warmthPad = new tone.PolySynth(tone.Synth, {
      volume: -26, oscillator: { type: 'triangle' }, envelope: { attack: 0.65, decay: 0.4, sustain: 0.65, release: 1.6 },
    }).connect(warmthFilter)
    const warmthPluck = new tone.Synth({
      volume: -24, oscillator: { type: 'triangle' }, envelope: { attack: 0.015, decay: 0.22, sustain: 0.05, release: 0.35 },
    }).connect(warmthFilter)
    const frostBell = new tone.PolySynth(tone.Synth, {
      volume: -26, oscillator: { type: 'sine' }, envelope: { attack: 0.005, decay: 0.85, sustain: 0, release: 1.1 },
    }).connect(this.layerGains.frost)

    this.nodes = [
      lead, pad, bass, kick, hat, echo,
      harmony, pulseKick, pulseHat, warmthFilter, warmthPad, warmthPluck, frostBell,
      this.layerGains.harmony, this.layerGains.pulse, this.layerGains.warmth, this.layerGains.frost,
      this.gain,
    ]

    const eighth = 30 / track.bpm
    const pitch = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
    this.loop = new tone.Loop((time) => {
      const current = this.step++
      const now = soundsAt(track, current)
      if (now.chord) pad.triggerAttackRelease(now.chord.map(pitch), eighth * track.steps * 0.92, time)
      if (now.lead !== null) lead.triggerAttackRelease(pitch(now.lead), eighth, time, now.chord ? 0.9 : 0.65)
      if (now.bass !== null) bass.triggerAttackRelease(pitch(now.bass), eighth * 1.6, time)
      if (now.kick) kick.triggerAttackRelease(50, 0.1, time)
      if (now.hat) hat.triggerAttackRelease(0.04, time)

      const extra = layerNotesAt(track, current)
      if (this.targets.harmony > LAYER_EPSILON && extra.harmony) {
        harmony.triggerAttackRelease(extra.harmony.map(pitch), eighth * 1.8, time, 0.65)
      }
      if (this.targets.pulse > LAYER_EPSILON) {
        if (extra.pulseKick) pulseKick.triggerAttackRelease(58, 0.09, time, 0.55)
        if (extra.pulseHat) pulseHat.triggerAttackRelease(0.035, time, 0.5)
      }
      if (this.targets.warmth > LAYER_EPSILON) {
        if (extra.warmthChord) warmthPad.triggerAttackRelease(extra.warmthChord.map(pitch), eighth * track.steps * 0.92, time, 0.7)
        if (extra.warmthNote !== null) warmthPluck.triggerAttackRelease(pitch(extra.warmthNote), eighth * 0.9, time, 0.55)
      }
      if (this.targets.frost > LAYER_EPSILON && extra.frostNote !== null) {
        frostBell.triggerAttackRelease(pitch(extra.frostNote), eighth * 2, time, 0.6)
      }
    }, eighth)
    const transport = tone.getTransport()
    if (transport.state !== 'started') transport.start()
    this.loop.start(transport.seconds + 0.05)
    this.gain.gain.rampTo(1, FADE)
  }

  /** Actualiza las capas dinámicas con crossfade suave solo cuando cambian de forma apreciable. */
  setContext(context: MusicContext, fadeSeconds = LAYER_CROSSFADE): void {
    const next = layerGainsFor(this.trackId, context)
    for (const layer of LAYERS) {
      if (Math.abs(next[layer] - this.targets[layer]) < LAYER_EPSILON) continue
      this.targets[layer] = next[layer]
      this.layerGains[layer].gain.rampTo(next[layer], fadeSeconds)
    }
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

/** Paisaje sonoro sutil en bucle con crossfade limpio y liberación total de nodos. */
class AmbienceBed {
  private readonly gain: ToneModule.Gain
  private readonly nodes: ToneModule.ToneAudioNode[] = []
  private readonly starters: (ToneModule.Noise | ToneModule.Oscillator | ToneModule.LFO)[] = []
  private chimeTimer: ReturnType<typeof setTimeout> | null = null
  private stopped = false

  constructor(tone: Tone, spec: AmbienceSpec, out: ToneModule.ToneAudioNode) {
    this.gain = new tone.Gain(0).connect(out)
    this.nodes.push(this.gain)

    // Capa base respirante (brisa nocturna/cálida, viento helado o ruido de sala).
    const filter = new tone.Filter({
      type: spec.noise.filterType,
      frequency: spec.noise.frequency,
      Q: spec.noise.q,
    }).connect(this.gain)
    const noise = new tone.Noise({ type: spec.noise.type, volume: spec.noise.volume }).connect(filter)
    const lfo = new tone.LFO({
      frequency: spec.noise.lfoRate,
      min: spec.noise.lfoMin,
      max: spec.noise.lfoMax,
      type: 'sine',
    }).connect(filter.frequency)
    this.nodes.push(filter, noise, lfo)
    this.starters.push(noise, lfo)
    noise.start()
    lfo.start()

    // Chicharras cálidas en modo calor.
    if (spec.cicadas) {
      const cicadaGain = new tone.Gain(0.5).connect(this.gain)
      const cicadaFilter = new tone.Filter({
        type: 'bandpass',
        frequency: spec.cicadas.frequency,
        Q: spec.cicadas.q,
      }).connect(cicadaGain)
      const cicadaNoise = new tone.Noise({ type: 'pink', volume: spec.cicadas.volume }).connect(cicadaFilter)
      const cicadaLfo = new tone.LFO({
        frequency: spec.cicadas.pulseRate,
        min: 0.15,
        max: 0.9,
        type: 'sine',
      }).connect(cicadaGain.gain)
      this.nodes.push(cicadaGain, cicadaFilter, cicadaNoise, cicadaLfo)
      this.starters.push(cicadaNoise, cicadaLfo)
      cicadaNoise.start()
      cicadaLfo.start()
    }

    // Zumbido cálido y suave de proyector clásico en Cine.
    if (spec.hum) {
      const humGain = new tone.Gain(0.65).connect(this.gain)
      const fundamental = new tone.Oscillator({ type: 'sine', frequency: spec.hum.freq, volume: spec.hum.volume }).connect(humGain)
      const harmonic = new tone.Oscillator({ type: 'sine', frequency: spec.hum.harmonicFreq, volume: spec.hum.volume - 8 }).connect(humGain)
      const flutter = new tone.LFO({
        frequency: spec.hum.flutterRate,
        min: 0.52,
        max: 0.78,
        type: 'sine',
      }).connect(humGain.gain)
      this.nodes.push(humGain, fundamental, harmonic, flutter)
      this.starters.push(fundamental, harmonic, flutter)
      fundamental.start()
      harmonic.start()
      flutter.start()
    }

    // Campanas etéreas espaciadas en el Santuario.
    if (spec.chimes) {
      const chimes = spec.chimes
      const synth = new tone.PolySynth(tone.Synth, {
        volume: chimes.volume,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.03, decay: 1.4, sustain: 0.05, release: 2.2 },
      }).connect(this.gain)
      this.nodes.push(synth)
      const schedule = () => {
        if (this.stopped) return
        const span = chimes.maxIntervalMs - chimes.minIntervalMs
        const delay = chimes.minIntervalMs + Math.random() * span
        this.chimeTimer = setTimeout(() => {
          if (this.stopped) return
          const midi = chimes.notes[Math.floor(Math.random() * chimes.notes.length)] ?? 72
          try {
            synth.triggerAttackRelease(midiToHz(midi), 1.8, undefined, 0.55)
          } catch {
            // Ignora si el contexto de audio está suspendido.
          }
          schedule()
        }, delay)
      }
      schedule()
    }

    this.gain.gain.rampTo(spec.gain, AMBIENCE_FADE)
  }

  stop(seconds = AMBIENCE_FADE): void {
    if (this.stopped) return
    this.stopped = true
    if (this.chimeTimer !== null) {
      clearTimeout(this.chimeTimer)
      this.chimeTimer = null
    }
    this.gain.gain.rampTo(0, seconds)
    setTimeout(() => {
      for (const starter of this.starters) {
        try { starter.stop() } catch { /* ya detenido */ }
      }
      for (const node of this.nodes) node.dispose()
    }, (seconds + 0.3) * 1000)
  }
}

interface Rig {
  tone: Tone
  output: ToneModule.Volume
  music: ToneModule.Gain
  musicReverbSend: ToneModule.Gain
  fxReverbSend: ToneModule.Gain
  ambience: ToneModule.Gain
  ambienceReverbSend: ToneModule.Gain
  voiceFilter: ToneModule.Filter
  voice: ToneModule.Synth
  chime: ToneModule.PolySynth
  crystal: ToneModule.PolySynth
  swell: ToneModule.PolySynth
  dashFilter: ToneModule.Filter
  noise: ToneModule.NoiseSynth
  pageNoise: ToneModule.NoiseSynth
  stepFilters: Record<StepSurface, ToneModule.Filter>
  stepNoises: Record<StepSurface, ToneModule.NoiseSynth>
  thump: ToneModule.MembraneSynth
}

/** Sonido procedural (con soporte opcional para archivos reales en `public/audio/<id>.mp3`). */
class AudioManager {
  private rig: Rig | null = null
  private rawCtx: AudioContext | null = null
  private boundCtx: AudioContext | null = null
  private runtimeState: AudioRuntimeState = 'locked'
  private readonly statusListeners = new Set<(state: AudioRuntimeState) => void>()
  private loading: Promise<void> | null = null
  private player: TrackPlayer | null = null
  private wanted: TrackId | null = null
  private ambienceBed: AmbienceBed | null = null
  private wantedAmbience: AmbienceId | null = null
  private ambienceLevel = 1
  private trackToken = 0
  private readonly fileStatus = new Map<TrackId, boolean>()
  private exclusive = false
  private volume = 0.7
  private muted = false
  private stepIndex = 0
  private lastSpeaker: string | null = null
  private context: MusicContext = { proximity: 0, climate: null }
  private readonly last = new Map<string, number>()

  /** Estado actual del contexto de audio del navegador. */
  get status(): AudioRuntimeState {
    return this.runtimeState
  }

  /** Escucha cambios de estado del `AudioContext` (`running`, `suspended`, `interrupted`, etc.). */
  subscribeStatus(listener: (state: AudioRuntimeState) => void): () => void {
    this.statusListeners.add(listener)
    return () => { this.statusListeners.delete(listener) }
  }

  private setRuntimeState(next: AudioRuntimeState): void {
    if (next === this.runtimeState) return
    this.runtimeState = next
    for (const listener of this.statusListeners) listener(next)
  }

  private syncStatus(): void {
    if (!this.rawCtx) return
    this.setRuntimeState(normalizeAudioState(this.rawCtx.state))
  }

  private attachContext(ctx: AudioContext): void {
    this.rawCtx = ctx
    if (this.boundCtx !== ctx) {
      this.boundCtx = ctx
      ctx.addEventListener('statechange', () => this.syncStatus())
    }
    this.syncStatus()
  }

  /** Pulso silencioso de 1 muestra para despertar la sesión de audio en Safari iPhone/iPad. */
  private playSilentPulse(ctx: AudioContext): void {
    try {
      const buffer = ctx.createBuffer(1, 1, 22050)
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(ctx.destination)
      source.start(0)
    } catch {
      // Silencioso si el navegador aún bloquea la salida hasta un gesto posterior.
    }
  }

  /**
   * Abre y despierta el `AudioContext` de forma síncrona dentro del gesto directo
   * (`pointerdown`/`touchend`/`keydown`/`click`), antes de cualquier `await import('tone')`.
   */
  private primeNativeContext(): void {
    if (!this.rawCtx) {
      const Ctor = getAudioContextCtor()
      if (!Ctor) return
      try {
        this.attachContext(new Ctor())
      } catch {
        return
      }
    }
    const ctx = this.rawCtx
    if (!ctx || ctx.state === 'closed') return
    if (ctx.state !== 'running') {
      this.playSilentPulse(ctx)
      void ctx.resume().then(() => this.syncStatus(), () => this.syncStatus())
    } else {
      this.syncStatus()
    }
  }

  /** Debe llamarse desde un gesto directo; reintenta reanudar si Safari lo pausó o interrumpió. */
  unlock(): Promise<void> {
    this.primeNativeContext()
    if (this.rig) return this.resumeFromContext(true)
    this.loading ??= this.load()
    return this.loading
  }

  /** Recupera el audio tras volver de segundo plano (`visibilitychange` / `pageshow` / `focus`). */
  resume(): Promise<void> {
    if (!this.rawCtx) return Promise.resolve()
    this.syncStatus()
    if (!needsAudioResume(this.runtimeState)) return Promise.resolve()
    return this.resumeFromContext(false)
  }

  private async resumeFromContext(withPulse: boolean): Promise<void> {
    const ctx = this.rawCtx
    if (!ctx || ctx.state === 'closed') return
    if (withPulse && ctx.state !== 'running') this.playSilentPulse(ctx)
    try {
      await Promise.allSettled([
        ctx.resume(),
        this.rig ? this.rig.tone.start() : Promise.resolve(),
      ])
    } finally {
      this.syncStatus()
    }
  }

  private async load(): Promise<void> {
    try {
      const tone = await import('tone')
      if (this.rawCtx && this.rawCtx.state !== 'closed') {
        tone.setContext(this.rawCtx)
      } else {
        const raw = tone.getContext().rawContext
        if (raw && typeof (raw as AudioContext).resume === 'function') {
          this.attachContext(raw as AudioContext)
        }
      }
      await tone.start()
      if (this.rawCtx && (this.rawCtx.state as string) !== 'running') {
        await this.rawCtx.resume().catch(() => {})
      }
      this.syncStatus()
      const limiter = new tone.Limiter(MASTER_BUS_CONFIG.limiterThreshold).toDestination()
      const output = new tone.Volume(0).connect(limiter)
      const compressor = new tone.Compressor(MASTER_BUS_CONFIG.compressor).connect(output)
      const reverb = new tone.Reverb({
        decay: MASTER_BUS_CONFIG.reverb.decay,
        preDelay: MASTER_BUS_CONFIG.reverb.preDelay,
        wet: MASTER_BUS_CONFIG.reverb.wet,
      }).connect(compressor)
      const reverbFilter = new tone.Filter({
        type: 'lowpass',
        frequency: MASTER_BUS_CONFIG.reverb.lowpass,
        rolloff: -12,
      }).connect(reverb)
      // Precalienta la respuesta al impulso de forma asíncrona sin bloquear la ruta seca.
      void reverb.ready.catch(() => {})

      const music = new tone.Gain(MASTER_BUS_CONFIG.musicGain).connect(compressor)
      const musicReverbSend = new tone.Gain(REVERB_SEND.campus.music).connect(reverbFilter)
      music.connect(musicReverbSend)

      const effects = new tone.Gain(MASTER_BUS_CONFIG.effectsGain).connect(compressor)
      const fxReverbSend = new tone.Gain(REVERB_SEND.campus.fx).connect(reverbFilter)
      effects.connect(fxReverbSend)

      // Bus de ambiente sutil (proporcional al volumen maestro/SFX, con nivel independiente opcional).
      const ambience = new tone.Gain(MASTER_BUS_CONFIG.ambienceGain * this.ambienceLevel).connect(compressor)
      const ambienceReverbSend = new tone.Gain(AMBIENCE_SPECS.campus.reverbSend).connect(reverbFilter)
      ambience.connect(ambienceReverbSend)

      // Los diálogos entran secos al compresor con filtro cálido para preservar nitidez y suavidad.
      const voiceFilter = new tone.Filter({ type: 'lowpass', frequency: 1650, rolloff: -12 }).connect(compressor)
      const dashFilter = new tone.Filter({ type: 'bandpass', frequency: 650, Q: 1.1 }).connect(effects)
      const pageFilter = new tone.Filter({ type: 'bandpass', frequency: 1180, Q: 0.85 }).connect(effects)

      const stepFilters = {} as Record<StepSurface, ToneModule.Filter>
      const stepNoises = {} as Record<StepSurface, ToneModule.NoiseSynth>
      for (const surface of STEP_SURFACES) {
        const recipe = STEP_RECIPES[surface]
        stepFilters[surface] = new tone.Filter({
          type: recipe.filterType,
          frequency: recipe.frequency,
          Q: recipe.q,
        }).connect(effects)
        stepNoises[surface] = new tone.NoiseSynth({
          volume: -28,
          noise: { type: recipe.noise },
          envelope: { attack: 0.004, decay: recipe.decay, sustain: 0, release: 0.015 },
        }).connect(stepFilters[surface])
      }

      this.rig = {
        tone, output, music, musicReverbSend, fxReverbSend, ambience, ambienceReverbSend, voiceFilter, dashFilter, stepFilters, stepNoises,
        voice: new tone.Synth({ volume: -27, oscillator: { type: 'triangle' }, envelope: { attack: 0.004, decay: 0.048, sustain: 0, release: 0.032 } }).connect(voiceFilter),
        chime: new tone.PolySynth(tone.Synth, { volume: -19, oscillator: { type: 'triangle' }, envelope: { attack: 0.005, decay: 0.36, sustain: 0.12, release: 0.6 } }).connect(effects),
        crystal: new tone.PolySynth(tone.Synth, { volume: -20, oscillator: { type: 'sine' }, envelope: { attack: 0.004, decay: 0.55, sustain: 0.08, release: 1.15 } }).connect(effects),
        swell: new tone.PolySynth(tone.Synth, { volume: -23, oscillator: { type: 'triangle' }, envelope: { attack: 0.09, decay: 0.5, sustain: 0.45, release: 1.35 } }).connect(effects),
        noise: new tone.NoiseSynth({ volume: -32, noise: { type: 'brown' }, envelope: { attack: 0.008, decay: 0.09, sustain: 0 } }).connect(dashFilter),
        pageNoise: new tone.NoiseSynth({ volume: -35, noise: { type: 'pink' }, envelope: { attack: 0.012, decay: 0.12, sustain: 0 } }).connect(pageFilter),
        thump: new tone.MembraneSynth({ volume: -14, octaves: 3, pitchDecay: 0.055, envelope: { attack: 0.003, decay: 0.2, sustain: 0, release: 0.12 } }).connect(effects),
      }
      this.applyVolume()
      this.syncMusic()
      this.syncAmbience()
    } catch {
      // Sin audio el juego sigue; un gesto posterior puede reintentarlo.
      this.loading = null
      this.syncStatus()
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

  /** Ajusta la proximidad a objetivos (0..1) y cruza las capas de armonía y pulso. */
  setProximity(proximity: number): void {
    const clamped = Math.min(1, Math.max(0, proximity))
    if (Math.abs(clamped - this.context.proximity) < 0.02 && clamped !== 0 && clamped !== 1) return
    this.context = { ...this.context, proximity: clamped }
    this.player?.setContext(this.context, 0.55)
  }

  /** Ajusta el clima activo para el crossfade entre calor y frío. */
  setClimate(climate: 'frio' | 'calor' | null): void {
    if (climate === this.context.climate) return
    this.context = { ...this.context, climate }
    this.player?.setContext(this.context, LAYER_CROSSFADE)
  }

  private applyVolume(): void {
    if (!this.rig) return
    const { output, tone } = this.rig
    output.mute = this.muted || this.volume === 0
    if (!output.mute) output.volume.rampTo(tone.gainToDb(this.volume), 0.08)
  }

  private applyReverb(seconds = FADE): void {
    if (!this.rig || !this.wanted) return
    const profile = REVERB_SEND[this.wanted]
    this.rig.musicReverbSend.gain.rampTo(this.exclusive ? MASTER_BUS_CONFIG.rhythmReverbSend : profile.music, seconds)
    this.rig.fxReverbSend.gain.rampTo(profile.fx, seconds)
  }

  /**
   * Cambia de pista con fundido cruzado. Detecta si existe `public/audio/<id>.mp3`
   * para reproducirlo con `Tone.Player`; si no existe o falla, usa la síntesis de `music.ts`.
   */
  playTrack(id: TrackId | null): void {
    if (id === this.wanted) return
    this.wanted = id
    this.trackToken++
    if (this.exclusive) return
    this.player?.stop()
    this.player = null
    this.syncMusic()
  }

  private syncMusic(): void {
    if (!this.rig || !this.wanted || this.player || this.exclusive) return
    const id = this.wanted
    this.applyReverb()
    if (this.fileStatus.get(id) === false) {
      this.player = new Player(this.rig.tone, id, TRACKS[id], this.rig.music, this.context)
      return
    }
    const token = ++this.trackToken
    void this.startTrack(id, token)
  }

  private async startTrack(id: TrackId, token: number): Promise<void> {
    const rig = this.rig
    if (!rig) return
    const stillWanted = () => token === this.trackToken && this.wanted === id && !this.exclusive && this.rig === rig
    const url = trackAudioUrl(id)
    const available = this.fileStatus.get(id) ?? (await this.probeTrackFile(url))
    if (!stillWanted()) return

    if (available) {
      let source: ToneModule.Player | null = null
      try {
        source = new rig.tone.Player({ loop: true })
        await source.load(url)
        if (!stillWanted()) {
          source.dispose()
          return
        }
        this.fileStatus.set(id, true)
        this.player = new FilePlayer(rig.tone, source, rig.music)
        return
      } catch {
        source?.dispose()
        this.fileStatus.set(id, false)
      }
    } else {
      this.fileStatus.set(id, false)
    }

    if (stillWanted()) {
      this.player = new Player(rig.tone, id, TRACKS[id], rig.music, this.context)
    }
  }

  private async probeTrackFile(url: string): Promise<boolean> {
    if (typeof fetch !== 'function') return false
    try {
      const response = await fetch(url, { method: 'HEAD' })
      if (response.status === 405) return true
      return isAudioResponse(response)
    } catch {
      return false
    }
  }

  /** Ajusta el volumen del canal de ambiente (0..1), proporcional al volumen maestro/SFX. */
  setAmbienceVolume(level: number): void {
    this.ambienceLevel = Math.min(1, Math.max(0, level))
    if (!this.rig) return
    const target = this.exclusive ? 0 : MASTER_BUS_CONFIG.ambienceGain * this.ambienceLevel
    this.rig.ambience.gain.rampTo(target, 0.25)
  }

  /** Cambia el paisaje sonoro de ambiente con crossfade limpio. */
  playAmbience(id: AmbienceId | null): void {
    if (id === this.wantedAmbience) return
    this.wantedAmbience = id
    if (this.exclusive) return
    this.ambienceBed?.stop()
    this.ambienceBed = null
    this.syncAmbience()
  }

  private syncAmbience(): void {
    if (!this.rig || this.exclusive || this.ambienceBed) return
    this.rig.ambience.gain.rampTo(MASTER_BUS_CONFIG.ambienceGain * this.ambienceLevel, 0.4)
    if (!this.wantedAmbience) return
    const spec = AMBIENCE_SPECS[this.wantedAmbience]
    this.rig.ambienceReverbSend.gain.rampTo(spec.reverbSend, AMBIENCE_FADE)
    this.ambienceBed = new AmbienceBed(this.rig.tone, spec, this.rig.ambience)
  }

  /** El minijuego de ritmo toma el transporte y lo devuelve al terminar. */
  setExclusive(exclusive: boolean): void {
    this.exclusive = exclusive
    this.trackToken++
    if (exclusive) {
      this.player?.release()
      this.player = null
      this.ambienceBed?.stop(0.35)
      this.ambienceBed = null
      this.rig?.ambience.gain.rampTo(0, 0.35)
      this.applyReverb(0.3)
    } else {
      this.syncMusic()
      this.syncAmbience()
    }
  }

  effect(name: EffectName, surface: StepSurface = 'stone'): void {
    const rig = this.rig
    if (!rig) return
    const at = this.slot(name, COOLDOWN[name] ?? 0.04)
    if (at === null) return

    if (name === 'step') {
      const recipe = STEP_RECIPES[surface]
      const alt = this.stepIndex++ % 2 === 0 ? 1 : -1
      const variation = alt * 0.45 + (Math.random() - 0.5) * 0.9
      rig.stepFilters[surface].frequency.setValueAtTime(stepFilterFrequency(surface, variation), at)
      rig.stepNoises[surface].triggerAttackRelease(recipe.decay, at, recipe.gain)
      return
    }

    const recipe = TONAL_RECIPES[name]
    if (!recipe) return
    if (recipe.swell) {
      rig.swell.triggerAttackRelease(recipe.swell.notes.map(midiToHz), recipe.swell.length, at, recipe.swell.velocity ?? 0.5)
    }
    if (recipe.chime) {
      const { notes, gap, length, velocity = 0.7, delay = 0 } = recipe.chime
      notes.forEach((midi, i) => rig.chime.triggerAttackRelease(midiToHz(midi), length, at + delay + i * gap, velocity))
    }
    if (recipe.crystal) {
      const { notes, gap, length, velocity = 0.62, delay = 0 } = recipe.crystal
      notes.forEach((midi, i) => rig.crystal.triggerAttackRelease(midiToHz(midi), length, at + delay + i * gap, velocity))
    }
    if (recipe.thump) {
      rig.thump.triggerAttackRelease(recipe.thump.pitch, recipe.thump.length, at, recipe.thump.velocity ?? 0.8)
    }
    if (recipe.air) {
      if (recipe.air.kind === 'page') {
        rig.pageNoise.triggerAttackRelease(recipe.air.length, at, recipe.air.velocity ?? 0.7)
      } else if (recipe.air.kind === 'dash') {
        rig.dashFilter.frequency.setValueAtTime(420, at)
        rig.dashFilter.frequency.exponentialRampToValueAtTime(1180, at + recipe.air.length * 0.75)
        rig.noise.triggerAttackRelease(recipe.air.length, at, recipe.air.velocity ?? 0.75)
      } else {
        rig.dashFilter.frequency.setValueAtTime(860, at)
        rig.noise.triggerAttackRelease(recipe.air.length, at, recipe.air.velocity ?? 0.45)
      }
    }
  }

  /** Hora para un sonido, o null si sonó hace muy poco. Siempre creciente. */
  private slot(key: string, gap: number): number | null {
    if (!this.rig) return null
    const now = this.rig.tone.now()
    if (now - (this.last.get(key) ?? -1) < gap) return null
    this.last.set(key, now)
    return now
  }

  /** Nota cristalina breve de las melodías del cine. */
  note(pitch: number): void {
    const at = this.slot('chime', 0.02)
    if (at === null || !this.rig) return
    this.rig.crystal.triggerAttackRelease(pitch, 0.65, at, 0.6)
    this.rig.chime.triggerAttackRelease(pitch, 0.3, at, 0.32)
  }

  /** Sonido breve y suave por letra; cada personaje conserva su propio timbre y cadencia. */
  letter(pitch: number, code: number, speakerId?: string): void {
    const at = this.slot('letter', 0.058)
    const rig = this.rig
    if (at === null || !rig) return
    const key = speakerId ?? '_default'
    const profile = voiceProfileFor(speakerId)
    if (this.lastSpeaker !== key) {
      this.lastSpeaker = key
      rig.voice.oscillator.type = profile.wave
      rig.voice.envelope.decay = profile.decay
      rig.voice.envelope.release = profile.release
      rig.voice.volume.value = profile.volume
      rig.voiceFilter.frequency.rampTo(profile.filterFreq, 0.02)
    }
    const offset = (((code * 7) % 5) - 2) * (profile.swing / 2)
    rig.voice.triggerAttackRelease(pitch * (1 + offset), 0.032, at, 0.72)
  }
}

export const audio = new AudioManager()
