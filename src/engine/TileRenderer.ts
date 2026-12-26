import type { Palette } from '../biomes/themes'
import { drawBoss } from '../combat/bossSprites'
import type { BiomeId } from '../store/save'
import type { Size, Vec2 } from '../types/game'
import { ellipse, makeCanvas } from './canvas'
import { hash } from './random'
import { type GroundTile, type MapObject, type PropKind, TILE, type TileMap } from './TileMap'

const CHUNK = 16

/** Objeto que se ordena por la Y de sus pies. */
export interface Drawable {
  feet: number
  draw: (ctx: CanvasRenderingContext2D) => void
}

function hexToRgb(hex: string): readonly [number, number, number] {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex
  const n = Number.parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a)
  const [br, bg, bb] = hexToRgb(b)
  const r = Math.round(ar + (br - ar) * t)
  const g = Math.round(ag + (bg - ag) * t)
  const bl = Math.round(ab + (bb - ab) * t)
  return `rgb(${r},${g},${bl})`
}

function isWarmPalette(palette: Palette): boolean {
  const [r, , b] = hexToRgb(palette.grass)
  return r > b + 35
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const cr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + cr, y)
  ctx.lineTo(x + w - cr, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + cr)
  ctx.lineTo(x + w, y + h - cr)
  ctx.quadraticCurveTo(x + w, y + h, x + w - cr, y + h)
  ctx.lineTo(x + cr, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - cr)
  ctx.lineTo(x, y + cr)
  ctx.quadraticCurveTo(x, y, x + cr, y)
  ctx.closePath()
}

