import { FRAGMENT_TOTAL } from '../store/save'
import type { Vec2 } from '../types/game'

export const RISE_SECONDS = 15

const ease = (t: number) => t * t * (3 - 2 * t)
const clamp = (t: number) => Math.min(1, Math.max(0, t))

/** Corazón de 21 estrellas centrado en el origen, con radio cercano a 1. */
export const STARS: readonly Vec2[] = Array.from({ length: FRAGMENT_TOTAL }, (_, i) => {
  const a = (i / FRAGMENT_TOTAL) * Math.PI * 2
  return {
    x: Math.sin(a) ** 3,
    y: -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16,
  }
})

export interface FinaleFrame {
  /** Cuánto ha subido la cámara, de 0 (jardín) a 1 (cielo). */
  camera: number
  /** Avance de cada luz desde su pedestal hasta su estrella. */
  lights: number[]
  /** Trazo de la constelación, de 0 a 1. */
  line: number
}

/** Guion de la cinemática en función del tiempo. */
export function finaleAt(seconds: number): FinaleFrame {
  return {
    camera: ease(clamp((seconds - 1.5) / 8)),
    lights: STARS.map((_, i) => ease(clamp((seconds - 1 - i * 0.2) / 5))),
    line: ease(clamp((seconds - 10.4) / 3)),
  }
}
