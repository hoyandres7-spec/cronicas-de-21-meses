import { buildBiome } from '../biomes'
import { Autosave } from '../store/autosave'
import { useGameStore, worldActive } from '../store/gameStore'
import { Camera } from './Camera'
import { FixedStep } from './FixedStep'
import { Input } from './Input'
import { MapScene } from './MapScene'
import type { Scene } from './Scene'
import { Viewport } from './Viewport'

export class GameEngine {
  readonly camera = new Camera()
  private readonly ctx: CanvasRenderingContext2D
  private readonly viewport: Viewport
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

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) throw new Error('Canvas 2D no disponible')
    this.ctx = ctx
    this.viewport = new Viewport(canvas)
    this.fitView()
    this.setScene(this.scene)
  }

  setScene(scene: Scene): void {
    this.scene = scene
    this.camera.world = scene.world
    this.camera.snapTo(scene.focus)
  }

  start(): void {
    if (this.frame !== null) return
    this.input.attach()
    this.autosave.attach()
    document.addEventListener('visibilitychange', this.onVisibility)
    this.resetClock()
    this.frame = requestAnimationFrame(this.tick)
  }

  stop(): void {
    if (this.frame === null) return
    cancelAnimationFrame(this.frame)
    this.frame = null
    this.input.detach()
    this.autosave.detach()
    document.removeEventListener('visibilitychange', this.onVisibility)
  }

  private readonly onVisibility = (): void => {
    this.input.clear()
    if (document.hidden) this.autosave.flush()
    this.resetClock()
  }

  private resetClock(): void {
    this.last = performance.now()
    this.clock.reset()
  }

  private fitView(): void {
    if (this.viewport.resize()) this.camera.view = this.viewport.view
  }

  private readonly tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick)
    const delta = (now - this.last) / 1000
    this.last = now
    const store = useGameStore.getState()
    const { state, shakeIntensity, session, progress } = store
    if (session !== this.session || (state !== 'MENU' && progress.biome !== this.scene.biome)) {
      this.session = session
      this.setScene(new MapScene(buildBiome(progress.biome), progress.position, store.transit?.from ?? null))
    }
    const active = worldActive(store)
    this.camera.shakeScale = this.reducedMotion.matches ? 0 : shakeIntensity
    this.scene.particles.density = this.reducedMotion.matches ? 0.25 : 1
    this.fitView()
    if (!active) this.input.clear()
    // En el menú el mundo sigue vivo de fondo.
    if (active || state === 'MENU') this.clock.advance(delta, this.step)
    this.render()
  }

  private readonly step = (dt: number): void => {
    const playing = useGameStore.getState().state === 'EXPLORING'
    if (playing) this.autosave.tick(dt)
    this.scene.update(dt, playing ? this.input : null, this.camera, this.viewport.view)
    this.input.endStep()
    const shake = this.scene.pendingShake
    if (shake) this.camera.shake(shake.strength, shake.seconds)
    this.scene.pendingShake = null
    this.camera.update(this.scene.focus, dt)
  }

  private render(): void {
    const { ctx } = this
    const { scale, view } = this.viewport
    const position = this.camera.renderPosition(scale)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#10152b'
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.imageSmoothingEnabled = false
    ctx.setTransform(scale, 0, 0, scale, Math.round(-position.x * scale), Math.round(-position.y * scale))
    this.scene.render(ctx, position, view)
  }
}
