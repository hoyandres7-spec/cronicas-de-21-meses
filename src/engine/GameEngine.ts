import { buildBiome } from '../biomes'
import { Autosave } from '../store/autosave'
import { useGameStore, worldActive } from '../store/gameStore'
import { Camera } from './Camera'
import { FixedStep } from './FixedStep'
import { Input } from './Input'
import { MapScene } from './MapScene'
import { PostProcessor } from './PostProcess'
import type { Scene } from './Scene'
import { Viewport } from './Viewport'

export class GameEngine {
  readonly camera = new Camera()
  private readonly ctx: CanvasRenderingContext2D
  private readonly viewport: Viewport
  private readonly post: PostProcessor
  private readonly clock = new FixedStep()
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private readonly input = new Input(() => worldActive(useGameStore.getState()))
  private scene: Scene = new MapScene(buildBiome('campus'))
  private readonly autosave = new Autosave(() => {
    const { biome } = useGameStore.getState().progress
    return this.scene.biome === biome ? this.scene.position : null
  })
  private session = useGameStore.getState().session
  private frame: number | null = null
  private last = 0
  private lastRenderKey = ''
  private dirtyFrame = true

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) throw new Error('Canvas 2D no disponible')
    this.ctx = ctx
    this.viewport = new Viewport(canvas)
    this.post = new PostProcessor(canvas)
    this.fitView(this.maxDpr())
    this.setScene(this.scene)
  }

  setScene(scene: Scene): void {
    this.scene = scene
    this.camera.world = scene.world
    this.camera.snapTo(scene.focus)
    this.dirtyFrame = true
  }

  start(): void {
    if (this.frame !== null) return
    this.post.attach()
    this.input.attach()
    this.autosave.attach()
    document.addEventListener('visibilitychange', this.onVisibility)
    this.resetClock()
    this.dirtyFrame = true
    this.frame = requestAnimationFrame(this.tick)
  }

  stop(): void {
    if (this.frame === null) return
    cancelAnimationFrame(this.frame)
    this.frame = null
    this.post.detach()
    this.input.detach()
    this.autosave.detach()
    document.removeEventListener('visibilitychange', this.onVisibility)
  }

  private readonly onVisibility = (): void => {
    this.input.clear()
    if (document.hidden) this.autosave.flush()
    else this.dirtyFrame = true
    this.resetClock()
  }

  private resetClock(): void {
    this.last = performance.now()
    this.clock.reset()
  }

  private maxDpr(): number {
    return useGameStore.getState().graphicsQuality === 'medium' ? 1 : 2
  }

  private isReducedMotion(): boolean {
    return this.reducedMotion.matches || useGameStore.getState().reducedMotion
  }

  private fitView(maxDpr: number): boolean {
    const resized = this.viewport.resize(maxDpr)
    if (resized) {
      this.camera.view = this.viewport.view
      this.dirtyFrame = true
    }
    return resized
  }

  private readonly tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick)
    const delta = (now - this.last) / 1000
    this.last = now
    const store = useGameStore.getState()
    const {
      state,
      paused,
      panel,
      transit,
      shakeIntensity,
      lowPower,
      graphicsQuality,
      climate,
      session,
      progress,
    } = store
    const reduceMotion = this.isReducedMotion()
    const isMedium = graphicsQuality === 'medium'

    if (session !== this.session || (state !== 'MENU' && progress.biome !== this.scene.biome)) {
      this.session = session
      this.setScene(new MapScene(buildBiome(progress.biome), progress.position, transit?.from ?? null))
      if (state !== 'MENU' && !reduceMotion) this.camera.pulseZoom(1.08, 2.4)
    }

    const active = worldActive(store)
    this.camera.shakeScale = reduceMotion ? 0 : shakeIntensity
    this.scene.reducedMotion = reduceMotion
    this.scene.liteEffects = isMedium
    this.scene.particles.density = reduceMotion ? 0.25 : isMedium ? 0.55 : 1
    this.post.setBloomDivisor(isMedium ? 8 : 4)
    this.post.setEnabled(!lowPower)

    const resized = this.fitView(isMedium ? 1 : 2)
    if (!active) this.input.clear()

    // En el menú el mundo sigue vivo de fondo.
    const live = active || state === 'MENU'
    if (live) this.clock.advance(delta, this.step)

    // Cuando el mundo está pausado o tapado por otro modo, evita redibujar 60 veces por segundo.
    const renderKey = `${state}|${paused}|${panel ?? ''}|${climate ?? ''}|${lowPower}|${graphicsQuality}|${reduceMotion}|${session}|${progress.biome}|${transit?.arrived ?? 'n'}`
    if (live || resized || this.dirtyFrame || renderKey !== this.lastRenderKey) {
      this.lastRenderKey = renderKey
      this.dirtyFrame = false
      this.render(climate, Math.min(Math.max(delta, 0), 0.05), reduceMotion)
    }
  }

  private readonly step = (dt: number): void => {
    const playing = useGameStore.getState().state === 'EXPLORING'
    if (playing) this.autosave.tick(dt)
    this.scene.update(dt, playing ? this.input : null, this.camera, this.viewport.view)
    this.input.endStep()
    const shake = this.scene.pendingShake
    if (shake) this.camera.shake(shake.strength, shake.seconds)
    this.scene.pendingShake = null
    if (this.scene.pendingZoom) {
      if (!this.isReducedMotion()) this.camera.pulseZoom(this.scene.pendingZoom, 1.8)
      this.scene.pendingZoom = null
    }
    this.camera.update(this.scene.focus, dt)
  }

  private render(climate: 'frio' | 'calor' | null, dt: number, reduceMotion: boolean): void {
    const { ctx } = this
    const { scale, view } = this.viewport
    const position = this.camera.renderPosition(scale)
    const zoom = reduceMotion ? 1 : this.camera.zoom
    const effective = scale * zoom
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#10152b'
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.imageSmoothingEnabled = false
    const tx = zoom === 1
      ? -position.x * scale
      : ctx.canvas.width / 2 + (-position.x - view.w / 2) * effective
    const ty = zoom === 1
      ? -position.y * scale
      : ctx.canvas.height / 2 + (-position.y - view.h / 2) * effective
    ctx.setTransform(effective, 0, 0, effective, Math.round(tx), Math.round(ty))
    this.scene.render(ctx, position, view)
    this.post.render(this.scene.biome, climate, dt)
  }
}
