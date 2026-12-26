import type { Size, Vec2 } from '../types/game'
import type { Palette } from '../biomes/themes'
import { drawBoss } from '../combat/bossSprites'
import { ellipse, makeCanvas } from './canvas'
import { hash } from './random'
import { type GroundTile, type MapObject, type PropKind, TILE, type TileMap } from './TileMap'

const CHUNK = 16

/** Objeto que se ordena por la Y de sus pies. */
export interface Drawable {
  feet: number
  draw: (ctx: CanvasRenderingContext2D) => void
}

/** Dibuja las capas de un mapa. El suelo se prerenderiza por bloques. */
export class TileRenderer {
  private readonly map: TileMap
  private readonly palette: Palette
  private readonly chunks = new Map<number, HTMLCanvasElement>()

  constructor(map: TileMap, palette: Palette) {
    this.map = map
    this.palette = palette
  }

  /** Suelo y decoración, solo en los bloques visibles. */
  drawGround(ctx: CanvasRenderingContext2D, view: Vec2, size: Size): void {
    const span = CHUNK * TILE
    const right = Math.min(Math.ceil(this.map.data.cols / CHUNK), Math.ceil((view.x + size.w) / span))
    const bottom = Math.min(Math.ceil(this.map.data.rows / CHUNK), Math.ceil((view.y + size.h) / span))
    for (let cy = Math.max(0, Math.floor(view.y / span)); cy < bottom; cy++) {
      for (let cx = Math.max(0, Math.floor(view.x / span)); cx < right; cx++) {
        ctx.drawImage(this.chunk(cx, cy), cx * span, cy * span)
      }
    }
  }

  /** Objetos y actores mezclados por profundidad. */
  drawSorted(ctx: CanvasRenderingContext2D, view: Vec2, size: Size, actors: readonly Drawable[]): void {
    const items: Drawable[] = [...actors]
    for (const object of this.visible(view, size)) {
      if (object.kind === 'arch') continue
      if (object.hidden || object.open) continue
      items.push({ feet: (object.y + 1) * TILE, draw: (c) => drawProp(c, object, this.palette) })
    }
    items.sort((a, b) => a.feet - b.feet)
    for (const item of items) item.draw(ctx)
  }

  /** Lo que siempre queda por encima del personaje. */
  drawUpper(ctx: CanvasRenderingContext2D, view: Vec2, size: Size): void {
    for (const object of this.visible(view, size)) if (object.kind === 'arch') drawArch(ctx, object)
  }

  private visible(view: Vec2, size: Size): MapObject[] {
    // El margen inferior incluye copas altas cuyo pie está fuera de pantalla.
    return this.map.data.objects.filter(({ x, y }) =>
      (x + 3) * TILE > view.x && (x - 2) * TILE < view.x + size.w &&
      (y + 2) * TILE > view.y && (y - 2) * TILE < view.y + size.h)
  }

  private chunk(cx: number, cy: number): HTMLCanvasElement {
    const key = cy * 1000 + cx
    const cached = this.chunks.get(key)
    if (cached) return cached
    const [canvas, ctx] = makeCanvas(CHUNK * TILE, CHUNK * TILE)
    ctx.translate(-cx * CHUNK * TILE, -cy * CHUNK * TILE)
    for (let row = cy * CHUNK; row < Math.min((cy + 1) * CHUNK, this.map.data.rows); row++) {
      for (let col = cx * CHUNK; col < Math.min((cx + 1) * CHUNK, this.map.data.cols); col++) this.paintTile(ctx, col, row)
    }
    this.chunks.set(key, canvas)
    return canvas
  }

  private groundAt(col: number, row: number): GroundTile {
    const { cols, rows, ground } = this.map.data
    if (col < 0 || row < 0 || col >= cols || row >= rows) return 'grass'
    return ground[this.map.index(col, row)] ?? 'grass'
  }

