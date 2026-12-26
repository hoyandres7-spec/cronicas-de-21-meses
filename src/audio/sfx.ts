import type { GroundTile } from '../engine/TileMap'
import type { BiomeId } from '../store/save'

export type StepSurface = 'stone' | 'grass' | 'snow'

export interface StepRecipe {
  readonly noise: 'brown' | 'pink' | 'white'
  readonly filterType: 'bandpass' | 'highpass' | 'lowpass'
  readonly frequency: number
  readonly q: number
  readonly decay: number
  readonly gain: number
  /** Variación relativa de frecuencia por paso (ej. 0.12 = ±12 %). */
  readonly jitter: number
}

/** Recetas acústicas de pasos según el terreno. */
export const STEP_RECIPES: Record<StepSurface, StepRecipe> = {
  stone: { noise: 'brown', filterType: 'bandpass', frequency: 580, q: 1.6, decay: 0.045, gain: 0.58, jitter: 0.12 },
  grass: { noise: 'pink', filterType: 'bandpass', frequency: 1250, q: 0.9, decay: 0.068, gain: 0.42, jitter: 0.16 },
  snow: { noise: 'white', filterType: 'highpass', frequency: 2100, q: 0.7, decay: 0.088, gain: 0.28, jitter: 0.14 },
}

/** Determina la superficie sonora de pisada según bioma, tile y clima vigente. */
export function stepSurfaceFor(
  biome: BiomeId,
  tile: GroundTile | undefined,
  climate: 'frio' | 'calor' | null,
): StepSurface {
  if (biome === 'clima' && climate !== 'calor') return 'snow'
  if (tile === 'grass' || tile === 'mud') return 'grass'
  return 'stone'
}

/** Aplica una ligera variación orgánica a la frecuencia del filtro de pisada. */
export function stepFilterFrequency(surface: StepSurface, variation: number): number {
  const recipe = STEP_RECIPES[surface]
  const offset = Math.max(-1, Math.min(1, variation)) * recipe.jitter
  return Math.round(recipe.frequency * (1 + offset))
}

export interface VoiceProfile {
  readonly wave: 'sine' | 'triangle'
  readonly filterFreq: number
  readonly decay: number
  readonly release: number
  /** Modulación sutil de tono por letra para dar musicalidad al diálogo. */
  readonly swing: number
  readonly volume: number
}

export const DEFAULT_VOICE_PROFILE: VoiceProfile = {
  wave: 'triangle',
  filterFreq: 1550,
  decay: 0.045,
  release: 0.03,
  swing: 0.035,
  volume: -27,
}

/** Timbre suave y distintivo por personaje de `lore.speakers`. */
export const VOICE_PROFILES: Record<string, VoiceProfile> = {
  vanesa: { wave: 'triangle', filterFreq: 1650, decay: 0.048, release: 0.032, swing: 0.045, volume: -27 },
  lumbre: { wave: 'sine', filterFreq: 3200, decay: 0.036, release: 0.04, swing: 0.085, volume: -27 },
  frutera: { wave: 'triangle', filterFreq: 1380, decay: 0.052, release: 0.028, swing: 0.06, volume: -26 },
  proyector: { wave: 'sine', filterFreq: 980, decay: 0.065, release: 0.045, swing: 0.025, volume: -25 },
}

export const voiceProfileFor = (speakerId?: string): VoiceProfile =>
  (speakerId && VOICE_PROFILES[speakerId]) || DEFAULT_VOICE_PROFILE

export interface ToneLayer {
  readonly notes: readonly number[]
  readonly gap: number
  readonly length: number
  readonly velocity?: number
  readonly delay?: number
}

export interface EffectRecipe {
  /** Campana/marimba cálida (triangle). */
  readonly chime?: ToneLayer
  /** Armónicos cristalinos agudos (sine brillante). */
  readonly crystal?: ToneLayer
  /** Acorde envolvente cálido para logros y portales. */
  readonly swell?: { readonly notes: readonly number[]; readonly length: number; readonly velocity?: number }
  /** Golpe suave grave de presencia. */
  readonly thump?: { readonly pitch: number; readonly length: number; readonly velocity?: number }
  /** Toque breve de aire filtrado. */
  readonly air?: { readonly kind: 'dash' | 'page' | 'soft'; readonly length: number; readonly velocity?: number }
}

/** Recetas multicapa orgánicas para los efectos tonales y envolventes. */
export const TONAL_RECIPES: Readonly<Record<string, EffectRecipe>> = {
  fragment: {
    swell: { notes: [60, 67], length: 1.15, velocity: 0.42 },
    crystal: { notes: [72, 79, 84, 88, 91, 96], gap: 0.062, length: 0.72, velocity: 0.68 },
    chime: { notes: [72, 76, 84], gap: 0.095, length: 0.55, velocity: 0.55 },
  },
  item: {
    chime: { notes: [79, 84], gap: 0.065, length: 0.22, velocity: 0.72 },
    crystal: { notes: [91], gap: 0, length: 0.28, velocity: 0.42, delay: 0.065 },
  },
  climate: {
    crystal: { notes: [88, 81, 76], gap: 0.055, length: 0.36, velocity: 0.58 },
    air: { kind: 'soft', length: 0.14, velocity: 0.45 },
  },
  shield: {
    chime: { notes: [64, 71], gap: 0.03, length: 0.26, velocity: 0.7 },
    crystal: { notes: [76], gap: 0, length: 0.34, velocity: 0.46, delay: 0.03 },
  },
  portal: {
    swell: { notes: [57, 64, 69], length: 1.25, velocity: 0.48 },
    crystal: { notes: [64, 69, 76, 81], gap: 0.105, length: 0.76, velocity: 0.55 },
    air: { kind: 'dash', length: 0.24, velocity: 0.4 },
  },
  solve: {
    swell: { notes: [48, 55, 64], length: 1.35, velocity: 0.52 },
    chime: { notes: [60, 64, 67, 72, 76], gap: 0.072, length: 0.46, velocity: 0.72 },
    crystal: { notes: [79, 84], gap: 0.09, length: 0.85, velocity: 0.58, delay: 0.26 },
  },
  victory: {
    thump: { pitch: 55, length: 0.32, velocity: 0.52 },
    swell: { notes: [48, 55, 60, 64], length: 1.85, velocity: 0.58 },
    chime: { notes: [60, 64, 67, 72, 76, 79, 84], gap: 0.095, length: 0.78, velocity: 0.76 },
    crystal: { notes: [84, 88, 91], gap: 0.11, length: 1.1, velocity: 0.62, delay: 0.42 },
  },
  perfect: {
    crystal: { notes: [91, 96], gap: 0.018, length: 0.085, velocity: 0.62 },
  },
  good: {
    chime: { notes: [86], gap: 0, length: 0.07, velocity: 0.52 },
  },
  hit: {
    thump: { pitch: 66, length: 0.22, velocity: 0.85 },
    air: { kind: 'soft', length: 0.07, velocity: 0.55 },
  },
  miss: {
    thump: { pitch: 105, length: 0.065, velocity: 0.28 },
  },
  dash: {
    air: { kind: 'dash', length: 0.18, velocity: 0.8 },
  },
  page: {
    air: { kind: 'page', length: 0.13, velocity: 0.72 },
  },
}