function glowPool(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  const g = ctx.createRadialGradient(x, y, 2, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, 'rgba(255,214,130,0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(x, y, r, r * 0.56, 0, 0, Math.PI * 2)
  ctx.fill()
}

function castShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, skew = 0): void {
  ctx.save()
  ctx.translate(x + skew, y)
  const g = ctx.createRadialGradient(0, 0, rx * 0.14, 0, 0, rx)
  g.addColorStop(0, 'rgba(6,10,24,0.38)')
  g.addColorStop(0.65, 'rgba(6,10,24,0.18)')
  g.addColorStop(1, 'rgba(6,10,24,0)')
  ctx.scale(1, ry / rx)
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(0, 0, rx, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** Dibuja las capas de un mapa con autotiling 2.5D y chunks cacheados. */
export class TileRenderer {
  private readonly map: TileMap
  private readonly palette: Palette
  private readonly biome: BiomeId
  private readonly chunks = new Map<number, HTMLCanvasElement>()

  constructor(map: TileMap, palette: Palette) {
    this.map = map
    this.palette = palette
    this.biome = map.data.id
  }

  /** Suelo prerenderizado por bloques más sombras/halos proyectados bajo los actores. */
  drawGround(ctx: CanvasRenderingContext2D, view: Vec2, size: Size): void {
    const span = CHUNK * TILE
    const right = Math.min(Math.ceil(this.map.data.cols / CHUNK), Math.ceil((view.x + size.w) / span))
    const bottom = Math.min(Math.ceil(this.map.data.rows / CHUNK), Math.ceil((view.y + size.h) / span))
    for (let cy = Math.max(0, Math.floor(view.y / span)); cy < bottom; cy++) {
      for (let cx = Math.max(0, Math.floor(view.x / span)); cx < right; cx++) {
        ctx.drawImage(this.chunk(cx, cy), cx * span, cy * span)
      }
    }
    this.drawGroundShadows(ctx, view, size)
  }

  /** Objetos y actores mezclados por profundidad. */
  drawSorted(ctx: CanvasRenderingContext2D, view: Vec2, size: Size, actors: readonly Drawable[]): void {
    const items: Drawable[] = [...actors]
    for (const object of this.visible(view, size)) {
      if (object.kind === 'arch') continue
      if (object.hidden || object.open) continue
      items.push({ feet: (object.y + 1) * TILE, draw: (c) => drawProp(c, object, this.palette, this.biome) })
    }
    items.sort((a, b) => a.feet - b.feet)
    for (const item of items) item.draw(ctx)
  }

  /** Lo que siempre queda por encima del personaje. */
  drawUpper(ctx: CanvasRenderingContext2D, view: Vec2, size: Size): void {
    for (const object of this.visible(view, size)) {
      if (object.kind === 'arch') drawArch(ctx, object, this.palette, this.biome)
    }
  }

  private drawGroundShadows(ctx: CanvasRenderingContext2D, view: Vec2, size: Size): void {
    for (const object of this.visible(view, size)) {
      if (object.hidden || object.open || object.kind === 'arch') continue
      drawGroundCast(ctx, object, this.biome)
    }
  }

  private visible(view: Vec2, size: Size): MapObject[] {
    // Margen extra para copas altas, dinteles y sombras proyectadas en borde de pantalla.
    return this.map.data.objects.filter(({ x, y }) =>
      (x + 4) * TILE > view.x && (x - 3) * TILE < view.x + size.w &&
      (y + 3) * TILE > view.y && (y - 3) * TILE < view.y + size.h)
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
    const { palette, biome } = this
    const warm = isWarmPalette(palette)
    const dot = (i: number) => [
      x + Math.floor(hash(col * 11 + i, row * 3 + 1) * (TILE - 5)),
      y + Math.floor(hash(col * 3 + 2, row * 11 + i) * (TILE - 5)),
    ] as const

    // Variación de tono suave de baja frecuencia para evitar el efecto "ajedrez" repetitivo.
    const macro = (hash(Math.floor(col / 2), Math.floor(row / 2)) + hash(col, row) * 0.5) / 1.5
    const n = this.groundAt(col, row - 1)
    const s = this.groundAt(col, row + 1)
    const w = this.groundAt(col - 1, row)
    const e = this.groundAt(col + 1, row)
    const nw = this.groundAt(col - 1, row - 1)
    const ne = this.groundAt(col + 1, row - 1)
    const sw = this.groundAt(col - 1, row + 1)
    const se = this.groundAt(col + 1, row + 1)

    if (tile === 'grass') {
      const grassDark = mixHex(palette.grass, '#080c1c', 0.08)
      const grassLight = mixHex(palette.grass, palette.blade, 0.16)
      ctx.fillStyle = palette.grass
      ctx.fillRect(x, y, TILE, TILE)

      // Variación suave por bloques orgánicos (sin círculos recortados por tile).
      if (macro < 0.36) {
        ctx.fillStyle = grassDark
        ctx.fillRect(x, y, TILE, TILE)
      } else if (macro > 0.72) {
        ctx.fillStyle = grassLight
        ctx.fillRect(x, y, TILE, TILE)
      }
      ctx.fillStyle = palette.blade
      for (let i = 0; i < 6; i++) {
        const [px, py] = dot(i)
        const h = 2 + (i % 3)
        ctx.fillRect(px, py, 1, h)
        if (i % 2 === 0) ctx.fillRect(px + 2, py + 1, 1, Math.max(2, h - 1))
      }
      // Pequeñas hojas caídas, pétalos o copos según bioma.
      const leafChance = hash(col * 5, row * 7)
      if (leafChance > 0.62) {
        const [lx, ly] = dot(13)
        const speck = biome === 'clima' && !warm
          ? palette.ripple
          : warm && biome === 'clima'
            ? palette.blade
            : palette.leaf[leafChance > 0.85 ? 2 : 1]
        ctx.fillStyle = speck
        ctx.fillRect(lx, ly, 3, 2)
        ctx.fillStyle = mixHex(speck, '#ffffff', 0.22)
        ctx.fillRect(lx, ly, 1, 1)
      }
      if (leafChance < 0.12) {
        const [px, py] = dot(17)
        ctx.fillStyle = palette.seam
        ctx.fillRect(px, py, 3, 2)
      }
    } else if (tile === 'path') {
      ctx.fillStyle = macro < 0.35 ? mixHex(palette.path, palette.pathDots[0], 0.35) : palette.path
      ctx.fillRect(x, y, TILE, TILE)
      // Textura de camino empedrado / tierra apisonada
      for (let i = 0; i < 6; i++) {
        const [px, py] = dot(i)
        ctx.fillStyle = i % 2 === 0 ? palette.pathDots[0] : palette.pathDots[1]
        const pw = 3 + (i % 3)
        ctx.fillRect(px, py, pw, 2)
        if (i % 3 === 0) {
          ctx.fillStyle = mixHex(palette.path, '#ffffff', 0.08)
          ctx.fillRect(px, py, pw - 1, 1)
        }
      }
      // Adoquines discretos espaciados
      if (hash(col + 3, row * 2) > 0.5) {
        const [sx, sy] = dot(12)
        ctx.fillStyle = mixHex(palette.pathDots[1], palette.seam, 0.25)
        ctx.fillRect(sx, sy, 5, 3)
        ctx.fillStyle = palette.pathDots[0]
        ctx.fillRect(sx + 1, sy + 1, 3, 1)
      }
    } else if (tile === 'plaza') {
      ctx.fillStyle = mixHex(palette.seam, palette.plaza, 0.25)
      ctx.fillRect(x, y, TILE, TILE)
      const hi = mixHex(palette.plaza, '#fff8e8', 0.08)
      const lo = mixHex(palette.plaza, '#0c1020', 0.11)
      const stones: readonly (readonly [number, number, number, number, number])[] =
        (col + row) % 2 === 0
          ? [[1, 1, 14, 14, 0], [17, 1, 14, 14, 1], [1, 17, 14, 14, 1], [17, 17, 14, 14, 0]]
          : [[1, 1, 19, 14, 0], [22, 1, 9, 14, 1], [1, 17, 9, 14, 1], [12, 17, 19, 14, 0]]
      for (const [ox, oy, sw, sh, idx] of stones) {
        const tone = palette.plazaTiles[(idx + (hash(col + ox, row + oy) > 0.55 ? 1 : 0)) % 2] ?? palette.plaza
        ctx.fillStyle = tone
        ctx.fillRect(x + ox, y + oy, sw, sh)
        // Bisel suave superior-izquierdo y sombra inferior-derecha para relieve 2.5D
        ctx.fillStyle = hi
        ctx.fillRect(x + ox, y + oy, sw, 1)
        ctx.fillRect(x + ox, y + oy, 1, sh)
        ctx.fillStyle = lo
        ctx.fillRect(x + ox, y + oy + sh - 1, sw, 1)
        ctx.fillRect(x + ox + sw - 1, y + oy, 1, sh)
      }
      // Musgo o pétalo ocasional en las juntas de la plaza
      if (hash(col * 3, row * 5) > 0.84) {
        ctx.fillStyle = biome === 'cine' ? palette.flowers[0] : palette.leaf[1]
        ctx.fillRect(x + 15, y + 15, 2, 2)
      }
    } else if (tile === 'mud') {
      ctx.fillStyle = macro < 0.4 ? mixHex(palette.mud, '#080c18', 0.1) : palette.mud
      ctx.fillRect(x, y, TILE, TILE)
      // Charcos brillantes con reflejo
      for (let i = 0; i < 2; i++) {
        const [px, py] = dot(i + 3)
        ellipse(ctx, palette.water, px + 3, py + 3, 6.5, 3)
        ctx.fillStyle = palette.ripple
        ctx.fillRect(px - 1, py + 1, 5, 1)
        ctx.fillStyle = mixHex(palette.ripple, '#ffffff', 0.3)
        ctx.fillRect(px, py + 1, 2, 1)
      }
    } else if (tile === 'void') {
      ctx.fillStyle = palette.void
      ctx.fillRect(x, y, TILE, TILE)
      // Estrellas limpias de distintos tamaños sobre el vacío profundo
      const starRoll = hash(col * 7, row * 13)
      if (starRoll > 0.4) {
        const [sx, sy] = dot(1)
        const goldStar = hash(row, col) > 0.6
        ctx.fillStyle = goldStar ? '#f4e3b8' : '#96a5df'
        ctx.fillRect(sx, sy, 1, 1)
        if (starRoll > 0.88) {
          ctx.fillStyle = goldStar ? 'rgba(255,244,208,0.42)' : 'rgba(180,200,255,0.36)'
          ctx.fillRect(sx - 1, sy, 3, 1)
          ctx.fillRect(sx, sy - 1, 1, 3)
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(sx, sy, 1, 1)
        }
      }
      // Acantilado rocoso 2.5D colgando bajo el borde sur de cada isla flotante.
      if (row > 0 && n !== 'void') {
        const lipTop = mixHex(palette.edge, palette.blade, 0.32)
        const rockMid = mixHex(palette.seam, '#0c1022', 0.25)
        const rockDeep = mixHex(palette.seam, '#040610', 0.55)
        for (let i = 0; i < TILE; i += 4) {
          const ridge = Math.floor(hash(x + i, y) * 14)
          const depth = 11 + ridge
          ctx.fillStyle = rockDeep
          ctx.fillRect(x + i, y, 4, depth + 2)
          ctx.fillStyle = rockMid
          ctx.fillRect(x + i, y, 4, Math.max(6, depth - 3))
          ctx.fillStyle = i % 8 === 0 ? palette.seam : mixHex(palette.seam, '#ffffff', 0.08)
          ctx.fillRect(x + i, y + 4, 3, 4)
          ctx.fillStyle = palette.edge
          ctx.fillRect(x + i, y, 4, 5)
          ctx.fillStyle = lipTop
          ctx.fillRect(x + i, y, 4, 2)
        }
      }
    } else {
      // Agua profunda con reflejos ondulados y detalles del bioma.
      const waterDeep = mixHex(palette.water, '#060c20', 0.16)
      const waterLight = mixHex(palette.water, palette.ripple, 0.32)
      ctx.fillStyle = palette.water
      ctx.fillRect(x, y, TILE, TILE)
      const inner = n === 'water' && s === 'water' && w === 'water' && e === 'water'
      if (inner) {
        ctx.fillStyle = waterDeep
        ctx.fillRect(x, y, TILE, TILE)
      }
      // Ondas suaves espaciadas (sin patrón de guiones repetido)
      const [rx, ry] = dot(2)
      const waveRoll = hash(col * 5, row * 11)
      if (waveRoll > 0.28) {
        ctx.fillStyle = waterLight
        ctx.fillRect(rx, ry, 10 + Math.floor(waveRoll * 6), 1)
        ctx.fillRect(rx + 3, ry + 1, 6, 1)
      }
      if (waveRoll > 0.65) {
        const [rx2, ry2] = dot(5)
        ctx.fillStyle = palette.ripple
        ctx.fillRect(rx2, ry2, 6, 1)
        ctx.fillStyle = mixHex(palette.ripple, '#ffffff', 0.45)
        ctx.fillRect(rx2 + 1, ry2, 2, 1)
      }
      // Detalle acuático propio del bioma
      const propRoll = hash(col * 13, row * 7)
      if ((biome === 'campus' || biome === 'fruteria') && propRoll > 0.87) {
        const [lx, ly] = dot(9)
        ellipse(ctx, palette.leaf[1], lx + 3, ly + 3, 4.5, 3)
        ctx.fillStyle = palette.leaf[2]
        ctx.fillRect(lx + 1, ly + 1, 2, 1)
        if (propRoll > 0.94) {
          ctx.fillStyle = palette.flowers[1]
          ctx.fillRect(lx + 3, ly + 1, 2, 2)
        }
      } else if (biome === 'clima' && !warm && propRoll > 0.82) {
        ctx.fillStyle = palette.shore
        ctx.fillRect(rx, ry + 5, 7, 2)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(rx + 1, ry + 5, 4, 1)
      } else if ((biome === 'santuario' || biome === 'cine') && propRoll > 0.86) {
        // Reflejo estelar sobre el agua
        ctx.fillStyle = biome === 'cine' ? 'rgba(244,198,106,0.55)' : 'rgba(220,245,255,0.6)'
        ctx.fillRect(rx, ry + 3, 2, 1)
        ctx.fillRect(rx + 3, ry + 4, 1, 1)
      }
    }

    // Autotiling de bordes cardinales y esquinas interiores (4 lados + 4 diagonales).
    this.paintAutotileEdges(ctx, x, y, tile, { n, s, w, e, nw, ne, sw, se }, col, row)

    // Decoración explícita del mapa (flores, matas, grietas).
    const decoration = this.map.data.decoration[this.map.index(col, row)]
    if (decoration === 'flowers') {
      const count = 4
      for (let i = 0; i < count; i++) {
        const [px, py] = dot(i + 20)
        ellipse(ctx, 'rgba(6,10,24,0.22)', px, py + 4, 3, 1.4)
        ctx.fillStyle = palette.leaf[1]
        ctx.fillRect(px - 2, py + 2, 5, 2)
        ctx.fillStyle = palette.leaf[2]
        ctx.fillRect(px, py + 1, 1, 4)
        const c = palette.flowers[hash(col + i, row) > 0.5 ? 1 : 0] ?? palette.flowers[0]
        ctx.fillStyle = c
        ctx.fillRect(px - 2, py - 1, 4, 3)
        ctx.fillStyle = '#ffe99d'
        ctx.fillRect(px, py, 1, 1)
      }
    } else if (decoration === 'tuft') {
      const [px, py] = dot(30)
      ellipse(ctx, 'rgba(6,10,24,0.2)', px + 2, py + 6, 4, 1.5)
      ctx.fillStyle = palette.leaf[1]
      ctx.fillRect(px, py + 1, 1, 5)
      ctx.fillRect(px + 2, py - 2, 1, 8)
      ctx.fillRect(px + 4, py + 2, 1, 4)
      ctx.fillStyle = palette.blade
      ctx.fillRect(px - 1, py + 2, 1, 3)
      ctx.fillRect(px + 2, py - 2, 1, 3)
      ctx.fillRect(px + 5, py + 3, 1, 2)
    } else if (decoration === 'crack') {
      const [px, py] = dot(40)
      ctx.fillStyle = mixHex(palette.seam, '#060814', 0.35)
      ctx.fillRect(px, py, 5, 1)
      ctx.fillRect(px + 4, py + 1, 1, 4)
      ctx.fillRect(px + 5, py + 4, 3, 1)
      ctx.fillRect(px + 2, py + 1, 1, 3)
      ctx.fillStyle = mixHex(palette.path, '#ffffff', 0.14)
      ctx.fillRect(px, py - 1, 4, 1)
    }
  }

  private paintAutotileEdges(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    tile: GroundTile,
    nb: Record<'n' | 's' | 'w' | 'e' | 'nw' | 'ne' | 'sw' | 'se', GroundTile>,
    col: number,
    row: number,
  ): void {
    const { palette } = this

    if (tile === 'water') {
      const land = (g: GroundTile) => g !== 'water' && g !== 'void'
      const foam = mixHex(palette.shore, '#ffffff', 0.45)
      const lipShadow = 'rgba(6,10,24,0.34)'
      // Borde y sombra interior 2.5D donde la tierra cae hacia el agua.
      if (land(nb.n)) {
        ctx.fillStyle = palette.shore
        ctx.fillRect(x, y, TILE, 5)
        ctx.fillStyle = foam
        for (let i = 0; i < TILE; i += 6) ctx.fillRect(x + i, y + 5, 4, 1)
        ctx.fillStyle = lipShadow
        ctx.fillRect(x, y + 6, TILE, 4)
      }
      if (land(nb.s)) {
        ctx.fillStyle = palette.shore
        ctx.fillRect(x, y + TILE - 4, TILE, 4)
        ctx.fillStyle = foam
        for (let i = 2; i < TILE; i += 6) ctx.fillRect(x + i, y + TILE - 5, 3, 1)
      }
      if (land(nb.w)) {
        ctx.fillStyle = palette.shore
        ctx.fillRect(x, y, 4, TILE)
        ctx.fillStyle = lipShadow
        ctx.fillRect(x + 4, y, 3, TILE)
      }
      if (land(nb.e)) {
        ctx.fillStyle = palette.shore
        ctx.fillRect(x + TILE - 4, y, 4, TILE)
        ctx.fillStyle = foam
        for (let i = 1; i < TILE; i += 7) ctx.fillRect(x + TILE - 5, y + i, 1, 3)
      }
      // Esquinas interiores suaves en el agua
      if (land(nb.nw) && !land(nb.n) && !land(nb.w)) ellipse(ctx, palette.shore, x, y, 6, 6)
      if (land(nb.ne) && !land(nb.n) && !land(nb.e)) ellipse(ctx, palette.shore, x + TILE, y, 6, 6)
      if (land(nb.sw) && !land(nb.s) && !land(nb.w)) ellipse(ctx, palette.shore, x, y + TILE, 6, 6)
      if (land(nb.se) && !land(nb.s) && !land(nb.e)) ellipse(ctx, palette.shore, x + TILE, y + TILE, 6, 6)
      return
    }

    if (tile === 'path' || tile === 'mud') {
      const grassOver = mixHex(palette.edge, palette.grass, 0.35)
      const lipShade = 'rgba(6,10,24,0.2)'
      for (let i = 0; i < TILE; i += 4) {
        const d = 2 + Math.floor(hash(col * 13 + i, row * 7) * 4)
        if (nb.n === 'grass') {
          ctx.fillStyle = grassOver
          ctx.fillRect(x + i, y, 4, d)
          ctx.fillStyle = lipShade
          ctx.fillRect(x + i, y + d, 4, 2)
        }
        if (nb.s === 'grass') {
          ctx.fillStyle = grassOver
          ctx.fillRect(x + i, y + TILE - d, 4, d)
        }
        if (nb.w === 'grass') {
          ctx.fillStyle = grassOver
          ctx.fillRect(x, y + i, d, 4)
          ctx.fillStyle = lipShade
          ctx.fillRect(x + d, y + i, 1, 4)
        }
        if (nb.e === 'grass') {
          ctx.fillStyle = grassOver
          ctx.fillRect(x + TILE - d, y + i, d, 4)
        }
      }
      // Redondeo en esquinas interiores
      if (nb.nw === 'grass' && nb.n !== 'grass' && nb.w !== 'grass') ctx.fillRect(x, y, 4, 4)
      if (nb.ne === 'grass' && nb.n !== 'grass' && nb.e !== 'grass') ctx.fillRect(x + TILE - 4, y, 4, 4)
      if (nb.sw === 'grass' && nb.s !== 'grass' && nb.w !== 'grass') ctx.fillRect(x, y + TILE - 4, 4, 4)
      if (nb.se === 'grass' && nb.s !== 'grass' && nb.e !== 'grass') ctx.fillRect(x + TILE - 4, y + TILE - 4, 4, 4)
      return
    }

    if (tile === 'plaza') {
      // Bordillo elevado 2.5D donde la plaza limita con hierba o camino.
      const curbHi = mixHex(palette.plaza, '#fff8e8', 0.22)
      const curbLo = mixHex(palette.seam, '#060914', 0.35)
      const outer = (g: GroundTile) => g === 'grass' || g === 'path' || g === 'mud'
      if (outer(nb.n)) {
        ctx.fillStyle = curbHi
        ctx.fillRect(x, y, TILE, 2)
        ctx.fillStyle = palette.seam
        ctx.fillRect(x, y + 2, TILE, 1)
      }
      if (outer(nb.s)) {
        ctx.fillStyle = curbLo
        ctx.fillRect(x, y + TILE - 3, TILE, 3)
      }
      if (outer(nb.w)) {
        ctx.fillStyle = curbHi
        ctx.fillRect(x, y, 2, TILE)
      }
      if (outer(nb.e)) {
        ctx.fillStyle = curbLo
        ctx.fillRect(x + TILE - 2, y, 2, TILE)
      }
      return
    }

    if (tile === 'grass' && (nb.n === 'void' || nb.s === 'void' || nb.w === 'void' || nb.e === 'void')) {
      // Borde nítido de isla flotante sobre el vacío.
      const rim = mixHex(palette.blade, '#fff4dc', 0.16)
      if (nb.n === 'void') {
        ctx.fillStyle = rim
        ctx.fillRect(x, y, TILE, 2)
      }
      if (nb.w === 'void') {
        ctx.fillStyle = rim
        ctx.fillRect(x, y, 2, TILE)
      }
      if (nb.e === 'void') {
        ctx.fillStyle = palette.edge
        ctx.fillRect(x + TILE - 2, y, 2, TILE)
      }
      if (nb.s === 'void') {
        ctx.fillStyle = palette.edge
        ctx.fillRect(x, y + TILE - 2, TILE, 2)
      }
    }
  }
}

const FLAT: ReadonlySet<PropKind> = new Set(['boss', 'wall', 'gate', 'classroom', 'footprints', 'fence', 'fence-side', 'ice'])

/** Sombras proyectadas y halos suaves en la capa del suelo (bajo Vanesa). */
function drawGroundCast(ctx: CanvasRenderingContext2D, object: MapObject, biome: BiomeId): void {
  const x = object.x * TILE
  const y = object.y * TILE
  const cx = x + TILE / 2
  const feet = y + TILE

  if (object.kind === 'tree') {
    castShadow(ctx, cx, feet - 3, 22, 9, 6)
    return
  }
  if (object.kind === 'heart') {
    castShadow(ctx, cx, feet - 2, 46, 15, 10)
    if (object.lit) glowPool(ctx, cx, feet - 2, 64, 'rgba(244,198,106,0.22)')
    else glowPool(ctx, cx, feet - 2, 48, 'rgba(110,210,190,0.14)')
    return
  }
  if (object.kind === 'lamp') {
    castShadow(ctx, cx, feet - 3, 12, 4.5, 4)
    const tint = biome === 'clima'
      ? 'rgba(190,230,255,0.22)'
      : biome === 'cine'
        ? 'rgba(255,196,120,0.26)'
        : biome === 'santuario'
          ? 'rgba(160,230,245,0.22)'
          : 'rgba(255,214,130,0.24)'
    glowPool(ctx, cx, feet - 2, 34, tint)
    return
  }
  if (object.kind === 'lumbre') {
    castShadow(ctx, cx, feet - 3, 13, 5, 3)
    glowPool(ctx, cx, feet - 2, 32, 'rgba(255,180,96,0.25)')
    return
  }
  if (object.kind === 'pedestal') {
    castShadow(ctx, cx, feet - 3, 15, 5.5, 4)
    if (object.lit) glowPool(ctx, cx, feet - 2, 26, 'rgba(244,198,106,0.26)')
    return
  }
  if (object.kind === 'portal') {
    castShadow(ctx, cx, feet - 2, 28, 7, 4)
    glowPool(ctx, cx, feet - 2, 38, 'rgba(240,180,120,0.2)')
    return
  }
  if (object.kind === 'stall') {
    castShadow(ctx, cx, feet - 2, 30, 8, 5)
    return
  }
  if (object.kind === 'screen') {
    castShadow(ctx, cx, feet - 2, 44, 9, 4)
    glowPool(ctx, cx, feet + 8, 52, 'rgba(220,205,255,0.16)')
    return
  }
  if (object.kind === 'organ') {
    castShadow(ctx, cx, feet - 2, 44, 8, 4)
    return
  }
  if (object.kind === 'projector') {
    castShadow(ctx, cx, feet - 2, 16, 5, 3)
    return
  }
  if (!FLAT.has(object.kind)) {
    castShadow(ctx, cx, feet - 3, 13, 4.8, 3)
  }
}

function drawTree(
  ctx: CanvasRenderingContext2D,
  object: MapObject,
  palette: Palette,
  biome: BiomeId,
  cx: number,
  feet: number,
): void {
  const n = hash(object.x, object.y)
  const warm = isWarmPalette(palette)
  const barkDark = mixHex('#2e2230', palette.seam, 0.22)
  const barkMid = mixHex('#544048', palette.edge, 0.15)
  const barkHi = mixHex(barkMid, '#fff0d8', 0.16)

  if (biome === 'clima' && !warm) {
    // Pino alpino nevado por niveles con profundidad 2.5D.
    const lift = Math.floor(n * 8)
    ctx.fillStyle = barkDark
    ctx.fillRect(cx - 4, feet - 16, 8, 13)
    ctx.fillStyle = barkMid
    ctx.fillRect(cx - 4, feet - 16, 3, 12)
    for (let tier = 0; tier < 3; tier++) {
      const tw = 22 - tier * 5
      const ty = feet - 14 - tier * 12 - Math.floor(lift * tier * 0.35)
      const th = 20 - tier * 2 + (tier === 2 ? Math.floor(lift * 0.4) : 0)
      ctx.fillStyle = palette.leaf[0]
      ctx.beginPath()
      ctx.moveTo(cx, ty - th)
      ctx.lineTo(cx - tw, ty)
      ctx.lineTo(cx + tw, ty)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = palette.leaf[1]
      ctx.beginPath()
      ctx.moveTo(cx, ty - th)
      ctx.lineTo(cx - tw + 4, ty - 2)
      ctx.lineTo(cx + 3, ty - 2)
      ctx.closePath()
      ctx.fill()
      // Nieve depositada en las ramas
      ctx.fillStyle = palette.shore
      ctx.beginPath()
      ctx.moveTo(cx, ty - th)
      ctx.lineTo(cx - tw * 0.6, ty - th * 0.42)
      ctx.quadraticCurveTo(cx, ty - th * 0.25, cx + tw * 0.55, ty - th * 0.45)
      ctx.closePath()
      ctx.fill()
    }
    return
  }

  if (biome === 'cine') {
    // Ciprés / seto ornamental Art-Deco con guirnalda cálida sutil.
    const top = feet - 44 - Math.floor(n * 8)
    ctx.fillStyle = '#3b2434'
    ctx.fillRect(cx - 4, feet - 16, 8, 13)
    ctx.fillStyle = palette.leaf[0]
    ellipse(ctx, palette.leaf[0], cx, top + 18, 13, 22)
    ellipse(ctx, palette.leaf[1], cx - 3, top + 14, 9, 17)
    ellipse(ctx, palette.leaf[2], cx - 2, top + 6, 5, 8)
    ctx.fillStyle = '#f4c66a'
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(Math.round(cx - 7 + hash(object.x + i, object.y) * 14), Math.round(top + 6 + i * 7), 2, 2)
    }
    return
  }

  const top = feet - 38 - Math.floor(n * 8)
  // Tronco nudoso con raíces en perspectiva
  ctx.fillStyle = barkDark
  ctx.fillRect(cx - 5, feet - 28, 10, 24)
  ctx.fillRect(cx - 8, feet - 7, 16, 4)
  ctx.fillStyle = barkMid
  ctx.fillRect(cx - 5, feet - 28, 5, 22)
  ctx.fillStyle = barkHi
  ctx.fillRect(cx - 4, feet - 26, 2, 18)

  if (biome === 'santuario') {
    // Sauce místico con lianas colgantes y puntas luminosas.
    ellipse(ctx, palette.leaf[0], cx, top + 8, 23, 18)
    ellipse(ctx, palette.leaf[1], cx - 5, top + 2, 16, 13)
    ellipse(ctx, palette.leaf[2], cx + 4, top - 5, 11, 9)
    for (let i = -3; i <= 3; i++) {
      const lx = cx + i * 5 + Math.round((hash(object.x + i, object.y) - 0.5) * 3)
      const len = 10 + Math.floor(hash(object.y, object.x + i) * 12)
      ctx.fillStyle = palette.leaf[i % 2 === 0 ? 1 : 2]
      ctx.fillRect(lx, top + 10, 2, len)
      ctx.fillStyle = palette.flowers[Math.abs(i) % 2]
      ctx.fillRect(lx, top + 10 + len, 2, 2)
    }
    return
  }

  if (biome === 'fruteria') {
    // Árbol tropical frondoso cargado de frutos dorados y rojos.
    ellipse(ctx, palette.leaf[0], cx, top + 6, 23, 19)
    ellipse(ctx, palette.leaf[1], cx - 7, top + 1, 15, 14)
    ellipse(ctx, palette.leaf[1], cx + 8, top + 3, 13, 12)
    ellipse(ctx, palette.leaf[2], cx - 2, top - 6, 13, 10)
    const fruits = ['#f4a63c', '#e8574f', '#f6e27a']
    for (let i = 0; i < 6; i++) {
      const fx = Math.round(cx - 14 + hash(object.x + i, object.y * 3) * 28)
      const fy = Math.round(top - 6 + hash(object.x * 3, object.y + i) * 18)
      ellipse(ctx, fruits[(i + object.x) % 3] ?? '#f4a63c', fx, fy, 2.3)
    }
    return
  }

  // Campus o Clima-Calor (acacia cálida / roble universitario frondoso).
  const wide = biome === 'clima' && warm ? 25 : 21
  ellipse(ctx, palette.leaf[0], cx, top + 7, wide, warm ? 13 : 17)
  ellipse(ctx, palette.leaf[1], cx - 7, top + 1, wide * 0.72, warm ? 10 : 13)
  ellipse(ctx, palette.leaf[1], cx + 7, top + 2, wide * 0.6, warm ? 9 : 12)
  ellipse(ctx, palette.leaf[2], cx + 2, top - 6, wide * 0.52, warm ? 7 : 9)
  ctx.fillStyle = mixHex(palette.leaf[2], '#fff4d0', 0.25)
  for (let i = 0; i < 7; i++) {
    ctx.fillRect(
      Math.round(cx - 13 + hash(object.x + i, object.y) * 26),
      Math.round(top - 10 + hash(object.x, object.y + i) * 18),
      3,
      1,
    )
  }
}

function drawWall(
  ctx: CanvasRenderingContext2D,
  object: MapObject,
  palette: Palette,
  biome: BiomeId,
  x: number,
  y: number,
): void {
  const warm = isWarmPalette(palette)
  if (biome === 'santuario') {
    // Muro de templo antiguo tallado con sutiles runas celestes.
    ctx.fillStyle = '#25314d'
    ctx.fillRect(x, y - 12, TILE, TILE + 12)
    ctx.fillStyle = '#53628b'
    ctx.fillRect(x, y - 18, TILE, 8)
    ctx.fillStyle = '#7b8bb5'
    ctx.fillRect(x, y - 18, TILE, 2)
    ctx.fillStyle = '#364468'
    for (let row = 0; row < 4; row++) {
      const off = row % 2 ? 8 : 0
      ctx.fillRect(x + off, y - 8 + row * 10, 14, 8)
      if (!off) ctx.fillRect(x + 16, y - 8 + row * 10, 14, 8)
    }
    if (hash(object.x, object.y) > 0.45) {
      ctx.fillStyle = '#8fd8e8'
      ctx.fillRect(x + 14, y - 2, 4, 2)
      ctx.fillRect(x + 15, y + 2, 2, 8)
    }
    return
  }

  if (biome === 'clima') {
    const base = warm ? '#a5673c' : '#5882a6'
    const top = warm ? '#d99e66' : '#cbe8f7'
    const block = warm ? '#bf7b49' : '#7ba9cb'
    ctx.fillStyle = base
    ctx.fillRect(x, y - 12, TILE, TILE + 12)
    ctx.fillStyle = top
    ctx.fillRect(x, y - 18, TILE, 8)
    ctx.fillStyle = mixHex(top, '#ffffff', 0.35)
    ctx.fillRect(x, y - 18, TILE, 2)
    ctx.fillStyle = block
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(x + 2 + i * 10, y - 6 + (i % 2) * 8, 8, 12)
    }
    return
  }

  // Campus: muro de piedra y ladrillo colegial con cornisa.
  ctx.fillStyle = '#2a3048'
  ctx.fillRect(x, y - 10, TILE, TILE + 10)
  ctx.fillStyle = '#5c6687'
  ctx.fillRect(x, y - 17, TILE, 9)
  ctx.fillStyle = '#8893b8'
  ctx.fillRect(x, y - 17, TILE, 2)
  ctx.fillStyle = '#3c4563'
  for (let row = 0; row < 4; row++) {
    const offset = row % 2 ? 8 : 0
    ctx.fillRect(x + offset, y - 6 + row * 10, 14, 8)
    if (!offset) ctx.fillRect(x + 16, y - 6 + row * 10, 14, 8)
    ctx.fillStyle = '#4e587a'
    ctx.fillRect(x + offset + 1, y - 5 + row * 10, 12, 1)
    ctx.fillStyle = '#3c4563'
  }
}

