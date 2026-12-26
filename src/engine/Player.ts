import type { Rect, Vec2 } from '../types/game'
import { moveBody } from './Collision'
import { TILE, type TileMap } from './TileMap'

export type Facing = 'up' | 'down' | 'left' | 'right'
export type Pose = 'idle' | 'walk' | 'interact'

export interface PlayerIntent {
  direction: Vec2
  dash: boolean
  interact: boolean
}

export interface Ghost extends Vec2 { life: number; facing: Facing; stride: number }

export const WALK_SPEED = 105
export const DASH_SPEED = 330
export const DASH_TIME = 0.16
export const DASH_COOLDOWN = 0.8
export const GHOST_LIFE = 0.28
const GHOST_EVERY = 0.03
const INTERACT_TIME = 0.35
const ACCELERATION = 14

const FACING_VECTOR: Record<Facing, Vec2> = {
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
}

/** Vanesa: movimiento, dash y estado de animación, sin nada de dibujo. */
export class Player {
  readonly body: Rect
  facing: Facing = 'down'
  /** Fase del paso en radianes; avanza con la distancia real recorrida. */
  stride = 0
  time = 0
  speedMultiplier = 1
  canDash = true
  ghosts: Ghost[] = []
  private velocity: Vec2 = { x: 0, y: 0 }
  private dashDirection: Vec2 = { x: 0, y: 1 }
  private dashLeft = 0
  private cooldown = 0
  private interactLeft = 0
  private ghostTimer = 0
  private moving = false
  /** Impulso externo que se desvanece solo (golpes, viento). */
  push: Vec2 = { x: 0, y: 0 }
  private safeLeft = 0

  constructor(tile: Vec2) {
    this.body = { x: tile.x * TILE + 9, y: tile.y * TILE + 12, w: 14, h: 10 }
  }

  /** Coloca los pies en un punto si está libre; si no, conserva la posición. */
  placeAt(feet: Vec2, map: TileMap): boolean {
    const target = { ...this.body, x: feet.x - this.body.w / 2, y: feet.y - this.body.h }
    if (map.overlaps(target)) return false
    Object.assign(this.body, target)
    return true
  }

  /** Centro de los pies. */
  get feet(): Vec2 {
    return { x: this.body.x + this.body.w / 2, y: this.body.y + this.body.h }
  }

  /** Velocidad actual en píxeles por segundo (solo lectura). */
  get vel(): Vec2 {
    return { x: this.velocity.x, y: this.velocity.y }
  }

  get pose(): Pose {
    if (this.interactLeft > 0) return 'interact'
    return this.moving ? 'walk' : 'idle'
  }

  /** Invulnerable un momento después de un golpe. */
  get safe(): boolean {
    return this.safeLeft > 0
  }

  /** Empuja a Vanesa lejos de `from`. Devuelve false si estaba protegida. */
  knock(from: Vec2): boolean {
    if (this.safe) return false
    const { x, y } = this.feet
    const length = Math.hypot(x - from.x, y - from.y) || 1
    this.push = { x: ((x - from.x) / length) * 260, y: ((y - from.y) / length) * 260 }
    this.safeLeft = 1
    this.dashLeft = 0
    return true
  }

  get dashing(): boolean {
    return this.dashLeft > 0
  }

  /** De 0 (recién usado) a 1 (listo). */
  get dashCharge(): number {
    return 1 - this.cooldown / DASH_COOLDOWN
  }

  update(dt: number, map: TileMap, intent: PlayerIntent): void {
    this.time += dt
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.safeLeft = Math.max(0, this.safeLeft - dt)
    this.interactLeft = Math.max(0, this.interactLeft - dt)
    this.dashLeft = this.dashLeft - dt > 1e-9 ? this.dashLeft - dt : 0
    for (const ghost of this.ghosts) ghost.life -= dt
    this.ghosts = this.ghosts.filter((ghost) => ghost.life > 0)

    const { direction } = intent
    const wantsMove = direction.x !== 0 || direction.y !== 0
    if (intent.interact && !this.dashing) this.interactLeft = INTERACT_TIME
    if (wantsMove && !this.dashing && this.interactLeft === 0) this.turn(direction)
    if (intent.dash && this.canDash && this.cooldown === 0) {
      this.dashDirection = wantsMove ? { ...direction } : { ...FACING_VECTOR[this.facing] }
      this.dashLeft = DASH_TIME
      this.cooldown = DASH_COOLDOWN
      this.interactLeft = 0
      this.ghostTimer = 0
    }

    if (this.dashing) {
      this.velocity = { x: this.dashDirection.x * DASH_SPEED, y: this.dashDirection.y * DASH_SPEED }
      this.ghostTimer -= dt
      if (this.ghostTimer <= 0) {
        this.ghosts.push({ ...this.feet, life: GHOST_LIFE, facing: this.facing, stride: this.stride })
        this.ghostTimer = GHOST_EVERY
      }
    } else {
      const speed = this.interactLeft > 0 ? 0 : WALK_SPEED * this.speedMultiplier
      const t = 1 - Math.exp(-ACCELERATION * dt)
      for (const axis of ['x', 'y'] as const) {
        this.velocity[axis] += (direction[axis] * speed - this.velocity[axis]) * t
        // Sin input el eje se detiene del todo, para no estorbar al corner sliding.
        if (direction[axis] === 0 && Math.abs(this.velocity[axis]) < 12) this.velocity[axis] = 0
      }
    }

    const { x, y } = this.body
    const hit = moveBody(map, this.body, {
      x: (this.velocity.x + this.push.x) * dt, y: (this.velocity.y + this.push.y) * dt,
    })
    const fade = Math.exp(-10 * dt)
    this.push = { x: this.push.x * fade, y: this.push.y * fade }
    if (hit.hitX) this.velocity.x = 0
    if (hit.hitY) this.velocity.y = 0
    const distance = Math.hypot(this.body.x - x, this.body.y - y)
    this.moving = distance > 0.15
    this.stride = this.moving ? this.stride + distance * 0.19 : 0
  }

  private turn({ x, y }: Vec2): void {
    // En diagonal se conserva la orientación si sigue siendo compatible.
    const current = FACING_VECTOR[this.facing]
    if (x !== 0 && y !== 0 && current.x * x + current.y * y > 0) return
    if (Math.abs(x) >= Math.abs(y)) this.facing = x > 0 ? 'right' : 'left'
    else this.facing = y > 0 ? 'down' : 'up'
  }
}
