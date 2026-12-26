import type { BiomeId } from '../store/save'
import type { Size, Vec2 } from '../types/game'
import { audio } from '../audio/AudioManager'
import { lore } from '../data/lore'
import { createRules } from '../biomes/createRules'
import type { BiomeRules } from '../biomes/rules'
import { type Theme, THEMES } from '../biomes/themes'
import { tuning, useGameStore } from '../store/gameStore'
import { buffs } from '../store/items'
import type { Input } from './Input'
import { illuminates, Lighting, type Light } from './Lighting'
import { Particles } from './Particles'
import { type Facing, GHOST_LIFE, Player } from './Player'
import { hash } from './random'
import { Reveal } from './Reveal'
import type { Scene } from './Scene'
import { drawPickup } from './pickupSprites'
import { type Bridge, type MapObject, type Pickup, TILE, TileMap, type TileMapData } from './TileMap'
import { TileRenderer } from './TileRenderer'
import { drawShadow, drawVanesa } from './vanesaSprite'

const STILL = { direction: { x: 0, y: 0 }, dash: false, interact: false }
const DASH_COST = 3
const FACING_ANGLE: Record<Facing, number> = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }
const WARM = '255,168,72'

interface Firefly { x: number; y: number; phase: number }

/** Exploración de un tilemap con Vanesa. */
export class MapScene implements Scene {
  readonly world: Size
  readonly biome: BiomeId
  readonly particles = new Particles()
  private readonly map: TileMap
  private readonly tiles = new Map<Theme, TileRenderer>()
  private readonly lighting = new Lighting()
  private readonly baseTheme: Theme
  private readonly player: Player
  private readonly lamps: Vec2[]
  private readonly lampFeet: Vec2[]
  private readonly portals: Vec2[]
  private readonly windows: Vec2[]
  private readonly fireflies: Firefly[]
  private pickups: Pickup[]
  private torchAngle = Math.PI / 2
  private time = 0
  private restTimer = 0
  private readonly rules: BiomeRules | null
  /** Temblor pedido por la zona; el motor lo pasa a la cámara. */
  pendingShake: { strength: number; seconds: number } | null = null
  private readonly reveal = new Reveal()
  private readonly bridges = new Map<Bridge, number>()
  private seenDecisions: Readonly<Record<string, string>> | null = null

  constructor(data: TileMapData, start: Vec2 | null = null, from: BiomeId | null = null) {
    const theme = THEMES[data.id]
    this.biome = data.id
    this.map = new TileMap(data)
    this.baseTheme = theme
    this.world = this.map.size
    // Al volver de otra zona se aparece frente a su portal.
    const door = data.objects.find((o) => o.action?.type === 'travel' && o.action.to === from)
    for (const o of data.objects) {
      if (o.hidden && `revelado/${o.id}` in useGameStore.getState().progress.decisions) o.hidden = false
    }
    this.player = new Player(door ? { x: door.x, y: door.y + 1 } : data.spawn)
    // El indicador de clima solo existe donde alguna regla lo activa.
    useGameStore.getState().setClimate(null)
    this.rules = createRules(data.id, {
      player: this.player, map: this.map, particles: this.particles,
      hurt: (amount, at) => this.hurt(amount, at),
      drain: (amount) => this.drain(amount),
      shake: (strength, seconds) => { this.pendingShake = { strength, seconds } },
    })
    // Las reglas ya fijaron qué suelo es sólido.
    this.openGates(useGameStore.getState().progress.decisions)
    if (start) this.player.placeAt(start, this.map)
    this.lamps = data.objects.filter((o) => o.kind === 'lamp' || o.kind === 'lumbre').map((o) => ({ x: (o.x + 0.5) * TILE, y: o.y * TILE - 18 }))
    const { decisions } = useGameStore.getState().progress
    this.pickups = data.pickups.filter((p) => !(`hallazgo/${data.id}/${p.id}` in decisions))
    this.portals = data.objects.filter((o) => o.kind === 'portal').map((o) => ({ x: (o.x + 0.5) * TILE, y: o.y * TILE + 10 }))
    this.windows = data.objects.filter((o) => o.kind === 'classroom' && hash(o.x, 77) > 0.3).map((o) => ({ x: (o.x + 0.5) * TILE, y: o.y * TILE - 4 }))
    this.lampFeet = this.lamps.map((lamp) => ({ x: lamp.x, y: lamp.y + 46 }))
    this.fireflies = Array.from({ length: theme.palette.fireflies }, (_, i) => ({
      x: hash(i, 21) * this.world.w, y: hash(i, 22) * this.world.h, phase: hash(i, 23) * Math.PI * 2,
    }))
  }

