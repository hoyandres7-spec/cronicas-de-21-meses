import { hash } from '../engine/random'
import type { Bridge, DecorationTile, GroundTile, MapObject, Pickup, PropKind, TileMapData } from '../engine/TileMap'
import type { Loot } from '../store/gameStore'
import type { BiomeId } from '../store/save'
import type { Vec2 } from '../types/game'

const SOLID: ReadonlySet<GroundTile> = new Set(['water', 'void'])

/** Construye un mapa por capas en coordenadas de tile. */
export class MapBuilder {
  readonly cols: number
  readonly rows: number
  private readonly ground: GroundTile[]
  private readonly decoration: DecorationTile[]
  private readonly collision: Uint8Array
  private readonly objects: MapObject[] = []
  private readonly pickups: Pickup[] = []
  private readonly bridges: Bridge[] = []

  constructor(cols: number, rows: number, base: GroundTile = 'grass') {
    this.cols = cols
    this.rows = rows
    this.ground = Array.from({ length: cols * rows }, () => base)
    this.decoration = Array.from({ length: cols * rows }, () => 'none')
    this.collision = new Uint8Array(cols * rows).fill(SOLID.has(base) ? 1 : 0)
  }

  private at(x: number, y: number): number {
    return y * this.cols + x
  }

  fill(x: number, y: number, w: number, h: number, tile: GroundTile): this {
    for (let r = Math.max(0, y); r < Math.min(this.rows, y + h); r++) {
      for (let c = Math.max(0, x); c < Math.min(this.cols, x + w); c++) this.setGround(c, r, tile)
    }
    return this
  }

  disc(cx: number, cy: number, rx: number, ry: number, tile: GroundTile): this {
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.setGround(x, y, tile)
    }
    return this
  }

  /** El agua es sólida; cualquier otro suelo que la cubra vuelve a ser transitable. */
  private setGround(x: number, y: number, tile: GroundTile): void {
    const i = this.at(x, y)
    if (SOLID.has(tile)) this.collision[i] = 1
    else if (SOLID.has(this.ground[i] ?? 'grass')) this.collision[i] = 0
    this.ground[i] = tile
  }

  place(kind: PropKind, x: number, y: number, solid = true, extra: Partial<MapObject> = {}): this {
    this.objects.push({ id: `${kind}-${x}-${y}`, kind, x, y, ...extra })
    if (solid) this.collision[this.at(x, y)] = 1
    return this
  }

  all(kind: PropKind, points: readonly (readonly [number, number])[], extra: Partial<MapObject> = {}): this {
    for (const [x, y] of points) this.place(kind, x, y, true, extra)
    return this
  }

  row(kind: PropKind, y: number, from: number, to: number, extra: Partial<MapObject> = {}): this {
    for (let x = from; x <= to; x++) this.place(kind, x, y, true, extra)
    return this
  }

  bridge(x: number, y: number, w: number, h: number, when: string): this {
    this.bridges.push({ x, y, w, h, when })
    return this
  }

  pickup(id: string, loot: Loot, x: number, y: number): this {
    this.pickups.push({ id, loot, x, y })
    return this
  }

  mamoncillos(points: readonly (readonly [number, number])[]): this {
    points.forEach(([x, y], i) => this.pickup(`m${i}`, { type: 'mamoncillo' }, x, y))
    return this
  }

  border(kind: PropKind = 'tree'): this {
    for (let x = 0; x < this.cols; x++) for (const y of [0, this.rows - 1]) this.place(kind, x, y)
    for (let y = 1; y < this.rows - 1; y++) for (const x of [0, this.cols - 1]) this.place(kind, x, y)
    return this
  }

  /** Vegetación determinista sobre el césped libre. */
  scatter(treeChance: number, keep: (x: number, y: number) => boolean = () => false): this {
    const busy = new Set([...this.objects, ...this.pickups].map((o) => this.at(o.x, o.y)))
    const useful = this.objects.filter((o) => o.action)
    // Las copas son más anchas que un tile: no deben tapar lo interactivo.
    const crowded = (x: number, y: number) => useful.some((o) => Math.abs(o.x - x) <= 1 && y >= o.y - 1 && y <= o.y + 2)
    for (let y = 1; y < this.rows - 1; y++) {
      for (let x = 1; x < this.cols - 1; x++) {
        const i = this.at(x, y)
        if (this.collision[i] === 1 || busy.has(i) || keep(x, y)) continue
        const n = hash(x, y)
        if (this.ground[i] !== 'grass') {
          if (n > 0.86) this.decoration[i] = 'crack'
        } else if (x % 3 === 1 && y % 3 === 1 && n < treeChance && !crowded(x, y)) this.place('tree', x, y)
        else if (n > 0.78) this.decoration[i] = 'flowers'
        else if (n > 0.45) this.decoration[i] = 'tuft'
      }
    }
    return this
  }

  build(id: BiomeId, spawn: Vec2): TileMapData {
    const { cols, rows, ground, decoration, collision, objects, pickups, bridges } = this
    return { id, cols, rows, spawn, ground, decoration, collision, objects, pickups, bridges }
  }
}
