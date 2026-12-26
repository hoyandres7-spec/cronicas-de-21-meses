import type { BiomeId } from '../store/save'
import type { Size, Vec2 } from '../types/game'
import type { Input } from './Input'
import type { Particles } from './Particles'

export interface Scene {
  readonly world: Size
  /** Punto que sigue la cámara. */
  readonly focus: Vec2
  readonly biome: BiomeId
  /** Posición que se guarda en la partida. */
  readonly position: Vec2
  readonly particles: Particles
  pendingShake: { strength: number; seconds: number } | null
  /** `input` es null cuando la persona no controla el mundo. */
  update(dt: number, input: Input | null, view: Vec2, size: Size): void
  /** Dibuja en coordenadas de mundo; `view` es la esquina visible. */
  render(ctx: CanvasRenderingContext2D, view: Vec2, size: Size): void
}
