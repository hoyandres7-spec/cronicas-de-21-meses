import type { BiomeId } from '../store/save'
import type { Size, Vec2 } from '../types/game'
import { audio } from '../audio/AudioManager'
import { proximityFromDistance } from '../audio/music'
import { stepSurfaceFor } from '../audio/sfx'
import { lore } from '../data/lore'
import { createRules } from '../biomes/createRules'
import type { BiomeRules } from '../biomes/rules'
import { type Theme, THEMES } from '../biomes/themes'
import { tuning, useGameStore } from '../store/gameStore'
import { buffs } from '../store/items'
import type { Input } from './Input'
import { illuminates, Lighting, type Light } from './Lighting'
import { Particles } from './Particles'
import { type Facing, GHOST_LIFE, Player, WALK_SPEED } from './Player'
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
const LOOK_MAX_X = 26
const LOOK_MAX_Y = 18
const LOOK_SMOOTH = 3.8
const MAX_FOOTPRINTS = 48

type FootSurface = 'snow' | 'earth' | 'mud'

interface Footprint extends Vec2 {
  life: number
  total: number
  angle: number
  surface: FootSurface
}

interface Firefly { x: number; y: number; phase: number }

export interface Revelation {
  x: number
  y: number
  born: number
  duration: number
  radius: number
  color: string
  softColor: string
}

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
  /** Zoom suave pedido al desbloquear un puente o el árbol del Santuario. */
  pendingZoom: number | null = null
  /** Preferencia efectiva de movimiento reducido propagada por el motor. */
  reducedMotion = false
  /** Calidad gráfica media: aligera la iluminación sin desactivar la anticipación de cámara. */
  liteEffects = false
  private readonly reveal = new Reveal()
  private readonly bridges = new Map<Bridge, number>()
  private readonly revelations: Revelation[] = []
  private readonly footprints: Footprint[] = []
  private lookAhead: Vec2 = { x: 0, y: 0 }
  private lastMoveDir: Vec2 = { x: 0, y: 1 }
  private wasMoving = false
  private stopDustCooldown = 0
  private footSide = 1
  private seenDecisions: Readonly<Record<string, string>> | null = null
  private heartWasLit = false
  private lastProximity = -1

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
      shake: (strength, seconds) => this.requestShake(strength, seconds),
    })
    // Las reglas ya fijaron qué suelo es sólido y si el árbol del Santuario está encendido.
    this.heartWasLit = data.objects.some((o) => o.kind === 'heart' && o.lit)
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
    return { x: x + this.lookAhead.x, y: y - 16 + this.lookAhead.y }
  }

  get activeFootprints(): number {
    return this.footprints.length
  }

  update(dt: number, input: Input | null, view: Vec2, size: Size): void {
    this.time += dt
    this.stopDustCooldown = Math.max(0, this.stopDustCooldown - dt)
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
    this.checkHeartReveal()
    player.canDash = store.progress.energy >= DASH_COST
    const wasDashing = player.dashing
    const paces = Math.floor(player.stride / Math.PI)
    player.update(dt, this.map, input ? {
      direction: input.direction(), dash: input.wasPressed('dash'), interact: input.wasPressed('interact'),
    } : STILL)
    const isMoving = player.pose === 'walk' || player.dashing
    const velocity = player.vel
    const speed = Math.hypot(velocity.x, velocity.y)
    if (speed > 8) this.lastMoveDir = { x: velocity.x / speed, y: velocity.y / speed }

    // Polvo/nieve al arrancar, pisar y frenar (sin tocar estado React).
    const surface = this.groundSurfaceAt(player.feet)
    if (player.pose === 'walk' && Math.floor(player.stride / Math.PI) !== paces) {
      const tile = this.map.data.ground[this.map.index(Math.floor(player.feet.x / TILE), Math.floor((player.feet.y - 4) / TILE))]
      audio.effect('step', stepSurfaceFor(this.biome, tile, useGameStore.getState().climate))
      this.stampFootprint(player.feet, surface)
      this.emitPuff(player.feet.x, player.feet.y - 1, surface, 1)
    }
    if (player.pose === 'walk' && !this.wasMoving && !player.dashing) {
      this.emitPuff(player.feet.x - this.lastMoveDir.x * 4, player.feet.y - 1, surface, 3)
    } else if (!isMoving && this.wasMoving && this.stopDustCooldown <= 0) {
      this.emitPuff(player.feet.x + this.lastMoveDir.x * 3, player.feet.y - 1, surface, 4)
      this.stopDustCooldown = 0.22
    }
    this.wasMoving = isMoving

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
      this.emitPuff(player.feet.x, player.feet.y - 1, surface, 4)
      this.stampFootprint(player.feet, surface)
      this.requestShake(2.2, 0.14)
      audio.effect('dash')
      store.changeEnergy(-DASH_COST)
    }
    if (input) this.gather()

    // Anticipación suave de cámara hacia la dirección de desplazamiento.
    const reduced = this.reducedMotion || (!this.liteEffects && particles.density < 1)
    const norm = speed > 0 ? Math.min(1, speed / WALK_SPEED) : 0
    const goalX = reduced ? 0 : this.lastMoveDir.x * norm * LOOK_MAX_X
    const goalY = reduced ? 0 : this.lastMoveDir.y * norm * LOOK_MAX_Y
    const lookT = 1 - Math.exp(-LOOK_SMOOTH * dt)
    this.lookAhead.x += (goalX - this.lookAhead.x) * lookT
    this.lookAhead.y += (goalY - this.lookAhead.y) * lookT
    if (Math.abs(this.lookAhead.x) < 0.05 && goalX === 0) this.lookAhead.x = 0
    if (Math.abs(this.lookAhead.y) < 0.05 && goalY === 0) this.lookAhead.y = 0

    for (let i = this.footprints.length - 1; i >= 0; i--) {
      const fp = this.footprints[i]
      if (!fp) continue
      fp.life -= dt
      if (fp.life <= 0) this.footprints.splice(i, 1)
    }

    // La linterna gira por el camino más corto hacia donde mira Vanesa.
    const turn = FACING_ANGLE[player.facing] - this.torchAngle
    this.torchAngle += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-12 * dt))

    if (input) {
      this.searchClues(dt)
      this.updateMusicProximity()
    }
    particles.ambientPreset(this.theme.atmosphere.weather, dt, view, size)
    particles.update(dt)
  }

  render(ctx: CanvasRenderingContext2D, view: Vec2, size: Size): void {
    const { player } = this
    const { x, y } = player.feet
    const { theme, renderer } = this
    renderer.drawGround(ctx, view, size)
    this.drawBridges(ctx)
    this.rules?.drawGround?.(ctx)
    this.drawFootprints(ctx)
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

    this.lighting.render(ctx, view, size, theme.atmosphere, this.lights(), {
      time: this.time,
      climate: useGameStore.getState().climate,
      biome: this.biome,
      reducedMotion: this.reducedMotion || (!this.liteEffects && this.particles.density < 1),
      liteEffects: this.liteEffects,
    })
    this.drawRevelations(ctx)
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

  get activeRevelations(): number {
    return this.revelations.length
  }

  /** Retira los obstáculos cuya decisión ya se tomó y dispara efectos de revelación. */
  private openGates(decisions: Readonly<Record<string, string>>): void {
    if (decisions === this.seenDecisions) return
    const prev = this.seenDecisions
    const first = prev === null
    this.seenDecisions = decisions
    const { data } = this.map
    for (const bridge of data.bridges) {
      if (!(bridge.when in decisions) || this.bridges.has(bridge)) continue
      // Los puentes ya ganados aparecen completos al entrar.
      this.bridges.set(bridge, first ? -99 : this.time)
      for (let y = bridge.y; y < bridge.y + bridge.h; y++) {
        for (let x = bridge.x; x < bridge.x + bridge.w; x++) data.collision[this.map.index(x, y)] = 0
      }
      if (!first) {
        this.triggerReveal(
          (bridge.x + bridge.w / 2) * TILE,
          (bridge.y + bridge.h / 2) * TILE,
          '#f4c66a',
          'rgba(244,198,106,0.32)',
          152,
          1.04,
        )
      }
    }
    const gone = data.objects.filter((o) => o.goneWith !== undefined && o.goneWith in decisions)
    for (const object of gone) {
      data.collision[this.map.index(object.x, object.y)] = 0
      this.particles.emit('glint', (object.x + 0.5) * TILE, (object.y + 0.5) * TILE, 6)
    }
    if (gone.length > 0) {
      if (!first) {
        const cx = gone.reduce((sum, o) => sum + (o.x + 0.5) * TILE, 0) / gone.length
        const cy = gone.reduce((sum, o) => sum + (o.y + 0.5) * TILE, 0) / gone.length
        this.triggerReveal(cx, cy, '#ffe399', 'rgba(244,198,106,0.28)', 136, 1.03)
      }
      data.objects = data.objects.filter((o) => !gone.includes(o))
    }
    if (!first && prev) {
      // Puente del Campus: abre el portal norte hacia la Frutería.
      if (!('puente/fruteria' in prev) && 'puente/fruteria' in decisions) {
        const portal = data.objects.find((o) => o.action?.type === 'travel' && o.action.needs === 'puente/fruteria')
        if (portal) {
          this.triggerReveal(
            (portal.x + 0.5) * TILE,
            (portal.y + 0.4) * TILE,
            '#ffe89a',
            'rgba(255,220,130,0.36)',
            176,
            1.05,
          )
        }
      }
      // Árbol del Santuario: al encender la última luz.
      if (!('santuario/encendido' in prev) && 'santuario/encendido' in decisions) {
        const heart = data.objects.find((o) => o.kind === 'heart')
        if (heart) {
          this.heartWasLit = true
          this.triggerReveal(
            (heart.x + 0.5) * TILE,
            (heart.y - 0.6) * TILE,
            '#e8fff0',
            'rgba(182,240,206,0.38)',
            215,
            1.06,
          )
        }
      }
    }
  }

  private checkHeartReveal(): void {
    const heart = this.map.data.objects.find((o) => o.kind === 'heart')
    const lit = Boolean(heart?.lit)
    if (lit && !this.heartWasLit && heart) {
      this.triggerReveal(
        (heart.x + 0.5) * TILE,
        (heart.y - 0.6) * TILE,
        '#e8fff0',
        'rgba(182,240,206,0.38)',
        215,
        1.06,
      )
    }
    this.heartWasLit = lit
  }

  private requestShake(strength: number, seconds: number): void {
    if (!this.pendingShake || strength >= this.pendingShake.strength) {
      this.pendingShake = { strength, seconds }
    }
  }

  private groundSurfaceAt(feet: Vec2): FootSurface | null {
    const col = Math.floor(feet.x / TILE)
    const row = Math.floor(feet.y / TILE)
    const { data } = this.map
    if (col < 0 || row < 0 || col >= data.cols || row >= data.rows) return null
    const tile = data.ground[this.map.index(col, row)]
    if (tile === 'water' || tile === 'void' || tile === 'plaza') return null
    // No deja huellas sobre puentes ni hielo sólido.
    for (const bridge of this.bridges.keys()) {
      if (col >= bridge.x && col < bridge.x + bridge.w && row >= bridge.y && row < bridge.y + bridge.h) return null
    }
    if (data.objects.some((o) => o.kind === 'ice' && o.x === col && o.y === row)) return null
    const climate = useGameStore.getState().climate
    if (this.biome === 'clima' && climate !== 'calor') return 'snow'
    if (tile === 'mud') return 'mud'
    if (tile === 'path') return 'earth'
    if (tile === 'grass' && (this.biome === 'fruteria' || (this.biome === 'clima' && climate === 'calor'))) return 'earth'
    return null
  }

  private stampFootprint(feet: Vec2, surface: FootSurface | null): void {
    if (!surface) return
    const angle = Math.atan2(this.lastMoveDir.y, this.lastMoveDir.x)
    const perpX = -Math.sin(angle) * 3.1 * this.footSide
    const perpY = Math.cos(angle) * 3.1 * this.footSide
    this.footSide = -this.footSide
    if (this.footprints.length >= MAX_FOOTPRINTS) this.footprints.shift()
    const total = surface === 'snow' ? 5.5 : 3.8
    this.footprints.push({
      x: feet.x + perpX,
      y: feet.y - 1 + perpY,
      life: total,
      total,
      angle,
      surface,
    })
  }

  private emitPuff(x: number, y: number, surface: FootSurface | null, baseCount: number): void {
    const density = this.particles.density
    if (density <= 0) return
    const amount = density < 1 ? Math.max(1, Math.round(baseCount * density)) : baseCount
    this.particles.emit(surface === 'snow' ? 'snow' : 'dust', x, y, amount)
  }

  private drawFootprints(ctx: CanvasRenderingContext2D): void {
    if (this.footprints.length === 0) return
    ctx.save()
    for (const fp of this.footprints) {
      const fade = Math.max(0, Math.min(1, fp.life / fp.total))
      ctx.save()
      ctx.translate(fp.x, fp.y)
      ctx.rotate(fp.angle)
      if (fp.surface === 'snow') {
        ctx.globalAlpha = fade * 0.34
        ctx.fillStyle = '#f2fbff'
        ctx.beginPath()
        ctx.ellipse(0, 0.7, 3.1, 2.0, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = fade * 0.48
        ctx.fillStyle = '#486c92'
      } else if (fp.surface === 'mud') {
        ctx.globalAlpha = fade * 0.32
        ctx.fillStyle = '#2d2116'
      } else {
        ctx.globalAlpha = fade * 0.36
        ctx.fillStyle = '#5a3a20'
      }
      ctx.beginPath()
      ctx.ellipse(0, 0, 2.6, 1.55, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    ctx.restore()
  }

  private triggerReveal(
    x: number,
    y: number,
    color: string,
    softColor: string,
    radius: number,
    zoom: number,
  ): void {
    this.revelations.push({ x, y, born: this.time, duration: 1.9, radius, color, softColor })
    this.particles.emit('glint', x, y, 22)
    this.particles.emit('goldSpark', x, y + 8, 18)
    this.requestShake(2.5, 0.42)
    this.pendingZoom = zoom
  }

  private drawRevelations(ctx: CanvasRenderingContext2D): void {
    if (this.revelations.length === 0) return
    const reduced = this.particles.density < 1
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let i = this.revelations.length - 1; i >= 0; i--) {
      const rev = this.revelations[i]
      if (!rev) continue
      const age = (this.time - rev.born) / rev.duration
      if (age >= 1) {
        this.revelations.splice(i, 1)
        continue
      }
      const ease = 1 - (1 - age) ** 3
      const fade = Math.sin(age * Math.PI) * (1 - age * 0.25)
      const r = rev.radius * (reduced ? 0.85 : 0.22 + ease * 0.82)

      // Halo radial expansivo sobre la escena iluminada.
      const glow = ctx.createRadialGradient(rev.x, rev.y, 0, rev.x, rev.y, r)
      glow.addColorStop(0, rev.softColor)
      glow.addColorStop(0.55, rev.softColor.replace(/[\d.]+\)$/, `${(fade * 0.28).toFixed(3)})`))
      glow.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.globalAlpha = fade
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(rev.x, rev.y, r, 0, Math.PI * 2)
      ctx.fill()

      if (reduced) continue

      // Pilar vertical de luz celestial al desbloquear.
      const pillarW = Math.max(12, r * 0.34 * (1 - age * 0.4))
      const pillarH = 190 + ease * 90
      const pillar = ctx.createLinearGradient(0, rev.y + 18, 0, rev.y - pillarH)
      pillar.addColorStop(0, rev.softColor)
      pillar.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.globalAlpha = fade * 0.72
      ctx.fillStyle = pillar
      ctx.fillRect(rev.x - pillarW / 2, rev.y - pillarH, pillarW, pillarH + 18)

      // Dos anillos concéntricos de revelación.
      ctx.strokeStyle = rev.color
      ctx.globalAlpha = (1 - age) * 0.85
      ctx.lineWidth = 2.5 - age * 1.4
      ctx.beginPath()
      ctx.arc(rev.x, rev.y, rev.radius * ease, 0, Math.PI * 2)
      ctx.stroke()

      if (age > 0.14) {
        const innerAge = Math.min(1, (age - 0.14) / 0.86)
        ctx.globalAlpha = (1 - innerAge) * 0.65
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(rev.x, rev.y, rev.radius * 0.68 * (1 - (1 - innerAge) ** 3), 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    ctx.restore()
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
        if (age < 2.2) {
          ctx.globalAlpha = Math.max(0, 1 - age / 2.2) * 0.65
          ctx.fillStyle = '#fff3be'
          ctx.fillRect(x, y, TILE, TILE)
        }
      }
    }
    ctx.globalAlpha = 1
  }

  private hurt(amount: number, from: Vec2): void {
    if (!this.player.knock(from)) return
    this.requestShake(5, 0.3)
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
      this.requestShake(2.0, 0.26)
    }
  }

  private torch(): Light {
    const { x, y } = this.player.feet
    return {
      // El haz nace delante del cuerpo para no aclarar el pelo.
      x: x + Math.cos(this.torchAngle) * 12, y: y - 14 + Math.sin(this.torchAngle) * 16, radius: 180,
      tint: '255,232,190', intensity: 0.9, glow: 0.24, cone: { angle: this.torchAngle, spread: 1.25 },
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
      if (pickup.loot.type === 'fragment') {
        this.particles.emit('glint', px, py - 6, 16)
        this.particles.emit('goldSpark', px, py - 4, 12)
        this.requestShake(2.8, 0.22)
      } else {
        this.particles.emit('glint', px, py - 6, 10)
        this.requestShake(1.1, 0.1)
      }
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

  /** Actualiza la capa musical de proximidad hacia el objetivo o fragmento más cercano. */
  private updateMusicProximity(): void {
    const { x, y } = this.player.feet
    let nearest = Infinity
    for (const object of this.map.data.objects) {
      if (!object.action || object.hidden) continue
      const d = Math.hypot((object.x + 0.5) * TILE - x, (object.y + 0.75) * TILE - y)
      if (d < nearest) nearest = d
    }
    for (const pickup of this.pickups) {
      if (pickup.loot.type !== 'fragment') continue
      const d = Math.hypot((pickup.x + 0.5) * TILE - x, (pickup.y + 0.6) * TILE - y)
      if (d < nearest) nearest = d
    }
    const level = proximityFromDistance(nearest)
    const boundary = (level === 0 || level === 1) && level !== this.lastProximity
    if (!boundary && Math.abs(level - this.lastProximity) < 0.04) return
    this.lastProximity = level
    audio.setProximity(level)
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
        ...lamp, y: lamp.y + 14, radius: 118, tint: WARM, intensity: 0.95, glow: 0.34,
        flicker: 0.1, seed: i * 1.7 + lamp.x * 0.03,
      })),
      ...(this.rules?.lights?.() ?? []),
      ...this.windows.map((w) => ({
        ...w, radius: 62, tint: WARM, intensity: 0.75, glow: 0.2,
        flicker: 0.04, seed: w.x * 0.17 + w.y * 0.05,
      })),
      ...this.portals.map((p) => ({
        ...p, radius: 88 + Math.sin(this.time * 2) * 4, tint: '255,170,120', intensity: 0.9,
        flicker: 0.04, seed: p.x * 0.11 + p.y * 0.07,
      })),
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