  private paintTile(ctx: CanvasRenderingContext2D, col: number, row: number): void {
    const x = col * TILE
    const y = row * TILE
    const tile = this.groundAt(col, row)
    const { palette } = this
    ctx.fillStyle = palette[tile]
    ctx.fillRect(x, y, TILE, TILE)
    const dot = (i: number) => [
      x + Math.floor(hash(col * 9 + i, row) * (TILE - 4)), y + Math.floor(hash(col, row * 9 + i) * (TILE - 4)),
    ] as const

    if (tile === 'grass') {
      ctx.fillStyle = palette.blade
      for (let i = 0; i < 5; i++) ctx.fillRect(...dot(i), 1, 3)
    } else if (tile === 'path') {
      for (let i = 0; i < 5; i++) {
        const [px, py] = dot(i)
        ctx.fillStyle = palette.pathDots[i % 2 ? 1 : 0]
        ctx.fillRect(px, py, 4, 2)
      }
    } else if (tile === 'plaza') {
      ctx.fillStyle = palette.plazaTiles[hash(col, row) > 0.5 ? 1 : 0]
      ctx.fillRect(x + 1, y + 1, 15, 14)
      ctx.fillRect(x + 17, y + 17, 14, 14)
      ctx.fillStyle = palette.seam
      ctx.fillRect(x, y + 15, TILE, 1)
      ctx.fillRect(x + 16, y, 1, TILE)
    } else if (tile === 'mud') {
      for (let i = 0; i < 3; i++) {
        const [px, py] = dot(i)
        ellipse(ctx, palette.water, px + 3, py + 3, 7, 3)
        ctx.fillStyle = palette.ripple
        ctx.fillRect(px, py + 1, 5, 1)
      }
    } else if (tile === 'void') {
      if (hash(col, row) > 0.45) {
        ctx.fillStyle = hash(row, col) > 0.6 ? '#f4e3b8' : '#8d98cf'
        ctx.fillRect(...dot(1), 1, 1)
        if (hash(col, row) > 0.93) ctx.fillRect(...dot(2), 2, 2)
      }
      // Tierra que cuelga bajo cada isla flotante.
      const above = this.groundAt(col, row - 1)
      if (row > 0 && above !== 'void') {
        for (let i = 0; i < TILE; i += 4) {
          const depth = 8 + Math.floor(hash(x + i, y) * 14)
          ctx.fillStyle = palette.seam
          ctx.fillRect(x + i, y, 4, depth)
          ctx.fillStyle = palette.edge
          ctx.fillRect(x + i, y, 4, 5)
        }
      }
    } else {
      ctx.fillStyle = palette.ripple
      for (let i = 0; i < 2; i++) ctx.fillRect(...dot(i), 9, 1)
    }

    // Orilla irregular donde el césped se encuentra con otro suelo.
    if (tile !== 'grass' && tile !== 'void') {
      ctx.fillStyle = tile === 'water' ? palette.shore : palette.edge
      for (let i = 0; i < TILE; i += 4) {
        const depth = 2 + Math.floor(hash(x + i, y) * 4)
        if (this.groundAt(col, row - 1) === 'grass') ctx.fillRect(x + i, y, 4, depth)
        if (this.groundAt(col, row + 1) === 'grass') ctx.fillRect(x + i, y + TILE - depth, 4, depth)
        if (this.groundAt(col - 1, row) === 'grass') ctx.fillRect(x, y + i, depth, 4)
        if (this.groundAt(col + 1, row) === 'grass') ctx.fillRect(x + TILE - depth, y + i, depth, 4)
      }
    }

    const decoration = this.map.data.decoration[this.map.index(col, row)]
    if (decoration === 'flowers') {
      for (let i = 0; i < 4; i++) {
        const [px, py] = dot(i + 20)
        ctx.fillStyle = palette.leaf[2]
        ctx.fillRect(px, py + 2, 1, 4)
        ctx.fillStyle = palette.flowers[hash(col + i, row) > 0.5 ? 1 : 0]
        ctx.fillRect(px - 1, py, 3, 2)
      }
    } else if (decoration === 'tuft') {
      const [px, py] = dot(30)
      ctx.fillStyle = palette.leaf[2]
      ctx.fillRect(px, py, 1, 5)
      ctx.fillRect(px + 2, py - 2, 1, 7)
      ctx.fillRect(px + 4, py + 1, 1, 4)
    } else if (decoration === 'crack') {
      const [px, py] = dot(40)
      ctx.fillStyle = palette.seam
      ctx.fillRect(px, py, 5, 1)
      ctx.fillRect(px + 4, py + 1, 1, 4)
    }
  }
}