function drawLamp(
  ctx: CanvasRenderingContext2D,
  biome: BiomeId,
  cx: number,
  feet: number,
): void {
  const metalDark = biome === 'cine' ? '#3a222c' : '#181e34'
  const metalMid = biome === 'cine' ? '#c99748' : '#3a466b'
  const glass = biome === 'clima' ? '#b8e8ff' : biome === 'santuario' ? '#aaf0e8' : '#ffd98f'
  const core = biome === 'clima' ? '#f2fcff' : '#fff7dc'

  // Base esculpida y poste con brillos metálicos
  ctx.fillStyle = metalDark
  ctx.fillRect(cx - 6, feet - 7, 12, 4)
  ctx.fillRect(cx - 4, feet - 11, 8, 5)
  ctx.fillRect(cx - 2, feet - 44, 4, 34)
  ctx.fillStyle = metalMid
  ctx.fillRect(cx - 2, feet - 44, 1, 34)
  ctx.fillRect(cx - 5, feet - 7, 10, 1)
  // Brazos ornamentales y farol
  ctx.fillStyle = metalDark
  ctx.fillRect(cx - 8, feet - 59, 16, 3)
  ctx.fillRect(cx - 4, feet - 62, 8, 3)
  ctx.fillRect(cx - 1, feet - 65, 2, 3)
  // Halo y cristal interior
  ellipse(ctx, glass, cx, feet - 50, 6, 6.5)
  ellipse(ctx, core, cx, feet - 51, 3.2, 4)
  ctx.fillStyle = metalDark
  ctx.fillRect(cx - 6, feet - 45, 12, 2)
  ctx.fillRect(cx - 1, feet - 56, 2, 11)
}

