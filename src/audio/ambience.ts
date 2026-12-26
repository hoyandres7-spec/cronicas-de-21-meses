import type { BiomeId } from '../store/save'
import type { GameState } from '../types/game'

export type AmbienceId = 'campus' | 'fruteria' | 'clima-frio' | 'clima-calor' | 'cine' | 'santuario'

export interface NoiseBedSpec {
  readonly type: 'brown' | 'pink' | 'white'
  readonly filterType: 'lowpass' | 'bandpass' | 'highpass'
  readonly frequency: number
  readonly q: number
  readonly volume: number
  readonly lfoRate: number
  readonly lfoMin: number
  readonly lfoMax: number
}

export interface HumSpec {
  readonly freq: number
  readonly harmonicFreq: number
  readonly volume: number
  readonly flutterRate: number
}

export interface CicadaSpec {
  readonly frequency: number
  readonly q: number
  readonly volume: number
  readonly pulseRate: number
}

export interface EtherealChimeSpec {
  readonly notes: readonly number[]
  readonly minIntervalMs: number
  readonly maxIntervalMs: number
  readonly volume: number
}

export interface AmbienceSpec {
  /** Nivel base sutil dentro del bus `ambience` (0..1). */
  readonly gain: number
  /** Envío a la reverb espacial paralela. */
  readonly reverbSend: number
  readonly noise: NoiseBedSpec
  readonly hum?: HumSpec
  readonly cicadas?: CicadaSpec
  readonly chimes?: EtherealChimeSpec
}

/** Duración del crossfade entre paisajes sonoros, en segundos. */
export const AMBIENCE_FADE = 1.6

/** Recetas sutiles de ambiente para cada bioma y variante climática. */
export const AMBIENCE_SPECS: Record<AmbienceId, AmbienceSpec> = {
  campus: {
    gain: 0.34,
    reverbSend: 0.3,
    noise: { type: 'pink', filterType: 'bandpass', frequency: 360, q: 1.1, volume: -27, lfoRate: 0.09, lfoMin: 240, lfoMax: 520 },
  },
  fruteria: {
    gain: 0.32,
    reverbSend: 0.24,
    noise: { type: 'pink', filterType: 'bandpass', frequency: 520, q: 0.85, volume: -28, lfoRate: 0.13, lfoMin: 340, lfoMax: 760 },
  },
  'clima-frio': {
    gain: 0.42,
    reverbSend: 0.38,
    noise: { type: 'pink', filterType: 'bandpass', frequency: 780, q: 2.2, volume: -24, lfoRate: 0.17, lfoMin: 460, lfoMax: 1280 },
  },
  'clima-calor': {
    gain: 0.36,
    reverbSend: 0.26,
    noise: { type: 'brown', filterType: 'lowpass', frequency: 480, q: 0.7, volume: -30, lfoRate: 0.1, lfoMin: 320, lfoMax: 660 },
    cicadas: { frequency: 3850, q: 3.2, volume: -34, pulseRate: 0.65 },
  },
  cine: {
    gain: 0.38,
    reverbSend: 0.28,
    noise: { type: 'brown', filterType: 'lowpass', frequency: 190, q: 0.9, volume: -29, lfoRate: 0.35, lfoMin: 150, lfoMax: 240 },
    hum: { freq: 60, harmonicFreq: 120, volume: -36, flutterRate: 2.4 },
  },
  santuario: {
    gain: 0.36,
    reverbSend: 0.56,
    noise: { type: 'pink', filterType: 'bandpass', frequency: 680, q: 1.0, volume: -32, lfoRate: 0.08, lfoMin: 480, lfoMax: 920 },
    chimes: { notes: [72, 76, 79, 83, 84, 88], minIntervalMs: 2600, maxIntervalMs: 4400, volume: -27 },
  },
}

/** Selecciona el paisaje sonoro según el estado actual, el bioma y el clima. */
export function ambienceFor(
  state: GameState,
  biome: BiomeId,
  climate: 'frio' | 'calor' | null,
): AmbienceId | null {
  if (state === 'COMBAT' || state === 'RHYTHM' || state === 'ENDING') return null
  if (state === 'MENU') return 'campus'
  if (biome === 'clima') return climate === 'calor' ? 'clima-calor' : 'clima-frio'
  return biome
}
