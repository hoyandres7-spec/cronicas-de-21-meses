import { ellipse } from '../engine/canvas'
import type { Input } from '../engine/Input'
import type { Light } from '../engine/Lighting'
import { TILE } from '../engine/TileMap'
import type { Drawable } from '../engine/TileRenderer'
import { tuning, useGameStore } from '../store/gameStore'
import { buffs } from '../store/items'
import { FRAGMENT_TOTAL } from '../store/save'
import type { Vec2 } from '../types/game'
import { ClimaRules } from './climaRules'
import { cartY } from './fruteriaRules'
import type { BiomeRules, RuleContext } from './rules'
import { HEART, PEDESTALS, safeTile, SHADOWS } from './santuario'
import { SANTUARIO_HOT, type Theme, THEMES } from './themes'

const LIGHT_EVERY = 0.22

/** Reúne las mecánicas del juego y enciende un pedestal por Fragmento. */
export class SantuarioRules implements BiomeRules {
  private readonly context: RuleContext
  private readonly clima: ClimaRules
  private time = 0
  private shadowTime = 0
  private wait = 0
  private lit: number

  constructor(context: RuleContext) {
    this.context = context
    this.clima = new ClimaRules(context, { cold: THEMES.santuario, hot: SANTUARIO_HOT, blizzards: [], sun: [], shades: [] })
    this.lit = useGameStore.getState().progress.fragments.length
    this.applyLights()
  }

  theme(): Theme {
    return this.clima.theme()
  }

  checkpoint(): Vec2 {
    const { x, y } = this.context.player.feet
    return safeTile({ x: x / TILE, y: y / TILE })
  }

  update(dt: number, input: Input): void {
    this.time += dt
    this.shadowTime += dt * (buffs.has('calm') ? 0.4 : 1) * tuning().world.obstaclePace
    this.clima.update(dt, input)
    const { x, y } = this.context.player.feet
    for (const lane of SHADOWS) {
      const at = { x: (lane.x + 0.5) * TILE, y: (cartY(lane, this.shadowTime) + 0.5) * TILE }
      if (Math.hypot(at.x - x, at.y - y + 6) < 20) this.context.hurt(12, at)
    }
    this.lightPedestals(dt)
  }

  /** Las luces nuevas se encienden una tras otra. */
  private lightPedestals(dt: number): void {
    const owned = useGameStore.getState().progress.fragments.length
    if (this.lit >= owned) {
      this.finish(dt)
      return
    }
    this.wait -= dt
    if (this.wait > 0) return
    this.wait = this.lit + 1 < owned ? LIGHT_EVERY : 0
    this.lit++
    this.applyLights()
    const spot = PEDESTALS[this.lit - 1]
    if (spot) this.context.particles.emit('glint', (spot.x + 0.5) * TILE, spot.y * TILE - 8, 12)
  }

  /** Con las 21 encendidas empieza el final, una sola vez. */
  private finish(dt: number): void {
    const { progress, startEnding } = useGameStore.getState()
    if (this.lit < FRAGMENT_TOTAL || !('santuario/encendido' in progress.decisions) || 'final/visto' in progress.decisions) return
    this.wait += dt
    if (this.wait > 1.6) startEnding()
  }

  private applyLights(): void {
    for (const object of this.context.map.data.objects) {
      if (object.kind === 'pedestal') object.lit = Number(object.id.split('-')[1]) <= this.lit
      else if (object.kind === 'heart') object.lit = this.lit >= FRAGMENT_TOTAL
    }
  }

  drawables(): Drawable[] {
    return SHADOWS.map((lane): Drawable => {
      const x = (lane.x + 0.5) * TILE
      const y = (cartY(lane, this.shadowTime) + 0.5) * TILE
      return {
        feet: y + 10,
        draw: (ctx) => {
          ctx.save()
          for (let i = 3; i > 0; i--) {
            ctx.globalAlpha = 0.28
            ellipse(ctx, '#6d5aa8', x + Math.sin(this.time * 5 + i) * 3, y - 4 - i * 3, 13 - i * 2, 14 - i)
          }
          ctx.globalAlpha = 1
          ellipse(ctx, '#2a1f4a', x, y - 4, 12, 13)
          ctx.fillStyle = '#d9ccff'
          ctx.fillRect(x - 5, y - 8, 3, 4)
          ctx.fillRect(x + 3, y - 8, 3, 4)
          ctx.restore()
        },
      }
    })
  }

  lights(): Light[] {
    const lit = PEDESTALS.slice(0, this.lit).map(({ x, y }, i): Light => ({
      x: (x + 0.5) * TILE, y: y * TILE - 6, radius: 66, tint: '255,152,48', intensity: 0.9, glow: 0.38,
      flicker: 0.16, seed: i * 2.3 + x * 0.07,
    }))
    const heart: Light = {
      x: (HEART.x + 0.5) * TILE, y: HEART.y * TILE - 34, radius: 124 + this.lit * 5,
      tint: '200,235,205', intensity: 0.78 + this.lit * 0.01, glow: 0.24, flicker: 0.06, seed: 42,
    }
    const shadows = SHADOWS.map((lane): Light => ({
      x: (lane.x + 0.5) * TILE, y: cartY(lane, this.shadowTime) * TILE + 8, radius: 46, tint: '170,140,255', intensity: 0.7, glow: 0.2,
    }))
    return [heart, ...lit, ...shadows]
  }
}