function drawProp(ctx: CanvasRenderingContext2D, object: MapObject, palette: Palette, biome: BiomeId = 'campus'): void {
  const x = object.x * TILE
  const y = object.y * TILE
  const cx = x + TILE / 2
  const feet = y + TILE
  if (object.kind === 'bench' || object.kind === 'crate' || object.kind === 'bike' || object.kind === 'chest' || object.kind === 'sign' || object.kind === 'seat') {
    ellipse(ctx, 'rgba(6,10,24,.3)', cx, feet - 3, 12, 4)
  }

  switch (object.kind) {
    case 'tree':
      drawTree(ctx, object, palette, biome, cx, feet)
      break
    case 'lamp':
      drawLamp(ctx, biome, cx, feet)
      break
    case 'lumbre':
      ctx.fillStyle = '#3b2e47'
      ctx.fillRect(cx - 8, feet - 8, 16, 5)
      ctx.fillStyle = '#5a4569'
      ctx.fillRect(cx - 7, feet - 8, 14, 2)
      ctx.fillStyle = '#181d33'
      ctx.fillRect(cx - 8, feet - 31, 16, 23)
      ctx.fillRect(cx - 6, feet - 35, 12, 4)
      ctx.fillRect(cx - 3, feet - 38, 6, 3)
      ellipse(ctx, 'rgba(255,190,100,.35)', cx, feet - 18, 9, 10)
      ellipse(ctx, '#ee9a55', cx, feet - 18, 6, 8)
      ellipse(ctx, '#ffe0a0', cx, feet - 16, 4, 5)
      ctx.fillStyle = '#5a2c2a'
      ctx.fillRect(cx - 3, feet - 18, 1.5, 2)
      ctx.fillRect(cx + 2, feet - 18, 1.5, 2)
      break
    case 'chest':
      ctx.fillStyle = '#4a3022'
      ctx.fillRect(x + 4, feet - 20, 24, 17)
      ctx.fillStyle = '#754d38'
      ctx.fillRect(x + 5, feet - 19, 22, 14)
      ctx.fillStyle = '#a06f54'
      ctx.fillRect(x + 4, feet - 26, 24, 8)
      ctx.fillStyle = '#c48d6a'
      ctx.fillRect(x + 5, feet - 26, 22, 2)
      ctx.fillStyle = '#f4c66a'
      ctx.fillRect(x + 4, feet - 17, 24, 2)
      ctx.fillRect(x + 7, feet - 26, 2, 22)
      ctx.fillRect(x + 23, feet - 26, 2, 22)
      ctx.fillRect(cx - 3, feet - 19, 6, 7)
      ctx.fillStyle = '#1b141a'
      ctx.fillRect(cx - 1, feet - 16, 2, 2)
      break
    case 'machine':
      ctx.fillStyle = '#1a2038'
      ctx.fillRect(x + 3, feet - 44, 26, 42)
      ctx.fillStyle = '#2d395e'
      ctx.fillRect(x + 4, feet - 43, 24, 39)
      ctx.fillStyle = '#5e6b94'
      ctx.fillRect(x + 3, feet - 46, 26, 5)
      // Vitrina iluminada con snacks coloridos
      ctx.fillStyle = '#0e162e'
      ctx.fillRect(x + 6, feet - 37, 15, 19)
      const colors = ['#e8574f', '#ffd98f', '#8fd3c8', '#c77fae', '#a9c86a']
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = colors[(r * 4 + c) % colors.length] ?? '#ffd98f'
          ctx.fillRect(x + 8 + c * 3, feet - 35 + r * 6, 2, 4)
        }
        ctx.fillStyle = '#47557a'
        ctx.fillRect(x + 6, feet - 31 + r * 6, 15, 1)
      }
      // Teclado y bandeja
      ctx.fillStyle = '#8d98bd'
      ctx.fillRect(x + 23, feet - 33, 3, 7)
      ctx.fillStyle = '#10152b'
      ctx.fillRect(x + 7, feet - 14, 18, 6)
      ctx.fillStyle = '#b98f5e'
      ctx.fillRect(x + 8, feet - 13, 16, 1)
      break
    case 'note':
      ctx.fillStyle = '#bda580'
      ctx.fillRect(cx - 7, feet - 22, 14, 18)
      ctx.fillStyle = '#f2e0be'
      ctx.fillRect(cx - 7, feet - 23, 14, 17)
      ctx.fillStyle = '#c9414a'
      ctx.fillRect(cx - 1, feet - 22, 2, 2)
      ctx.fillStyle = '#8a6a55'
      for (let i = 0; i < 4; i++) ctx.fillRect(cx - 5, feet - 18 + i * 3, i % 2 ? 6 : 10, 1)
      break
    case 'portal': {
      const stoneDark = biome === 'cine' ? '#3d2236' : '#3a4263'
      const stoneMid = biome === 'cine' ? '#6b3e56' : '#657096'
      const stoneHi = biome === 'cine' ? '#b88296' : '#a4b0d6'
      ctx.fillStyle = stoneDark
      ctx.fillRect(x - 7, feet - 48, 10, 46)
      ctx.fillRect(x + 29, feet - 48, 10, 46)
      ctx.fillRect(x - 8, feet - 57, 48, 11)
      ctx.fillStyle = stoneMid
      ctx.fillRect(x - 5, feet - 46, 6, 42)
      ctx.fillRect(x + 31, feet - 46, 6, 42)
      ctx.fillRect(x - 6, feet - 55, 44, 7)
      ctx.fillStyle = stoneHi
      ctx.fillRect(x - 8, feet - 57, 48, 2)
      const glow = ctx.createLinearGradient(0, feet - 46, 0, feet)
      glow.addColorStop(0, '#fff7dc')
      glow.addColorStop(0.55, '#f4c66a')
      glow.addColorStop(1, '#e58b6a')
      ctx.fillStyle = glow
      ctx.fillRect(x + 3, feet - 46, 26, 43)
      ctx.fillStyle = 'rgba(255,255,255,0.45)'
      ctx.fillRect(x + 7, feet - 42, 4, 34)
      ctx.fillStyle = '#f4c66a'
      ctx.fillRect(cx - 4, feet - 54, 8, 6)
      ctx.fillStyle = '#fff5d6'
      ctx.fillRect(cx - 2, feet - 52, 4, 2)
      break
    }
    case 'classroom': {
      // Fachada universitaria con zócalo, cornisa, ladrillo y ventana iluminada con profundidad.
      ctx.fillStyle = '#3f3954'
      ctx.fillRect(x, feet - 66, TILE, 66)
      ctx.fillStyle = '#4e4866'
      ctx.fillRect(x + 1, feet - 64, TILE - 2, 54)
      // Cornisa y techo pizarra
      ctx.fillStyle = '#25243a'
      ctx.fillRect(x, feet - 74, TILE, 11)
      ctx.fillStyle = '#5c587a'
      ctx.fillRect(x, feet - 65, TILE, 3)
      ctx.fillStyle = '#736d91'
      ctx.fillRect(x, feet - 74, TILE, 2)
      // Zócalo inferior de piedra
      ctx.fillStyle = '#585270'
      ctx.fillRect(x, feet - 10, TILE, 7)
      ctx.fillStyle = '#2d2940'
      ctx.fillRect(x, feet - 3, TILE, 3)
      // Ventana
      const lit = hash(object.x, 77) > 0.3
      ctx.fillStyle = '#2b253d'
      ctx.fillRect(x + 5, feet - 55, 22, 30)
      ctx.fillStyle = lit ? '#ffd27d' : '#1f233e'
      ctx.fillRect(x + 6, feet - 54, 20, 28)
      if (lit) {
        ctx.fillStyle = '#fff0c2'
        ctx.fillRect(x + 6, feet - 54, 20, 8)
        ctx.fillStyle = 'rgba(255,214,130,0.22)'
        ctx.fillRect(x + 6, feet - 25, 20, 14)
      }
      ctx.fillStyle = '#332e4a'
      ctx.fillRect(x + 15, feet - 54, 2, 28)
      ctx.fillRect(x + 6, feet - 41, 20, 2)
      // Alféizar con relieve
      ctx.fillStyle = '#7d7799'
      ctx.fillRect(x + 4, feet - 26, 24, 3)
      break
    }
    case 'footprints':
      for (let i = 0; i < 4; i++) {
        const side = i % 2 ? 5 : -5
        ctx.fillStyle = 'rgba(196,182,232,0.5)'
        ctx.fillRect(cx + side - 2, feet - 4 - i * 8, 4, 4)
        ctx.fillStyle = 'rgba(240,235,255,0.75)'
        ctx.fillRect(cx + side - 1, feet + 1 - i * 8, 2, 2)
      }
      break
    case 'board':
      ctx.fillStyle = '#47333f'
      ctx.fillRect(x - 6, feet - 14, 4, 12)
      ctx.fillRect(x + 34, feet - 14, 4, 12)
      ctx.fillStyle = '#80574c'
      ctx.fillRect(x - 10, feet - 48, 52, 36)
      ctx.fillStyle = '#a87b69'
      ctx.fillRect(x - 10, feet - 48, 52, 2)
      ctx.fillStyle = '#244542'
      ctx.fillRect(x - 7, feet - 45, 46, 30)
      ctx.strokeStyle = '#e57b70'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(x, feet - 38)
      ctx.lineTo(x + 30, feet - 24)
      ctx.lineTo(x + 6, feet - 21)
      ctx.lineTo(x + 32, feet - 39)
      ctx.stroke()
      ctx.fillStyle = '#f2e0be'
      for (const [px, py] of [[-4, 42], [26, 42], [0, 25], [27, 28]] as const) {
        ctx.fillRect(x + px, feet - py, 8, 7)
        ctx.fillStyle = '#c9414a'
        ctx.fillRect(x + px + 3, feet - py, 2, 2)
        ctx.fillStyle = '#f2e0be'
      }
      break
    case 'ice': {
      // Monolito cristalino facetado con refracción diagonal y nieve en la cima.
      ctx.fillStyle = '#5c9ec4'
      ctx.fillRect(x, feet - 44, TILE, 44)
      ctx.fillStyle = '#8fd0ed'
      ctx.fillRect(x, feet - 44, TILE - 6, 40)
      ctx.fillStyle = '#c9ecfa'
      ctx.fillRect(x, feet - 49, TILE, 14)
      ctx.fillStyle = '#eefaff'
      ctx.fillRect(x + 3, feet - 47, 15, 3)
      ctx.beginPath()
      ctx.moveTo(x + 6, feet - 34)
      ctx.lineTo(x + 15, feet - 34)
      ctx.lineTo(x + 6, feet - 8)
      ctx.closePath()
      ctx.fillStyle = 'rgba(255,255,255,0.34)'
      ctx.fill()
      ctx.fillStyle = '#4c8cb3'
      ctx.fillRect(x + 14, feet - 24, 2, 16)
      ctx.fillRect(x + 16, feet - 14, 7, 2)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(x + 22, feet - 30, 2, 8)
      break
    }
    case 'screen': {
      // Pantalla de cine al aire libre con cortinas de terciopelo y haz luminoso.
      ctx.fillStyle = '#24142b'
      ctx.fillRect(x - 28, feet - 72, 88, 62)
      ctx.fillRect(x - 18, feet - 12, 5, 11)
      ctx.fillRect(x + 45, feet - 12, 5, 11)
      // Moldura dorada Art-Deco
      ctx.fillStyle = '#b98f49'
      ctx.fillRect(x - 25, feet - 69, 82, 56)
      ctx.fillStyle = '#e9e2f4'
      ctx.fillRect(x - 22, feet - 66, 76, 50)
      // Cortinas laterales rojas
      ctx.fillStyle = '#7a223a'
      ctx.fillRect(x - 26, feet - 68, 7, 54)
      ctx.fillRect(x + 51, feet - 68, 7, 54)
      ctx.fillStyle = '#a63352'
      ctx.fillRect(x - 24, feet - 68, 2, 54)
      ctx.fillRect(x + 53, feet - 68, 2, 54)
      // Textura de película antigua y luna creciente
      ctx.fillStyle = '#c4b6db'
      for (let i = 0; i < 22; i++) {
        ctx.fillRect(x - 19 + hash(i, object.x) * 66, feet - 64 + Math.floor(hash(object.x, i) * 46), 5, 1.5)
      }
      ellipse(ctx, '#f4c66a', x + 31, feet - 48, 9)
      ellipse(ctx, '#e9e2f4', x + 35, feet - 51, 8)
      break
    }
    case 'projector':
      ctx.fillStyle = '#3d364d'
      ctx.fillRect(x + 6, feet - 14, 4, 13)
      ctx.fillRect(x + 22, feet - 14, 4, 13)
      ctx.fillRect(x + 14, feet - 14, 4, 11)
      ctx.fillStyle = '#857a9c'
      roundedRect(ctx, x + 3, feet - 31, 26, 18, 3)
      ctx.fill()
      ctx.fillStyle = '#a99ec2'
      ctx.fillRect(x + 5, feet - 29, 22, 3)
      ellipse(ctx, '#4f4766', x + 9, feet - 36, 8)
      ellipse(ctx, '#4f4766', x + 23, feet - 36, 8)
      ellipse(ctx, '#d4cae8', x + 9, feet - 36, 3.5)
      ellipse(ctx, '#d4cae8', x + 23, feet - 36, 3.5)
      ellipse(ctx, 'rgba(255,240,194,0.45)', cx, feet - 22, 6)
      ellipse(ctx, '#fff5d6', cx, feet - 22, 3.5)
      break
    case 'seat':
      ctx.fillStyle = '#5c1e30'
      roundedRect(ctx, x + 3, feet - 31, 26, 23, 4)
      ctx.fill()
      ctx.fillStyle = '#993448'
      roundedRect(ctx, x + 6, feet - 28, 20, 14, 3)
      ctx.fill()
      ctx.fillStyle = '#c45466'
      ctx.fillRect(x + 8, feet - 27, 16, 2)
      ctx.fillStyle = '#d9a35f'
      ctx.fillRect(x + 1, feet - 16, 5, 14)
      ctx.fillRect(x + 26, feet - 16, 5, 14)
      ctx.fillStyle = '#f4c66a'
      ctx.fillRect(x + 2, feet - 16, 3, 2)
      ctx.fillRect(x + 27, feet - 16, 3, 2)
      break
    case 'organ':
      ctx.fillStyle = '#3b2028'
      ctx.fillRect(x - 24, feet - 27, 80, 26)
      ctx.fillStyle = '#5c343f'
      ctx.fillRect(x - 22, feet - 25, 76, 4)
      for (let i = 0; i < 9; i++) {
        const height = 36 + (4 - Math.abs(i - 4)) * 9
        ctx.fillStyle = '#b98340'
        ctx.fillRect(x - 22 + i * 9, feet - 24 - height, 7, height)
        ctx.fillStyle = '#f4c66a'
        ctx.fillRect(x - 21 + i * 9, feet - 24 - height, 3, height)
        ctx.fillStyle = '#fff0c2'
        ctx.fillRect(x - 20 + i * 9, feet - 22 - height, 1, height - 4)
      }
      ctx.fillStyle = '#f3f0ff'
      ctx.fillRect(x - 18, feet - 20, 68, 7)
      ctx.fillStyle = '#24152b'
      for (let i = 0; i < 11; i++) ctx.fillRect(x - 14 + i * 6, feet - 20, 2, 4)
      break
    case 'pedestal':
      ctx.fillStyle = '#525d88'
      ctx.fillRect(x + 4, feet - 8, 24, 6)
      ctx.fillStyle = '#7986b5'
      ctx.fillRect(x + 8, feet - 26, 16, 19)
      ctx.fillStyle = '#9aa8d4'
      ctx.fillRect(x + 9, feet - 26, 4, 19)
      ctx.fillStyle = '#b8c3e8'
      ctx.fillRect(x + 5, feet - 31, 22, 5)
      ctx.fillStyle = '#d9b56c'
      ctx.fillRect(x + 6, feet - 27, 20, 1)
      if (object.lit) {
        ellipse(ctx, 'rgba(255,214,130,.38)', cx, feet - 39, 10, 12)
        ellipse(ctx, '#f4c66a', cx, feet - 38, 5, 7.5)
        ellipse(ctx, '#fff7dc', cx, feet - 36, 3, 4.2)
      } else {
        ellipse(ctx, '#3a4366', cx, feet - 33, 4.5, 3)
      }
      break
    case 'heart': {
      // Árbol sagrado del Santuario con raíces extendidas y constelación de 21 luces.
      ctx.fillStyle = '#5a4557'
      ctx.fillRect(cx - 10, feet - 54, 20, 50)
      ctx.fillRect(cx - 22, feet - 9, 44, 7)
      ctx.fillRect(cx - 16, feet - 16, 8, 8)
      ctx.fillRect(cx + 8, feet - 16, 8, 8)
      ctx.fillStyle = '#8b6f83'
      ctx.fillRect(cx - 5, feet - 52, 5, 44)
      const crown: [string, string, string] = object.lit
        ? ['#a87a40', '#f4c66a', '#fff2c6']
        : ['#255c57', '#448a78', '#8ad1b2']
      for (const [i, color] of crown.entries()) {
        const r = 1 - i * 0.23
        ellipse(ctx, color, cx - 24 * r, feet - 66 - i * 5, 27 * r, 23 * r)
        ellipse(ctx, color, cx + 24 * r, feet - 68 - i * 5, 27 * r, 23 * r)
        ellipse(ctx, color, cx, feet - 89 - i * 4, 32 * r, 25 * r)
      }
      for (let i = 0; i < 21; i++) {
        const sx = cx - 42 + hash(i, 5) * 84
        const sy = feet - 106 + hash(i, 6) * 54
        ctx.fillStyle = object.lit ? '#ffffff' : 'rgba(255,244,208,0.85)'
        ctx.fillRect(sx, sy, 2, 2)
      }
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
      ctx.fillStyle = '#734a31'
      ctx.fillRect(cx - 3, feet - 26, 6, 25)
      ctx.fillStyle = '#b57f52'
      ctx.fillRect(cx - 4, feet - TILE - 18, 3, TILE)
      ctx.fillRect(cx + 1, feet - TILE - 10, 3, TILE)
      ctx.fillStyle = '#d4a373'
      ctx.fillRect(cx - 3, feet - 26, 6, 2)
      break
    case 'fence':
      ctx.fillStyle = '#734a31'
      ctx.fillRect(x + 4, feet - 26, 5, 25)
      ctx.fillRect(x + 23, feet - 26, 5, 25)
      ctx.fillStyle = '#b57f52'
      ctx.fillRect(x, feet - 22, TILE, 5)
      ctx.fillRect(x, feet - 12, TILE, 5)
      ctx.fillStyle = '#d4a373'
      ctx.fillRect(x, feet - 22, TILE, 1)
      ctx.fillRect(x, feet - 12, TILE, 1)
      break
    case 'stall': {
      // Puesto de mercado colombiano con toldo festoneado y frutas brillantes.
      ctx.fillStyle = '#7d4f2f'
      ctx.fillRect(x - 10, feet - 22, 52, 20)
      ctx.fillStyle = '#a87148'
      ctx.fillRect(x - 10, feet - 22, 52, 4)
      ctx.fillStyle = '#5c3c27'
      ctx.fillRect(x - 9, feet - 49, 3, 31)
      ctx.fillRect(x + 38, feet - 49, 3, 31)
      const fruit = ['#f4a63c', '#e8574f', '#a9c86a', '#f6e27a']
      for (let i = 0; i < 6; i++) {
        const fc = fruit[(i + object.x) % 4] ?? '#f4a63c'
        ellipse(ctx, fc, x - 4 + i * 8, feet - 24, 5)
        ctx.fillStyle = 'rgba(255,255,255,0.4)'
        ctx.fillRect(x - 6 + i * 8, feet - 27, 2, 2)
      }
      const cloth = object.x % 2 ? '#e8574f' : '#3f8f7a'
      for (let i = 0; i < 7; i++) {
        const stripe = i % 2 ? '#fff4d0' : cloth
        ctx.fillStyle = stripe
        ctx.fillRect(x - 12 + i * 8, feet - 61, 8, 15)
        ellipse(ctx, stripe, x - 8 + i * 8, feet - 46, 4, 2.5)
      }
      ctx.fillStyle = 'rgba(6,10,24,0.2)'
      ctx.fillRect(x - 10, feet - 43, 52, 3)
      if (object.action) {
        ellipse(ctx, '#996045', cx, feet - 34, 7)
        ctx.fillStyle = '#d8d2dc'
        ctx.fillRect(cx - 7, feet - 42, 14, 5)
        ellipse(ctx, '#e8574f', cx + 5, feet - 40, 2.5)
        ctx.fillStyle = '#2a1719'
        ctx.fillRect(cx - 3, feet - 35, 2, 2)
        ctx.fillRect(cx + 2, feet - 35, 2, 2)
      }
      break
    }
    case 'crate':
      ctx.fillStyle = '#734a2e'
      ctx.fillRect(x + 4, feet - 20, 24, 18)
      ctx.fillStyle = '#b98f5e'
      ctx.fillRect(x + 4, feet - 20, 24, 3)
      ctx.fillRect(x + 4, feet - 11, 24, 3)
      ctx.fillStyle = '#5c3a22'
      ctx.fillRect(x + 4, feet - 16, 24, 1)
      for (let i = 0; i < 3; i++) {
        ellipse(ctx, i % 2 ? '#a9c86a' : '#f4a63c', x + 9 + i * 7, feet - 22, 5)
        ctx.fillStyle = 'rgba(255,255,255,0.38)'
        ctx.fillRect(x + 7 + i * 7, feet - 24, 2, 2)
      }
      break
    case 'bike':
      ellipse(ctx, '#1e1924', x + 3, feet - 8, 9)
      ellipse(ctx, '#1e1924', x + 31, feet - 8, 9)
      ellipse(ctx, '#8d98bd', x + 3, feet - 8, 4.2)
      ellipse(ctx, '#8d98bd', x + 31, feet - 8, 4.2)
      ctx.fillStyle = '#b5323d'
      roundedRect(ctx, x + 4, feet - 22, 22, 9, 3)
      ctx.fill()
      ctx.fillStyle = '#e06068'
      ctx.fillRect(x + 6, feet - 21, 16, 2)
      ctx.fillStyle = '#2a2330'
      ctx.fillRect(x + 1, feet - 25, 14, 4)
      ctx.fillRect(x + 25, feet - 33, 3, 18)
      ctx.fillRect(x + 21, feet - 34, 8, 3)
      ctx.fillStyle = '#fff0c2'
      ctx.fillRect(x + 28, feet - 24, 3, 3)
      break
    case 'gate':
      ctx.fillStyle = '#15192b'
      for (let i = 0; i < 4; i++) ctx.fillRect(x + 3 + i * 8, y - 14, 3, TILE + 10)
      ctx.fillRect(x, y - 6, TILE, 3)
      ctx.fillRect(x, y + 16, TILE, 3)
      ctx.fillStyle = '#f4c66a'
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(x + 3 + i * 8, y - 17, 3, 3)
        ctx.fillStyle = '#fff5d6'
        ctx.fillRect(x + 4 + i * 8, y - 17, 1, 1)
        ctx.fillStyle = '#f4c66a'
      }
      break
    case 'bench':
      ctx.fillStyle = '#241e2e'
      ctx.fillRect(x + 4, feet - 10, 3, 8)
      ctx.fillRect(x + 25, feet - 10, 3, 8)
      ctx.fillStyle = '#6e4a45'
      ctx.fillRect(x + 1, feet - 24, 30, 5)
      ctx.fillStyle = '#93675b'
      ctx.fillRect(x + 1, feet - 15, 30, 6)
      ctx.fillStyle = '#b5887b'
      ctx.fillRect(x + 1, feet - 24, 30, 1)
      ctx.fillRect(x + 1, feet - 15, 30, 1)
      break
    case 'sign':
      ctx.fillStyle = '#4c3844'
      ctx.fillRect(cx - 2, feet - 18, 4, 16)
      ctx.fillStyle = '#80574c'
      roundedRect(ctx, x + 3, feet - 33, 26, 17, 2)
      ctx.fill()
      ctx.fillStyle = '#a87b69'
      ctx.fillRect(x + 4, feet - 32, 24, 2)
      ctx.fillStyle = '#f0dec0'
      ctx.fillRect(x + 7, feet - 28, 18, 2)
      ctx.fillRect(x + 7, feet - 23, 12, 2)
      break
    case 'wall':
      drawWall(ctx, object, palette, biome, x, y)
      break
    case 'arch':
      break
  }
}

