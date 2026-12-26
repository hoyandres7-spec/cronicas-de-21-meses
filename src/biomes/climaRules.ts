import { lore } from '../data/lore'
import { ellipse } from '../engine/canvas'
import type { Input } from '../engine/Input'
import { TILE, type TileMap } from '../engine/TileMap'
import type { Drawable } from '../engine/TileRenderer'
import { useGameStore } from '../store/gameStore'
import { buffs } from '../store/items'
import type { Rect, Vec2 } from '../types/game'
import { BLIZZARDS, CHECKPOINTS, SHADES, SUN } from './clima'
import type { BiomeRules, RuleContext } from './rules'
import { CLIMA_HOT, type Theme, THEMES } from './themes'

export type Climate = 'frio' | 'calor'

/** Con frío el agua es suelo y el hielo es muro; con calor, al revés. */
export function applyClimate({ data }: TileMap, climate: Climate): void {
  const cold = climate === 'frio'
  data.ground.forEach((tile, i) => { if (tile === 'water') data.collision[i] = cold ? 0 : 1 })
  for (const object of data.objects) {
    if (object.kind !== 'ice') continue
    object.open = !cold
    data.collision[object.y * data.cols + object.x] = cold ? 1 : 0
  }
}

const inside = (zones: readonly Rect[], { x, y }: Vec2): boolean =>
  zones.some((z) => x >= z.x * TILE && x < (z.x + z.w) * TILE && y >= z.y * TILE && y < (z.y + z.h) * TILE)

interface ClimaConfig {
  cold: Theme
  hot: Theme
  blizzards: readonly Rect[]
  sun: readonly Rect[]
  shades: readonly Rect[]
}

const CLIMA: ClimaConfig = { cold: THEMES.clima, hot: CLIMA_HOT, blizzards: BLIZZARDS, sun: SUN, shades: SHADES }

export class ClimaRules implements BiomeRules {
  private readonly context: RuleContext
  private readonly config: ClimaConfig
  private climate: Climate = 'frio'
  private time = 0
  private exposure = 0
  private warned = false

  constructor(context: RuleContext, config: ClimaConfig = CLIMA) {
    this.context = context
    this.config = config
    applyClimate(context.map, this.climate)
    useGameStore.getState().setClimate(this.climate)
  }

  theme(): Theme {
    return this.climate === 'frio' ? this.config.cold : this.config.hot
  }

  checkpoint(): Vec2 {
    const { x } = this.context.player.feet
    return CHECKPOINTS.findLast((c) => c.x * TILE <= x) ?? { x: 4, y: 12 }
  }

  update(dt: number, input: Input): void {
    this.time += dt
    if (input.wasPressed('climate')) this.toggle()
    const at = this.context.player.feet
    if (this.climate === 'frio' && inside(this.config.blizzards, at)) this.blizzard(dt)
    else if (this.climate === 'calor' && inside(this.config.sun, at) && !inside(this.config.shades, at) && !buffs.has('heatproof')) this.expose(dt, 3)
    else this.exposure = 0
  }

  private toggle(): void {
    const { map, player, particles, shake } = this.context
    const next: Climate = this.climate === 'frio' ? 'calor' : 'frio'
    applyClimate(map, next)
    // Nunca se cambia el suelo bajo los pies de Vanesa.
    if (map.overlaps(player.body)) {
      applyClimate(map, this.climate)
      useGameStore.getState().notify(this.climate === 'frio' ? lore.ui.onIce : lore.ui.inIce)
      return
    }
    this.climate = next
    useGameStore.getState().setClimate(next)
    particles.emit(next === 'frio' ? 'glint' : 'spark', player.feet.x, player.feet.y - 14, 24)
    shake(3, 0.25)
  }

  private blizzard(dt: number): void {
    const { player } = this.context
    if ((useGameStore.getState().progress.inventory.bolsa ?? 0) > 0) {
      player.speedMultiplier *= 0.8
      return
    }
    player.push = { x: -150, y: player.push.y }
    this.expose(dt, 4)
    if (!this.warned) useGameStore.getState().notify(lore.ui.needWarmth)
    this.warned = true
  }

  /** Desgaste por pulsos, para no tocar la interfaz en cada fotograma. */
  private expose(dt: number, amount: number): void {
    this.exposure += dt
    if (this.exposure < 0.25) return
    this.exposure -= 0.25
    const { x, y } = this.context.player.feet
    this.context.particles.emit(this.climate === 'frio' ? 'snow' : 'spark', x, y - 24, 2)
    this.context.drain(amount)
  }

  drawGround(ctx: CanvasRenderingContext2D): void {
    if (this.climate === 'calor') {
      ctx.fillStyle = 'rgba(255,214,120,.2)'
      for (const z of this.config.sun) ctx.fillRect(z.x * TILE, z.y * TILE, z.w * TILE, z.h * TILE)
    }
    ctx.fillStyle = this.climate === 'calor' ? 'rgba(70,30,60,.5)' : 'rgba(40,70,110,.18)'
    for (const z of this.config.shades) ctx.fillRect(z.x * TILE + 1, z.y * TILE + 1, z.w * TILE - 2, z.h * TILE - 2)
    if (this.climate !== 'frio') return
    ctx.fillStyle = 'rgba(255,255,255,.95)'
    for (const z of this.config.blizzards) {
      for (let i = 0; i < 90; i++) {
        const w = z.w * TILE
        const x = w - ((this.time * (170 + (i % 5) * 30) + i * 53) % w)
        ctx.fillRect(z.x * TILE + Math.round(x), z.y * TILE + ((i * 37) % (z.h * TILE)), 16 + (i % 4) * 8, 2)
      }
    }
  }

  drawables(): Drawable[] {
    return this.config.shades.map((z): Drawable => {
      const x = (z.x + z.w / 2) * TILE
      const top = z.y * TILE
      return {
        feet: top + 6,
        draw: (ctx) => {
          ctx.fillStyle = '#8b6a58'
          ctx.fillRect(x - 1, top - 34, 3, 38)
          ellipse(ctx, '#b84f4a', x, top - 32, z.w * 13, 9)
          ellipse(ctx, '#f2e2c4', x, top - 34, z.w * 6, 7)
          ellipse(ctx, '#d8685c', x, top - 37, z.w * 3, 4)
        },
      }
    })
  }
}