const FLAT: ReadonlySet<PropKind> = new Set(['boss', 'wall', 'gate', 'classroom', 'footprints', 'fence', 'fence-side', 'ice'])

function drawProp(ctx: CanvasRenderingContext2D, object: MapObject, palette: Palette): void {
  const x = object.x * TILE
  const y = object.y * TILE
  const cx = x + TILE / 2
  const feet = y + TILE
  if (!FLAT.has(object.kind)) ellipse(ctx, 'rgba(6,10,24,.42)', cx, feet - 4, object.kind === 'tree' ? 18 : 12, 5)

  switch (object.kind) {
    case 'tree': {
      const n = hash(object.x, object.y)
      const top = feet - 36 - Math.floor(n * 8)
      ctx.fillStyle = '#3b3043'
      ctx.fillRect(cx - 4, feet - 26, 8, 22)
      ctx.fillStyle = '#51405a'
      ctx.fillRect(cx - 4, feet - 26, 3, 20)
      ellipse(ctx, palette.leaf[0], cx, top + 6, 21, 18)
      ellipse(ctx, palette.leaf[1], cx - 6, top, 15, 13)
      ellipse(ctx, palette.leaf[2], cx + 5, top - 6, 11, 9)
      ctx.fillStyle = palette.blade
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(Math.round(cx - 12 + hash(object.x + i, object.y) * 24), Math.round(top - 10 + hash(object.x, object.y + i) * 20), 3, 1)
      }
      break
    }
    case 'lamp':
      ctx.fillStyle = '#1a1f35'
      ctx.fillRect(cx - 5, feet - 8, 10, 4)
      ctx.fillRect(cx - 2, feet - 44, 4, 38)
      ctx.fillRect(cx - 7, feet - 58, 14, 3)
      ctx.fillStyle = '#ffd98f'
      ctx.fillRect(cx - 5, feet - 55, 10, 11)
      ctx.fillStyle = '#fff5d6'
      ctx.fillRect(cx - 2, feet - 52, 4, 6)
      break
    case 'lumbre':
      ctx.fillStyle = '#4b3a55'
      ctx.fillRect(cx - 7, feet - 8, 14, 5)
      ctx.fillStyle = '#1a1f35'
      ctx.fillRect(cx - 8, feet - 30, 16, 22)
      ctx.fillRect(cx - 5, feet - 34, 10, 4)
      ellipse(ctx, '#ee9a55', cx, feet - 17, 6, 8)
      ellipse(ctx, '#ffe0a0', cx, feet - 15, 4, 5)
      ctx.fillStyle = '#5a2c2a'
      ctx.fillRect(cx - 3, feet - 17, 1, 2)
      ctx.fillRect(cx + 2, feet - 17, 1, 2)
      break
    case 'chest':
      ctx.fillStyle = '#6b4a35'
      ctx.fillRect(x + 4, feet - 20, 24, 17)
      ctx.fillStyle = '#93675b'
      ctx.fillRect(x + 4, feet - 26, 24, 9)
      ctx.fillStyle = '#f4c66a'
      ctx.fillRect(x + 4, feet - 17, 24, 2)
      ctx.fillRect(cx - 3, feet - 19, 6, 7)
      break
    case 'machine':
      ctx.fillStyle = '#27304f'
      ctx.fillRect(x + 4, feet - 42, 24, 39)
      ctx.fillStyle = '#58617f'
      ctx.fillRect(x + 4, feet - 45, 24, 5)
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i === 2 ? '#ffd98f' : '#10152b'
        ctx.fillRect(x + 7 + i * 4, feet - 34, 3, 5)
      }
      ctx.fillStyle = '#93675b'
      ctx.fillRect(x + 9, feet - 22, 14, 3)
      ctx.fillRect(x + 9, feet - 16, 14, 3)
      break
    case 'note':
      ctx.fillStyle = '#e8d2ac'
      ctx.fillRect(cx - 7, feet - 22, 14, 17)
      ctx.fillStyle = '#8a6a55'
      for (let i = 0; i < 4; i++) ctx.fillRect(cx - 5, feet - 19 + i * 3, i % 2 ? 6 : 10, 1)
      break
    case 'portal': {
      ctx.fillStyle = '#58617f'
      ctx.fillRect(x - 6, feet - 46, 8, 43)
      ctx.fillRect(x + 30, feet - 46, 8, 43)
      ctx.fillRect(x - 6, feet - 54, 44, 9)
      const glow = ctx.createLinearGradient(0, feet - 45, 0, feet)
      glow.addColorStop(0, '#fff4d0')
      glow.addColorStop(1, '#e58b6a')
      ctx.fillStyle = glow
      ctx.fillRect(x + 2, feet - 45, 28, 42)
      ctx.fillStyle = '#f4c66a'
      ctx.fillRect(cx - 3, feet - 52, 6, 5)
      break
    }
    case 'classroom': {
      ctx.fillStyle = '#4a4560'
      ctx.fillRect(x, feet - 66, TILE, 66)
      ctx.fillStyle = '#2b2a40'
      ctx.fillRect(x, feet - 72, TILE, 9)
      ctx.fillStyle = '#5e5876'
      ctx.fillRect(x, feet - 8, TILE, 5)
      const lit = hash(object.x, 77) > 0.3
      ctx.fillStyle = lit ? '#ffd27d' : '#232642'
      ctx.fillRect(x + 6, feet - 54, 20, 28)
      ctx.fillStyle = lit ? '#fff0c2' : '#2d3154'
      ctx.fillRect(x + 6, feet - 54, 20, 8)
      ctx.fillStyle = '#35314a'
      ctx.fillRect(x + 15, feet - 54, 2, 28)
      ctx.fillRect(x + 6, feet - 41, 20, 2)
      break
    }
    case 'footprints':
      ctx.fillStyle = '#c4b6e8'
      for (let i = 0; i < 4; i++) {
        const side = i % 2 ? 5 : -5
        ctx.fillRect(cx + side - 2, feet - 4 - i * 8, 4, 4)
        ctx.fillRect(cx + side - 1, feet + 1 - i * 8, 2, 2)
      }
      break
    case 'board':
      ctx.fillStyle = '#594250'
      ctx.fillRect(x - 6, feet - 14, 4, 12)
      ctx.fillRect(x + 34, feet - 14, 4, 12)
      ctx.fillStyle = '#93675b'
      ctx.fillRect(x - 10, feet - 48, 52, 36)
      ctx.fillStyle = '#2a4a46'
      ctx.fillRect(x - 7, feet - 45, 46, 30)
      ctx.strokeStyle = '#e59a8b'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x, feet - 38)
      ctx.lineTo(x + 30, feet - 24)
      ctx.lineTo(x + 6, feet - 21)
      ctx.lineTo(x + 32, feet - 39)
      ctx.stroke()
      ctx.fillStyle = '#e8d2ac'
      for (const [px, py] of [[-4, 42], [26, 42], [0, 25], [27, 28]] as const) ctx.fillRect(x + px, feet - py, 8, 7)
      break
    case 'ice':
      ctx.fillStyle = '#7fbfe0'
      ctx.fillRect(x, feet - 44, TILE, 44)
      ctx.fillStyle = '#c9ecfa'
      ctx.fillRect(x, feet - 48, TILE, 14)
      ctx.fillRect(x + 4, feet - 30, 3, 16)
      ctx.fillStyle = '#eefaff'
      ctx.fillRect(x + 3, feet - 46, 14, 3)
      ctx.fillRect(x + 20, feet - 28, 2, 9)
      ctx.fillStyle = '#5a9cc6'
      ctx.fillRect(x + 12, feet - 22, 2, 14)
      ctx.fillRect(x + 14, feet - 14, 6, 2)
      break
    case 'screen':
      ctx.fillStyle = '#2b1a33'
      ctx.fillRect(x - 26, feet - 70, 84, 60)
      ctx.fillRect(x - 18, feet - 12, 5, 10)
      ctx.fillRect(x + 45, feet - 12, 5, 10)
      ctx.fillStyle = '#e9e2f4'
      ctx.fillRect(x - 22, feet - 66, 76, 52)
      ctx.fillStyle = '#b8abd0'
      for (let i = 0; i < 26; i++) ctx.fillRect(x - 21 + hash(i, object.x) * 70, feet - 65 + Math.floor(hash(object.x, i) * 49), 5, 2)
      ellipse(ctx, '#f4c66a', x + 34, feet - 48, 9)
      ellipse(ctx, '#e9e2f4', x + 38, feet - 51, 8)
      break
    case 'projector':
      ctx.fillStyle = '#4c4560'
      ctx.fillRect(x + 6, feet - 14, 4, 12)
      ctx.fillRect(x + 22, feet - 14, 4, 12)
      ctx.fillStyle = '#857a9c'
      ctx.fillRect(x + 3, feet - 30, 26, 17)
      ellipse(ctx, '#5c5474', x + 9, feet - 35, 8)
      ellipse(ctx, '#5c5474', x + 23, feet - 35, 8)
      ellipse(ctx, '#c9bfdc', x + 9, feet - 35, 3)
      ellipse(ctx, '#c9bfdc', x + 23, feet - 35, 3)
      ellipse(ctx, '#fff0c2', cx, feet - 22, 4)
      break
    case 'seat':
      ctx.fillStyle = '#7a2a3d'
      ctx.fillRect(x + 4, feet - 30, 24, 22)
      ctx.fillStyle = '#a53d4f'
      ctx.fillRect(x + 6, feet - 28, 20, 14)
      ctx.fillStyle = '#d9a35f'
      ctx.fillRect(x + 1, feet - 16, 5, 14)
      ctx.fillRect(x + 26, feet - 16, 5, 14)
      break
    case 'organ':
      ctx.fillStyle = '#4b2c33'
      ctx.fillRect(x - 24, feet - 26, 80, 24)
      ctx.fillStyle = '#d9a35f'
      for (let i = 0; i < 9; i++) {
        const height = 34 + (4 - Math.abs(i - 4)) * 8
        ctx.fillRect(x - 22 + i * 9, feet - 24 - height, 6, height)
      }
      ctx.fillStyle = '#f3f0ff'
      ctx.fillRect(x - 18, feet - 20, 68, 7)
      ctx.fillStyle = '#2b1a33'
      for (let i = 0; i < 11; i++) ctx.fillRect(x - 14 + i * 6, feet - 20, 2, 4)
      break
    case 'pedestal':
      ctx.fillStyle = '#6f7ba8'
      ctx.fillRect(x + 5, feet - 8, 22, 6)
      ctx.fillStyle = '#8c98c4'
      ctx.fillRect(x + 9, feet - 26, 14, 19)
      ctx.fillStyle = '#aab5dc'
      ctx.fillRect(x + 6, feet - 30, 20, 5)
      if (object.lit) {
        ellipse(ctx, 'rgba(255,214,130,.35)', cx, feet - 38, 9, 11)
        ellipse(ctx, '#f4c66a', cx, feet - 37, 5, 7)
        ellipse(ctx, '#fff4d0', cx, feet - 35, 3, 4)
      } else ellipse(ctx, '#3c4568', cx, feet - 33, 4, 3)
      break
    case 'heart': {
      ctx.fillStyle = '#6b5566'
      ctx.fillRect(cx - 9, feet - 52, 18, 50)
      ctx.fillRect(cx - 18, feet - 8, 36, 6)
      ctx.fillStyle = '#8a6f80'
      ctx.fillRect(cx - 5, feet - 50, 4, 44)
      const crown: [string, string, string] = object.lit ? ['#b98a4e', '#f4c66a', '#fff0bf'] : ['#2f6d65', '#4f9480', '#8fd0b0']
      for (const [i, color] of crown.entries()) {
        const r = 1 - i * 0.24
        ellipse(ctx, color, cx - 22 * r, feet - 66 - i * 5, 26 * r, 22 * r)
        ellipse(ctx, color, cx + 22 * r, feet - 68 - i * 5, 26 * r, 22 * r)
        ellipse(ctx, color, cx, feet - 88 - i * 4, 30 * r, 24 * r)
      }
      ctx.fillStyle = '#fff4d0'
      for (let i = 0; i < 21; i++) ctx.fillRect(cx - 42 + hash(i, 5) * 84, feet - 106 + hash(i, 6) * 54, 2, 2)
      break
    }
    case 'boss':
      if (object.action?.type !== 'combat') break
      ctx.save()
      ctx.translate(cx, feet - 3)
      ctx.scale(0.85, 0.85)
      drawBoss(ctx, object.action.id, { time: performance.now() / 1000 })
      ctx.restore()
      break
    case 'fence-side':
      ctx.fillStyle = '#b57f52'
      ctx.fillRect(cx - 4, feet - TILE - 18, 3, TILE)
      ctx.fillRect(cx + 1, feet - TILE - 10, 3, TILE)
      ctx.fillStyle = '#8a5a3c'
      ctx.fillRect(cx - 3, feet - 26, 6, 24)
      break
    case 'fence':
      ctx.fillStyle = '#8a5a3c'
      ctx.fillRect(x + 4, feet - 26, 5, 24)
      ctx.fillRect(x + 23, feet - 26, 5, 24)
      ctx.fillStyle = '#b57f52'
      ctx.fillRect(x, feet - 22, TILE, 5)
      ctx.fillRect(x, feet - 12, TILE, 5)
      break
    case 'stall': {
      ctx.fillStyle = '#93613b'
      ctx.fillRect(x - 10, feet - 22, 52, 19)
      ctx.fillStyle = '#6b4a35'
      ctx.fillRect(x - 9, feet - 48, 3, 30)
      ctx.fillRect(x + 38, feet - 48, 3, 30)
      const fruit = ['#f4a63c', '#e8574f', '#a9c86a', '#f6e27a']
      for (let i = 0; i < 6; i++) ellipse(ctx, fruit[(i + object.x) % 4] ?? '#f4a63c', x - 4 + i * 8, feet - 24, 5)
      const cloth = object.x % 2 ? '#e8574f' : '#3f8f7a'
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = i % 2 ? '#fff4d0' : cloth
        ctx.fillRect(x - 12 + i * 8, feet - 60, 8, 14)
        ctx.fillRect(x - 11 + i * 8, feet - 46, 6, 3)
      }
      if (object.action) {
        ellipse(ctx, '#8a5540', cx, feet - 34, 7)
        ctx.fillStyle = '#d8d2dc'
        ctx.fillRect(cx - 7, feet - 42, 14, 5)
        ctx.fillStyle = '#2a1719'
        ctx.fillRect(cx - 3, feet - 35, 2, 2)
        ctx.fillRect(cx + 2, feet - 35, 2, 2)
      }
      break
    }
    case 'crate':
      ctx.fillStyle = '#93613b'
      ctx.fillRect(x + 4, feet - 20, 24, 18)
      ctx.fillStyle = '#b98f5e'
      ctx.fillRect(x + 4, feet - 20, 24, 3)
      ctx.fillRect(x + 4, feet - 11, 24, 3)
      for (let i = 0; i < 3; i++) ellipse(ctx, i % 2 ? '#a9c86a' : '#f4a63c', x + 9 + i * 7, feet - 22, 5)
      break
    case 'bike':
      ellipse(ctx, '#2a2330', x + 3, feet - 8, 9)
      ellipse(ctx, '#2a2330', x + 31, feet - 8, 9)
      ellipse(ctx, '#8d98bd', x + 3, feet - 8, 4)
      ellipse(ctx, '#8d98bd', x + 31, feet - 8, 4)
      ctx.fillStyle = '#c9414a'
      ctx.fillRect(x + 4, feet - 22, 22, 9)
      ctx.fillStyle = '#2a2330'
      ctx.fillRect(x + 1, feet - 25, 14, 4)
      ctx.fillRect(x + 25, feet - 33, 3, 18)
      ctx.fillRect(x + 21, feet - 34, 8, 3)
      break
    case 'gate':
      ctx.fillStyle = '#1a1f35'
      for (let i = 0; i < 4; i++) ctx.fillRect(x + 3 + i * 8, y - 14, 3, TILE + 10)
      ctx.fillRect(x, y - 6, TILE, 3)
      ctx.fillRect(x, y + 16, TILE, 3)
      ctx.fillStyle = '#f4c66a'
      for (let i = 0; i < 4; i++) ctx.fillRect(x + 3 + i * 8, y - 17, 3, 3)
      break
    case 'bench':
      ctx.fillStyle = '#2b2435'
      ctx.fillRect(x + 4, feet - 10, 3, 7)
      ctx.fillRect(x + 25, feet - 10, 3, 7)
      ctx.fillStyle = '#7b5550'
      ctx.fillRect(x + 1, feet - 23, 30, 5)
      ctx.fillStyle = '#93675b'
      ctx.fillRect(x + 1, feet - 14, 30, 6)
      break
    case 'sign':
      ctx.fillStyle = '#594250'
      ctx.fillRect(cx - 2, feet - 18, 4, 15)
      ctx.fillStyle = '#93675b'
      ctx.fillRect(x + 3, feet - 32, 26, 16)
      ctx.fillStyle = '#e8d2ac'
      ctx.fillRect(x + 7, feet - 28, 18, 2)
      ctx.fillRect(x + 7, feet - 23, 12, 2)
      break
    case 'wall':
      ctx.fillStyle = '#2b3149'
      ctx.fillRect(x, y - 10, TILE, TILE + 10)
      ctx.fillStyle = '#58617f'
      ctx.fillRect(x, y - 16, TILE, 8)
      ctx.fillStyle = '#39415d'
      for (let row = 0; row < 4; row++) {
        const offset = row % 2 ? 8 : 0
        ctx.fillRect(x + offset, y - 6 + row * 10, 14, 8)
        if (!offset) ctx.fillRect(x + 16, y - 6 + row * 10, 14, 8)
      }
      break
    case 'arch':
      break
  }
}

