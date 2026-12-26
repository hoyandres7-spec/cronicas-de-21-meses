import { buildGarden } from '../biomes/garden'
import { useGameStore } from '../store/gameStore'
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
  private readonly input = new Input(() => {
    const { state, paused } = useGameStore.getState()
    return state === 'EXPLORING' && !paused
  })
  private scene: Scene = new MapScene(buildGarden())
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
    document.addEventListener('visibilitychange', this.onVisibility)
    this.resetClock()
    this.frame = requestAnimationFrame(this.tick)
  }

  stop(): void {
    if (this.frame === null) return
    cancelAnimationFrame(this.frame)
    this.frame = null
    this.input.detach()
    document.removeEventListener('visibilitychange', this.onVisibility)
  }

  private readonly onVisibility = (): void => {
    this.input.clear()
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
    const { state, paused, shakeIntensity } = useGameStore.getState()
    this.camera.shakeScale = this.reducedMotion.matches ? 0 : shakeIntensity
    this.scene.particles.density = this.reducedMotion.matches ? 0.25 : 1
    this.fitView()
    if (state !== 'EXPLORING' || paused) this.input.clear()
    if (!paused) this.clock.advance(delta, this.step)
    this.render()
  }

  private readonly step = (dt: number): void => {
    this.scene.update(dt, useGameStore.getState().state === 'EXPLORING' ? this.input : null, this.camera, this.viewport.view)
    this.input.endStep()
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