/** Dintel del arco: cubre al personaje cuando pasa por debajo. */
function drawArch(ctx: CanvasRenderingContext2D, object: MapObject, palette: Palette, biome: BiomeId): void {
  const left = (object.x - 1) * TILE
  const top = object.y * TILE - 42
  const archBase = biome === 'santuario' ? '#2c3959' : '#353d59'
  const archRim = biome === 'santuario' ? '#8c9ec9' : '#737da6'
  ctx.fillStyle = archBase
  ctx.beginPath()
  ctx.moveTo(left - 6, top + 44)
  ctx.lineTo(left - 6, top + 8)
  ctx.quadraticCurveTo(left + 48, top - 18, left + 102, top + 8)
  ctx.lineTo(left + 102, top + 44)
  ctx.lineTo(left + 94, top + 44)
  ctx.quadraticCurveTo(left + 48, top + 8, left + 2, top + 44)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = archRim
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(left - 6, top + 8)
  ctx.quadraticCurveTo(left + 48, top - 18, left + 102, top + 8)
  ctx.stroke()
  for (let i = 0; i < 9; i++) {
    const t = i / 8
    const py = top + 8 - 26 * 2 * t * (1 - t)
    ellipse(ctx, i % 2 ? palette.leaf[2] : palette.leaf[1], left - 4 + t * 104, py + 2, 6, 5)
    ctx.fillStyle = palette.flowers[1]
    if (i % 3 === 0) ctx.fillRect(Math.round(left - 4 + t * 104), Math.round(py), 2, 2)
  }
}
