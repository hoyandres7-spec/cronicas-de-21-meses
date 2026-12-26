import type { Size, Vec2 } from '../types/game'
import type { Input } from './Input'

export interface Scene {
  readonly world: Size
  /** Punto que sigue la cámara. */
  readonly focus: Vec2
  /** `input` es null cuando la persona no controla el mundo. */
  update(dt: number, input: Input | null): void
  /** Dibuja en coordenadas de mundo; `view` es la esquina visible. */
  render(ctx: CanvasRenderingContext2D, view: Vec2, size: Size): void
}
