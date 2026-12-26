import { tuning, useGameStore } from '../store/gameStore'
import { buffs } from '../store/items'
import { ellipse } from '../engine/canvas'
import { drawPickup } from '../engine/pickupSprites'
import { TILE } from '../engine/TileMap'
import type { Drawable } from '../engine/TileRenderer'
import { BUNCHES, type Lane, LANES, TIMED_GATES } from './fruteria'
import type { BiomeRules, RuleContext } from './rules'

const MISSION = 'team-mamoncillo'
const CART_COLORS = ['#e8574f', '#f4c66a', '#5a8fc4'] as const

/** Posición vertical de un carrito, en tiles, tras `time` segundos. */
export function cartY(lane: Lane, time: number): number {
  const span = lane.to - lane.from
  const phase = ((time * lane.speed) / TILE / span + lane.start * 2) % 2
  return lane.from + span * (phase < 1 ? phase : 2 - phase)
}

/** Carritos, charcos, puertas con reloj y la misión del racimo. */
export class FruteriaRules implements BiomeRules {
  private readonly context: RuleContext
  private cartTime = 0
  private time = 0
  private bunches: (readonly [number, number])[] = []
  private missionLeft = 0
  private readonly gateLeft = new Map<string, number>()

  constructor(context: RuleContext) {
    this.context = context
  }

  update(dt: number): void {
    this.time += dt
    this.cartTime += dt * (buffs.has('calm') ? 0.4 : 1) * tuning().world.obstaclePace
    this.moveCarts()
    this.walkMud()
    this.pressPlates(dt)
    this.runMission(dt)
  }

  private moveCarts(): void {
    const { x, y } = this.context.player.feet
    for (const lane of LANES) {
      const cx = (lane.x + 0.5) * TILE
      const cy = (cartY(lane, this.cartTime) + 0.5) * TILE
      if (Math.abs(x - cx) < 20 && Math.abs(y - 5 - cy) < 20) this.context.hurt(12, { x: cx, y: cy })
    }
  }

  private walkMud(): void {
    const { player, map, particles } = this.context
    const { x, y } = player.feet
    const tile = map.data.ground[map.index(Math.floor(x / TILE), Math.floor((y - 4) / TILE))]
    if (tile !== 'mud') return
    player.speedMultiplier *= 0.5
    if (player.pose === 'walk' && Math.sin(this.time * 18) > 0.95) particles.emit('dust', x, y, 1)
  }

  private pressPlates(dt: number): void {
    const { player, map } = this.context
    const { x, y } = player.feet
    for (const gate of TIMED_GATES) {
      const on = gate.plates.some((p) => Math.abs(x - (p.x + 1.5) * TILE) < TILE * 1.5 && Math.abs(y - (p.y + 0.6) * TILE) < 18)
      const before = this.gateLeft.get(gate.id) ?? 0
      const left = on ? gate.seconds : Math.max(0, before - dt)
      this.gateLeft.set(gate.id, left)
      if (left > 0 === before > 0) continue
      for (const object of map.data.objects) {
        if (object.timer !== gate.id) continue
        object.open = left > 0
        map.data.collision[map.index(object.x, object.y)] = left > 0 ? 0 : 1
      }
      // Si la reja se cierra encima, Vanesa queda del lado de adentro.
      if (left === 0 && map.overlaps(player.body)) player.placeAt({ x, y: (gate.inside + 0.6) * TILE }, map)
      this.context.shake(2, 0.2)
    }
  }

