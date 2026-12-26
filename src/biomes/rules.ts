import type { Input } from '../engine/Input'
import type { Light } from '../engine/Lighting'
import type { Particles } from '../engine/Particles'
import type { Player } from '../engine/Player'
import type { TileMap } from '../engine/TileMap'
import type { Drawable } from '../engine/TileRenderer'
import type { Vec2 } from '../types/game'
import type { Theme } from './themes'

/** Lo que una zona puede usar para aplicar sus mecánicas. */
export interface RuleContext {
  readonly player: Player
  readonly map: TileMap
  readonly particles: Particles
  /** Resta energía, empuja y da invulnerabilidad breve. */
  hurt: (amount: number, from: Vec2) => void
  /** Resta energía sin empujar. */
  drain: (amount: number) => void
  shake: (strength: number, seconds: number) => void
}

/** Mecánica propia de una zona. */
export interface BiomeRules {
  update: (dt: number, input: Input) => void
  /** Aspecto actual, si cambia durante el juego. */
  theme?: () => Theme
  /** Tile al que se vuelve al quedarse sin energía. */
  checkpoint?: () => Vec2
  /** Luces propias de la mecánica. */
  lights?: () => Light[]
  /** Suelo dinámico, debajo de los objetos. */
  drawGround?: (ctx: CanvasRenderingContext2D) => void
  /** Elementos que se ordenan por profundidad con el resto. */
  drawables?: () => Drawable[]
}