  private get theme(): Theme {
    return this.rules?.theme?.() ?? this.baseTheme
  }

  private get renderer(): TileRenderer {
    const { theme } = this
    let renderer = this.tiles.get(theme)
    if (!renderer) this.tiles.set(theme, renderer = new TileRenderer(this.map, theme.palette))
    return renderer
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
    const store = useGameStore.getState()
    this.openGates(store.progress.decisions)
    if (input) {
      store.tickBuffs(dt)
      // El descanso solo devuelve un mínimo: para más, hay que comer algo rico.
      if (store.progress.energy < tuning().world.rest) this.rest(dt)
    }
    player.speedMultiplier = buffs.has('speed') ? 1.4 : 1
    if (input) this.rules?.update(dt, input)
    player.canDash = store.progress.energy >= DASH_COST
    const wasDashing = player.dashing
    const paces = Math.floor(player.stride / Math.PI)
    player.update(dt, this.map, input ? {
      direction: input.direction(), dash: input.wasPressed('dash'), interact: input.wasPressed('interact'),
    } : STILL)
    if (player.pose === 'walk' && Math.floor(player.stride / Math.PI) !== paces) audio.effect('step')
    if (input?.wasPressed('interact')) {
      const action = this.nearby()?.action
      if (action?.type === 'travel') store.travel(action.to, action.needs)
      else if (action?.type === 'dialogue') store.startDialogue(action.id)
      else if (action?.type === 'rhythm') store.startRhythm(action.id)
      else if (action?.type === 'combat') store.startCombat(action.id, action.needs)
      else if (action?.type === 'finale') store.touchHeart()
      else if (action) store.startPuzzle(action.id)
    }
    if (player.dashing && !wasDashing) {
      particles.emit('spark', player.feet.x, player.feet.y - 4, 8)
      audio.effect('dash')
      store.changeEnergy(-DASH_COST)
    }
    if (input) this.gather()

    // La linterna gira por el camino más corto hacia donde mira Vanesa.
    const turn = FACING_ANGLE[player.facing] - this.torchAngle
    this.torchAngle += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-12 * dt))

    if (input) this.searchClues(dt)
    for (const { kind, rate } of this.theme.atmosphere.weather) particles.ambient(kind, rate, dt, view, size)
    particles.update(dt)
  }

  render(ctx: CanvasRenderingContext2D, view: Vec2, size: Size): void {
    const { player } = this
    const { x, y } = player.feet
    const { theme, renderer } = this
    renderer.drawGround(ctx, view, size)
    this.drawBridges(ctx)
    this.rules?.drawGround?.(ctx)
    renderer.drawSorted(ctx, view, size, [...(this.rules?.drawables?.() ?? []), {
      feet: y,
      draw: (c) => {
        c.save()
        for (const ghost of player.ghosts) {
          c.globalAlpha = (ghost.life / GHOST_LIFE) * 0.4
          drawVanesa(c, ghost.x, ghost.y, { facing: ghost.facing, pose: 'walk', stride: ghost.stride, time: 1 })
        }
        c.restore()
        drawShadow(c, x, y, this.lampFeet)
        c.save()
        if (player.safe && Math.sin(this.time * 40) > 0) c.globalAlpha = 0.35
        drawVanesa(c, x, y, player)
        c.restore()
      },
    }, ...this.pickups.map((pickup) => ({
      feet: (pickup.y + 0.7) * TILE,
      draw: (c: CanvasRenderingContext2D) => drawPickup(c, pickup.loot, (pickup.x + 0.5) * TILE, (pickup.y + 0.6) * TILE, this.time),
    }))])
    renderer.drawUpper(ctx, view, size)
    this.particles.render(ctx, false)

    this.lighting.render(ctx, view, size, theme.atmosphere, this.lights())
    ctx.fillStyle = '#ffe6ae'
    for (const fly of this.fireflies) {
      if (this.flicker(fly) < 0.2) continue
      const at = this.flyPosition(fly)
      ctx.fillRect(Math.round(at.x), Math.round(at.y), 2, 2)
    }
    this.particles.render(ctx, true)
    const target = this.nearby()
    if (target && useGameStore.getState().state === 'EXPLORING') this.drawHint(ctx, target)
  }

  /** Retira los obstáculos cuya decisión ya se tomó. */
  private openGates(decisions: Readonly<Record<string, string>>): void {
    if (decisions === this.seenDecisions) return
    const first = this.seenDecisions === null
    this.seenDecisions = decisions
    const { data } = this.map
    for (const bridge of data.bridges) {
      if (!(bridge.when in decisions) || this.bridges.has(bridge)) continue
      // Los puentes ya ganados aparecen completos al entrar.
      this.bridges.set(bridge, first ? -99 : this.time)
      for (let y = bridge.y; y < bridge.y + bridge.h; y++) {
        for (let x = bridge.x; x < bridge.x + bridge.w; x++) data.collision[this.map.index(x, y)] = 0
      }
    }
    const gone = data.objects.filter((o) => o.goneWith !== undefined && o.goneWith in decisions)
    for (const object of gone) {
      data.collision[this.map.index(object.x, object.y)] = 0
      this.particles.emit('glint', (object.x + 0.5) * TILE, (object.y + 0.5) * TILE, 6)
    }
    if (gone.length > 0) data.objects = data.objects.filter((o) => !gone.includes(o))
  }

  private drawBridges(ctx: CanvasRenderingContext2D): void {
    for (const [bridge, since] of this.bridges) {
      for (let i = 0; i < bridge.w * bridge.h; i++) {
        const col = i % bridge.w
        const row = Math.floor(i / bridge.w)
        const age = (this.time - since) * 6 - Math.max(col, row)
        if (age <= 0) continue
        const grow = Math.min(1, age)
        const x = (bridge.x + col) * TILE
        const y = (bridge.y + row) * TILE + (1 - grow) * 18
        ctx.globalAlpha = grow
        ctx.fillStyle = '#b98a4e'
        ctx.fillRect(x, y, TILE, TILE)
        ctx.fillStyle = '#f0cf8c'
        if (bridge.w >= bridge.h) for (let p = 0; p < 4; p++) ctx.fillRect(x + p * 8 + 1, y + 1, 6, TILE - 2)
        else for (let p = 0; p < 4; p++) ctx.fillRect(x + 1, y + p * 8 + 1, TILE - 2, 6)
      }
    }
    ctx.globalAlpha = 1
  }

  private hurt(amount: number, from: Vec2): void {
    if (!this.player.knock(from)) return
    this.pendingShake = { strength: 5, seconds: 0.3 }
    audio.effect('hit')
    this.particles.emit('spark', this.player.feet.x, this.player.feet.y - 16, 10)
    this.drain(amount)
  }

  private drain(amount: number): void {
    const store = useGameStore.getState()
    store.changeEnergy(-amount * tuning().world.hurt)
    if (useGameStore.getState().progress.energy > 0) return
    // Sin energía se vuelve a la última entrada, sin perder progreso.
    const spawn = this.rules?.checkpoint?.() ?? this.map.data.spawn
    this.player.placeAt({ x: (spawn.x + 0.5) * TILE, y: (spawn.y + 0.7) * TILE }, this.map)
    store.changeEnergy(60)
    store.notify(lore.ui.exhausted)
  }

  private searchClues(dt: number): void {
    const torch = this.torch()
    for (const object of this.map.data.objects) {
      if (!object.hidden) continue
      const at = { x: (object.x + 0.5) * TILE, y: (object.y + 0.6) * TILE }
      if (illuminates(torch, at) && Math.sin(this.time * 40) > 0.6) this.particles.emit('spark', at.x, at.y, 1)
      if (!this.reveal.update(object.id, at, torch, dt)) continue
      object.hidden = false
      const store = useGameStore.getState()
      store.decide(`revelado/${object.id}`, 'si')
      store.notify(lore.ui.revealed)
      this.particles.emit('glint', at.x, at.y, 16)
    }
  }

  private torch(): Light {
    const { x, y } = this.player.feet
    return {
      // El haz nace delante del cuerpo para no aclarar el pelo.
      x: x + Math.cos(this.torchAngle) * 12, y: y - 14 + Math.sin(this.torchAngle) * 16, radius: 180,
      tint: '255,232,190', intensity: 0.9, glow: 0.18, cone: { angle: this.torchAngle, spread: 1.25 },
    }
  }

  private rest(dt: number): void {
    this.restTimer += dt
    if (this.restTimer < 1) return
    this.restTimer = 0
    useGameStore.getState().changeEnergy(3)
  }

  private gather(): void {
    const { x, y } = this.player.feet
    this.pickups = this.pickups.filter((pickup) => {
      const px = (pickup.x + 0.5) * TILE
      const py = (pickup.y + 0.6) * TILE
      if (Math.hypot(px - x, py - y) > 20) return true
      useGameStore.getState().collect(`${this.map.data.id}/${pickup.id}`, pickup.loot)
      this.particles.emit('glint', px, py - 6, 10)
      return false
    })
  }

  /** Objeto interactivo más cercano al alcance de la mano. */
  private nearby(): MapObject | undefined {
    const { x, y } = this.player.feet
    let best: MapObject | undefined
    let distance = 56
    for (const object of this.map.data.objects) {
      if (!object.action || object.hidden) continue
      const d = Math.hypot((object.x + 0.5) * TILE - x, (object.y + 0.75) * TILE - y)
      if (d < distance) {
        best = object
        distance = d
      }
    }
    return best
  }

  private drawHint(ctx: CanvasRenderingContext2D, target: MapObject): void {
    const tall = target.kind === 'heart' || target.kind === 'boss' || target.kind === 'screen' || target.kind === 'organ' ? 82 : target.kind === 'portal' ? 68 : target.kind === 'machine' || target.kind === 'board' ? 58 : 46
    const x = Math.round((target.x + 0.5) * TILE)
    const y = Math.round((target.y + 1) * TILE - tall + Math.sin(this.time * 4) * 2)
    ctx.fillStyle = '#f3f0ff'
    ctx.fillRect(x - 8, y - 8, 16, 15)
    ctx.fillRect(x - 2, y + 7, 4, 3)
    // La E se dibuja con píxeles para que conserve la nitidez del mundo.
    ctx.fillStyle = '#10152b'
    ctx.fillRect(x - 3, y - 5, 2, 9)
    for (const row of [-5, -1, 3]) ctx.fillRect(x - 3, y + row, 6, 1.5)
  }

  private lights(): Light[] {
    const { x, y } = this.player.feet
    return [
      { x, y: y - 16, radius: 62, tint: WARM, intensity: 0.75, glow: 0.05 },
      this.torch(),
      ...this.lamps.map((lamp, i) => ({
        ...lamp, y: lamp.y + 14, radius: 118 + Math.sin(this.time * 7 + i * 2) * 1.5, tint: WARM, intensity: 0.95,
      })),
      ...(this.rules?.lights?.() ?? []),
      ...this.windows.map((w) => ({ ...w, radius: 62, tint: WARM, intensity: 0.75, glow: 0.2 })),
      ...this.portals.map((p) => ({ ...p, radius: 88 + Math.sin(this.time * 2) * 4, tint: '255,170,120', intensity: 0.9 })),
      ...this.pickups.map((p) => ({ x: (p.x + 0.5) * TILE, y: (p.y + 0.4) * TILE, radius: 26, tint: '255,214,130', intensity: 0.7, glow: 0.1 })),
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