/** Dintel del arco: cubre al personaje cuando pasa por debajo. */
function drawArch(ctx: CanvasRenderingContext2D, object: MapObject): void {
  const left = (object.x - 1) * TILE
  const top = object.y * TILE - 42
  ctx.fillStyle = '#39415d'
  ctx.beginPath()
  ctx.moveTo(left - 6, top + 44)
  ctx.lineTo(left - 6, top + 8)
  ctx.quadraticCurveTo(left + 48, top - 18, left + 102, top + 8)
  ctx.lineTo(left + 102, top + 44)
  ctx.lineTo(left + 94, top + 44)
  ctx.quadraticCurveTo(left + 48, top + 8, left + 2, top + 44)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#69739a'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(left - 6, top + 8)
  ctx.quadraticCurveTo(left + 48, top - 18, left + 102, top + 8)
  ctx.stroke()
  for (let i = 0; i < 9; i++) {
    const t = i / 8
    const y = top + 8 - 26 * 2 * t * (1 - t)
    ellipse(ctx, i % 2 ? '#2d6058' : '#1f4a4a', left - 4 + t * 104, y + 2, 6, 5)
    ctx.fillStyle = '#e59a8b'
    if (i % 3 === 0) ctx.fillRect(Math.round(left - 4 + t * 104), Math.round(y), 2, 2)
  }
}
