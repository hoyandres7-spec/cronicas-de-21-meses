import type { Size, Vec2 } from '../types/game'
import { useGameStore } from '../store/gameStore'
import type { Input } from './Input'
import { Lighting, type Light } from './Lighting'
import { Particles, type ParticleKind } from './Particles'
import { type Facing, GHOST_LIFE, Player } from './Player'
import { hash } from './random'
import type { Scene } from './Scene'
import { type MapObject, TILE, TileMap, type TileMapData } from './TileMap'
import { TileRenderer } from './TileRenderer'
import { drawShadow, drawVanesa } from './vanesaSprite'

const STILL = { direction: { x: 0, y: 0 }, dash: false, interact: false }
const FACING_ANGLE: Record<Facing, number> = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }
const WARM = '255,168,72'

export interface Atmosphere {
  color: string
  /** Opacidad de la oscuridad, de 0 a 1. */
  darkness: number
  weather: { kind: ParticleKind; rate: number }[]
}

const NIGHT: Atmosphere = {
  color: '#080c20', darkness: 0.64, weather: [{ kind: 'dust', rate: 5 }, { kind: 'petal', rate: 4 }],
}

interface Firefly { x: number; y: number; phase: number }

/** Exploración de un tilemap con Vanesa. */
export class MapScene implements Scene {
  readonly world: Size
  readonly particles = new Particles()
  private readonly map: TileMap
  private readonly tiles: TileRenderer
  private readonly lighting = new Lighting()
  private readonly atmosphere: Atmosphere
  private readonly player: Player
  private readonly lamps: Vec2[]
  private readonly lampFeet: Vec2[]
  private readonly fireflies: Firefly[]
  private torchAngle = Math.PI / 2
  private time = 0

  constructor(data: TileMapData, start: Vec2 | null = null, atmosphere: Atmosphere = NIGHT) {
    this.map = new TileMap(data)
    this.tiles = new TileRenderer(this.map)
    this.atmosphere = atmosphere
    this.world = this.map.size
    this.player = new Player(data.spawn)
    if (start) this.player.placeAt(start, this.map)
    this.lamps = data.objects.filter((o) => o.kind === 'lamp' || o.kind === 'lumbre').map((o) => ({ x: (o.x + 0.5) * TILE, y: o.y * TILE - 18 }))
    this.lampFeet = this.lamps.map((lamp) => ({ x: lamp.x, y: lamp.y + 46 }))
    this.fireflies = Array.from({ length: 60 }, (_, i) => ({
      x: hash(i, 21) * this.world.w, y: hash(i, 22) * this.world.h, phase: hash(i, 23) * Math.PI * 2,
    }))
  }

  get position(): Vec2 {
    return this.player.feet
  }

  get focus(): Vec2 {
    const { x, y } = this.player.feet
    return { x, y: y - 16 }
  }

  update(dt: number, input: Input | null, view: Vec2, size: Size): void {
    this.time += dt
    const { player, particles } = this
    const wasDashing = player.dashing
    player.update(dt, this.map, input ? {
      direction: input.direction(), dash: input.wasPressed('dash'), interact: input.wasPressed('interact'),
    } : STILL)
    if (input?.wasPressed('interact')) {
      const target = this.nearby()
      if (target?.dialogue) useGameStore.getState().startDialogue(target.dialogue)
    }
    if (player.dashing && !wasDashing) particles.emit('spark', player.feet.x, player.feet.y - 4, 8)

    // La linterna gira por el camino más corto hacia donde mira Vanesa.
    const turn = FACING_ANGLE[player.facing] - this.torchAngle
    this.torchAngle += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-12 * dt))

    for (const { kind, rate } of this.atmosphere.weather) particles.ambient(kind, rate, dt, view, size)
    particles.update(dt)
  }

  render(ctx: CanvasRenderingContext2D, view: Vec2, size: Size): void {
    const { player } = this
    const { x, y } = player.feet
    this.tiles.drawGround(ctx, view, size)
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
    this.particles.render(ctx, false)

    this.lighting.render(ctx, view, size, this.atmosphere, this.lights())
    ctx.fillStyle = '#ffe6ae'
    for (const fly of this.fireflies) {
      if (this.flicker(fly) < 0.2) continue
      const at = this.flyPosition(fly)
      ctx.fillRect(Math.round(at.x), Math.round(at.y), 2, 2)
    }
    this.particles.render(ctx, true)
  }

  /** Objeto interactivo más cercano al alcance de la mano. */
  private nearby(): MapObject | undefined {
    const { x, y } = this.player.feet
    let best: MapObject | undefined
    let distance = 56
    for (const object of this.map.data.objects) {
      if (!object.dialogue) continue
      const d = Math.hypot((object.x + 0.5) * TILE - x, (object.y + 0.75) * TILE - y)
      if (d < distance) {
        best = object
        distance = d
      }
    }
    return best
  }

  private lights(): Light[] {
    const { x, y } = this.player.feet
    return [
      { x, y: y - 16, radius: 62, tint: WARM, intensity: 0.75, glow: 0.05 },
      {
        // El haz nace delante del cuerpo para no aclarar el pelo.
        x: x + Math.cos(this.torchAngle) * 12, y: y - 14 + Math.sin(this.torchAngle) * 16, radius: 180,
        tint: '255,232,190', intensity: 0.9, glow: 0.18, cone: { angle: this.torchAngle, spread: 1.25 },
      },
      ...this.lamps.map((lamp, i) => ({
        ...lamp, y: lamp.y + 14, radius: 118 + Math.sin(this.time * 7 + i * 2) * 1.5, tint: WARM, intensity: 0.95,
      })),
      ...this.fireflies.map((fly) => ({ ...this.flyPosition(fly), radius: 20, tint: '255,226,140', intensity: this.flicker(fly) * 0.6 })),
    ]
  }

  private flyPosition(fly: Firefly): Vec2 {
    const a = this.time * 0.7 + fly.phase
    return { x: fly.x + Math.cos(a) * 18, y: fly.y + Math.sin(a * 1.4) * 14 }
  }

  private flicker(fly: Firefly): number {
    return Math.max(0, Math.sin((this.time * 0.7 + fly.phase) * 2.2))
  }
}
