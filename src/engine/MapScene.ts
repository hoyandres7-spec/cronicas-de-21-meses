import type { Size, Vec2 } from '../types/game'
import { makeCanvas } from './canvas'
import type { Input } from './Input'
import { GHOST_LIFE, Player } from './Player'
import { hash } from './random'
import type { Scene } from './Scene'
import { TILE, TileMap, type TileMapData } from './TileMap'
import { TileRenderer } from './TileRenderer'
import { drawShadow, drawVanesa } from './vanesaSprite'

const STILL = { direction: { x: 0, y: 0 }, dash: false, interact: false }

function paintGlow(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(256, 256)
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, 'rgba(255,214,140,.7)')
  g.addColorStop(0.25, 'rgba(244,170,90,.26)')
  g.addColorStop(1, 'rgba(244,150,80,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  return canvas
}

/** Exploración de un tilemap con Vanesa. */
export class MapScene implements Scene {
  readonly world: Size
  private readonly map: TileMap
  private readonly tiles: TileRenderer
  private readonly glow = paintGlow()
  private readonly player: Player
  private readonly lamps: Vec2[]
  private readonly lampFeet: Vec2[]
  private readonly fireflies: { x: number; y: number; phase: number }[]
  private time = 0

  constructor(data: TileMapData) {
    this.map = new TileMap(data)
    this.tiles = new TileRenderer(this.map)
    this.world = this.map.size
    this.player = new Player(data.spawn)
    this.lamps = data.objects.filter((o) => o.kind === 'lamp').map((o) => ({ x: (o.x + 0.5) * TILE, y: o.y * TILE - 18 }))
    this.lampFeet = this.lamps.map((lamp) => ({ x: lamp.x, y: lamp.y + 46 }))
    this.fireflies = Array.from({ length: 90 }, (_, i) => ({
      x: hash(i, 21) * this.world.w, y: hash(i, 22) * this.world.h, phase: hash(i, 23) * Math.PI * 2,
    }))
  }

  get focus(): Vec2 {
    const { x, y } = this.player.feet
    return { x, y: y - 16 }
  }

  update(dt: number, input: Input | null): void {
    this.time += dt
    this.player.update(dt, this.map, input ? {
      direction: input.direction(), dash: input.wasPressed('dash'), interact: input.wasPressed('interact'),
    } : STILL)
  }

  render(ctx: CanvasRenderingContext2D, view: Vec2, size: Size): void {
    this.tiles.drawGround(ctx, view, size)
    const { player } = this
    const { x, y } = player.feet
    // Bajo el personaje: encima quemaría los colores del sprite.
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    this.drawGlow(ctx, x, y - 10, 110 + 20 * player.dashCharge)
    ctx.restore()
    this.tiles.drawSorted(ctx, view, size, [{
      feet: y,
      draw: (c) => {
        c.save()
        for (const ghost of player.ghosts) {
          c.globalAlpha = (ghost.life / GHOST_LIFE) * 0.4
          drawVanesa(c, ghost.x, ghost.y, { facing: ghost.facing, pose: 'walk', stride: ghost.stride, time: 1 })
        }
        c.restore()
        drawShadow(c, x, y, this.lampFeet)
        drawVanesa(c, x, y, player)
      },
    }])
    this.tiles.drawUpper(ctx, view, size)

    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const lamp of this.lamps) this.drawGlow(ctx, lamp.x, lamp.y, 180)
    for (const fly of this.fireflies) {
      const a = this.time * 0.7 + fly.phase
      const fx = fly.x + Math.cos(a) * 18
      const fy = fly.y + Math.sin(a * 1.4) * 14
      if (fx < view.x - 12 || fy < view.y - 12 || fx > view.x + size.w + 12 || fy > view.y + size.h + 12) continue
      ctx.globalAlpha = 0.3 + 0.7 * Math.max(0, Math.sin(a * 2.2))
      this.drawGlow(ctx, fx, fy, 22)
      ctx.fillStyle = '#ffe6ae'
      ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2)
    }
    ctx.restore()
  }

  private drawGlow(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
    ctx.drawImage(this.glow, x - size / 2, y - size / 2, size, size)
  }
}
