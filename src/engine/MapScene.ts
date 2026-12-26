import type { Rect, Size, Vec2 } from '../types/game'
import { ellipse, makeCanvas } from './canvas'
import { moveBody } from './Collision'
import type { Input } from './Input'
import { hash } from './random'
import type { Scene } from './Scene'
import { TILE, TileMap, type TileMapData } from './TileMap'
import { TileRenderer } from './TileRenderer'

const SPEED = 105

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

/** Exploración sobre un tilemap, guiada por una pequeña luz. */
export class MapScene implements Scene {
  readonly world: Size
  private readonly map: TileMap
  private readonly tiles: TileRenderer
  private readonly glow = paintGlow()
  private readonly body: Rect
  private readonly lamps: Vec2[]
  private readonly fireflies: { x: number; y: number; phase: number }[]
  private time = 0

  constructor(data: TileMapData) {
    this.map = new TileMap(data)
    this.tiles = new TileRenderer(this.map)
    this.world = this.map.size
    this.body = { x: data.spawn.x * TILE + 9, y: data.spawn.y * TILE + 12, w: 14, h: 10 }
    this.lamps = data.objects.filter((o) => o.kind === 'lamp').map((o) => ({ x: (o.x + 0.5) * TILE, y: o.y * TILE - 18 }))
    this.fireflies = Array.from({ length: 90 }, (_, i) => ({
      x: hash(i, 21) * this.world.w, y: hash(i, 22) * this.world.h, phase: hash(i, 23) * Math.PI * 2,
    }))
  }

  get focus(): Vec2 {
    return { x: this.body.x + this.body.w / 2, y: this.body.y + this.body.h / 2 }
  }

  update(dt: number, input: Input | null): void {
    this.time += dt
    if (!input) return
    const direction = input.direction()
    moveBody(this.map, this.body, { x: direction.x * SPEED * dt, y: direction.y * SPEED * dt })
  }

  render(ctx: CanvasRenderingContext2D, view: Vec2, size: Size): void {
    this.tiles.drawGround(ctx, view, size)
    const { x, y } = this.focus
    const hover = Math.sin(this.time * 3) * 2
    this.tiles.drawSorted(ctx, view, size, [{
      feet: this.body.y + this.body.h,
      draw: (c) => {
        ellipse(c, 'rgba(6,10,24,.45)', x, y + 4, 8, 4)
        ellipse(c, '#f4c66a', x, y - 13 + hover, 7)
        ellipse(c, '#fff4d0', x, y - 14 + hover, 4)
      },
    }])
    this.tiles.drawUpper(ctx, view, size)

    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    this.drawGlow(ctx, x, y - 13, 150)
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
