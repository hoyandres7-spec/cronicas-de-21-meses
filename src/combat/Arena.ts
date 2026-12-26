import type { Vec2 } from '../types/game'
import { ARENA, DODGE_SECONDS, type Element, type Hazard, HEART_RADIUS, touches, waveX } from './hazards'

export const HEART_SPEED = 130
const INVULNERABLE = 1

export interface ArenaOptions {
  pace: number
  /** Golpes que absorbe el escudo. */
  shield: number
  fast: boolean
  /** Elementos que no hacen daño durante este turno. */
  immune: readonly Element[]
}

/** Ocho segundos de esquiva, sin dibujo ni React. */
export class Arena {
  readonly heart: Vec2 = { x: ARENA.w / 2, y: ARENA.h / 2 }
  readonly hazards: readonly Hazard[]
  time = 0
  /** Reloj de los ataques; más lento con pasiflora o Modo Historia. */
  attackTime = 0
  hits = 0
  absorbed = 0
  safeLeft = 0
  climate: Element = 'frio'
  /** Frentes neutralizados con el clima correcto. */
  neutralized = 0
  private readonly passed = new Set<Hazard>()
  private readonly options: ArenaOptions

  constructor(hazards: readonly Hazard[], options: ArenaOptions) {
    this.hazards = hazards
    this.options = options
  }

  get done(): boolean {
    return this.time >= DODGE_SECONDS
  }

  get shield(): number {
    return this.options.shield - this.absorbed
  }

  toggleClimate(): void {
    this.climate = this.climate === 'calor' ? 'frio' : 'calor'
  }

  /** Avanza y devuelve lo ocurrido en este paso. */
  update(dt: number, direction: Vec2): 'hit' | 'shield' | 'neutral' | null {
    this.time += dt
    this.attackTime += dt * this.options.pace
    this.safeLeft = Math.max(0, this.safeLeft - dt)
    const speed = HEART_SPEED * (this.options.fast ? 1.35 : 1)
    const limit = (value: number, max: number) => Math.min(max - HEART_RADIUS - 2, Math.max(HEART_RADIUS + 2, value))
    this.heart.x = limit(this.heart.x + direction.x * speed * dt, ARENA.w)
    this.heart.y = limit(this.heart.y + direction.y * speed * dt, ARENA.h)

    let event: 'neutral' | null = null
    for (const hazard of this.hazards) {
      if (hazard.kind === 'wave' && !this.passed.has(hazard) && this.attackTime > hazard.at) {
        const x = waveX(hazard, this.attackTime)
        const beyond = hazard.from === 'left' ? x > this.heart.x : x < this.heart.x
        if (beyond) {
          this.passed.add(hazard)
          if (this.climate !== hazard.element) {
            this.neutralized++
            event = 'neutral'
          }
        }
      }
      if (!touches(hazard, this.attackTime, this.heart) || this.harmless(hazard) || this.safeLeft > 0) continue
      this.safeLeft = INVULNERABLE
      if (this.shield > 0) {
        this.absorbed++
        return 'shield'
      }
      this.hits++
      return 'hit'
    }
    return event
  }

  private harmless(hazard: Hazard): boolean {
    if (hazard.kind === 'wave') return this.climate !== hazard.element || this.options.immune.includes(hazard.element)
    if (hazard.kind !== 'mover') return false
    return (hazard.sprite === 'ember' && this.options.immune.includes('calor')) || (hazard.sprite === 'flake' && this.options.immune.includes('frio'))
  }
}
