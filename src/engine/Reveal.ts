import type { Vec2 } from '../types/game'
import { illuminates, type Light } from './Lighting'

/** Segundos de luz continua que necesita una pista. */
export const REVEAL_SECONDS = 0.8

/** Mide cuánto tiempo lleva la linterna sobre cada pista oculta. */
export class Reveal {
  private readonly charge = new Map<string, number>()

  progress(id: string): number {
    return Math.min(1, (this.charge.get(id) ?? 0) / REVEAL_SECONDS)
  }

  /** Devuelve true en el momento en que la pista queda al descubierto. */
  update(id: string, at: Vec2, torch: Light, dt: number): boolean {
    const before = this.charge.get(id) ?? 0
    if (before >= REVEAL_SECONDS) return false
    // Sin luz la pista se vuelve a apagar, más despacio de lo que se revela.
    const after = illuminates(torch, at) ? before + dt : Math.max(0, before - dt * 0.5)
    this.charge.set(id, after)
    return after >= REVEAL_SECONDS
  }
}