  private runMission(dt: number): void {
    const store = useGameStore.getState()
    const status = store.progress.decisions[MISSION]
    if (status === 'aceptada' && this.bunches.length === 0) {
      this.bunches = [...BUNCHES]
      this.missionLeft = tuning().world.missionSeconds
    }
    if (this.bunches.length === 0) return
    this.missionLeft -= dt
    const { x, y } = this.context.player.feet
    this.bunches = this.bunches.filter(([bx, by]) => {
      if (Math.hypot((bx + 0.5) * TILE - x, (by + 0.6) * TILE - y) > 22) return true
      this.context.particles.emit('glint', (bx + 0.5) * TILE, by * TILE, 10)
      return false
    })
    if (this.bunches.length === 0) {
      store.setMission(null)
      store.decide(MISSION, 'lograda')
      store.addMamoncillos(BUNCHES.length)
      store.startDialogue('mision-lograda')
    } else if (this.missionLeft <= 0) {
      this.bunches = []
      store.setMission(null)
      store.decide(MISSION, 'fallida')
      store.startDialogue('mision-fallida')
    } else {
      store.setMission({ seconds: Math.ceil(this.missionLeft), found: BUNCHES.length - this.bunches.length, total: BUNCHES.length })
    }
  }

  drawGround(ctx: CanvasRenderingContext2D): void {
    for (const lane of LANES) {
      ctx.fillStyle = '#a97152'
      ctx.fillRect((lane.x + 0.5) * TILE - 9, lane.from * TILE, 2, (lane.to - lane.from + 1) * TILE)
      ctx.fillRect((lane.x + 0.5) * TILE + 7, lane.from * TILE, 2, (lane.to - lane.from + 1) * TILE)
    }
    for (const gate of TIMED_GATES) {
      const left = this.gateLeft.get(gate.id) ?? 0
      for (const plate of gate.plates) {
        ctx.fillStyle = '#7a5138'
        ctx.fillRect(plate.x * TILE + 4, plate.y * TILE + 4, TILE * 3 - 8, 24)
        ctx.fillStyle = left > 0 ? '#f4c66a' : '#e4cf9c'
        ctx.fillRect(plate.x * TILE + 7, plate.y * TILE + 7, (TILE * 3 - 14) * (left > 0 ? left / gate.seconds : 1), 18)
      }
    }
  }

  drawables(): Drawable[] {
    const carts = LANES.map((lane, i): Drawable => {
      const x = (lane.x + 0.5) * TILE
      const y = Math.round((cartY(lane, this.cartTime) + 0.5) * TILE)
      return { feet: y + 14, draw: (ctx) => drawCart(ctx, x, y + 14, CART_COLORS[i] ?? '#e8574f') }
    })
    return carts.concat(this.bunches.map(([bx, by]): Drawable => ({
      feet: (by + 0.7) * TILE,
      draw: (ctx) => {
        ctx.save()
        ctx.translate((bx + 0.5) * TILE, (by + 0.6) * TILE)
        ctx.scale(1.5, 1.5)
        drawPickup(ctx, { type: 'mamoncillo' }, 0, 0, this.time)
        ctx.restore()
      },
    })))
  }
}

function drawCart(ctx: CanvasRenderingContext2D, x: number, feet: number, color: string): void {
  ellipse(ctx, 'rgba(70,35,20,.35)', x, feet - 1, 21, 6)
  ctx.fillStyle = '#3d2a2a'
  for (const dx of [-17, 12]) for (const dy of [-8, -22]) ctx.fillRect(x + dx, feet + dy, 5, 8)
  ctx.fillStyle = '#93613b'
  ctx.fillRect(x - 15, feet - 26, 30, 22)
  ctx.fillStyle = '#b98f5e'
  ctx.fillRect(x - 13, feet - 24, 26, 9)
  for (const [dx, dy, c] of [[-8, -21, '#f4a63c'], [0, -23, '#a9c86a'], [8, -21, '#e8574f'], [-3, -18, '#f6e27a']] as const) {
    ellipse(ctx, c, x + dx, feet + dy, 5)
  }
  ctx.fillStyle = color
  ctx.fillRect(x - 18, feet - 47, 36, 12)
  ctx.fillStyle = '#fff4d0'
  for (let i = 0; i < 3; i++) ctx.fillRect(x - 12 + i * 12, feet - 47, 6, 12)
  ctx.fillStyle = '#6b4a35'
  ctx.fillRect(x - 16, feet - 36, 2, 14)
  ctx.fillRect(x + 14, feet - 36, 2, 14)
}
