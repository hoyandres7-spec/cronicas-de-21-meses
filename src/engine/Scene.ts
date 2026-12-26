import type { Size, Vec2 } from '../types/game'
import type { Camera } from './Camera'

export interface Scene {
  readonly world: Size
  /** Punto que sigue la cámara. */
  readonly focus: Vec2
  update(dt: number, camera: Camera): void
  /** Dibuja en coordenadas de mundo; `view` es la esquina visible. */
  render(ctx: CanvasRenderingContext2D, view: Vec2, size: Size): void
}
