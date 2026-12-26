import { useGameStore } from '../store/gameStore'
import { Camera } from './Camera'
import { FixedStep } from './FixedStep'
import { NightGardenScene } from './NightGardenScene'
import type { Scene } from './Scene'
import { Viewport } from './Viewport'

export class GameEngine {
  readonly camera = new Camera()
  private readonly ctx: CanvasRenderingContext2D
  private readonly viewport: Viewport
  private readonly clock = new FixedStep()
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  private scene: Scene = new NightGardenScene()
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
    document.addEventListener('visibilitychange', this.onVisibility)
    this.resetClock()
    this.frame = requestAnimationFrame(this.tick)
  }

  stop(): void {
    if (this.frame === null) return
    cancelAnimationFrame(this.frame)
    this.frame = null
    document.removeEventListener('visibilitychange', this.onVisibility)
  }

  private readonly onVisibility = () => this.resetClock()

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
    const { paused, shakeIntensity } = useGameStore.getState()
    this.camera.shakeScale = this.reducedMotion.matches ? 0 : shakeIntensity
    this.fitView()
    if (!paused) this.clock.advance(delta, this.step)
    this.render()
  }

  private readonly step = (dt: number): void => {
    this.scene.update(dt, this.camera)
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
