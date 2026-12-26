import type { Size, Vec2 } from '../types/game'

const clampAxis = (value: number, view: number, world: number): number =>
  world <= view ? (world - view) / 2 : Math.min(Math.max(value, 0), world - view)

/** Cámara 2D. `x` e `y` son la esquina superior izquierda visible. */
export class Camera {
  x = 0
  y = 0
  view: Size = { w: 640, h: 360 }
  world: Size = { w: 640, h: 360 }
  /** Rapidez del seguimiento, en 1/s. */
  stiffness = 5
  /** Multiplicador global del temblor, de 0 a 1. */
  shakeScale = 1
  /** Escala temporal de cámara para transiciones y revelaciones (1 = normal). */
  zoom = 1
  private zoomTarget = 1
  private zoomSpeed = 2.6
  private shakeStrength = 0
  private shakeDuration = 0
  private shakeLeft = 0

  private goal(target: Vec2): Vec2 {
    return {
      x: clampAxis(target.x - this.view.w / 2, this.view.w, this.world.w),
      y: clampAxis(target.y - this.view.h / 2, this.view.h, this.world.h),
    }
  }

  snapTo(target: Vec2): void {
    Object.assign(this, this.goal(target))
  }

  /** Inicia un zoom suave que vuelve exponencialmente a 1. */
  pulseZoom(from: number, speed = 2.6): void {
    this.zoom = Math.max(0.85, Math.min(1.3, from))
    this.zoomTarget = 1
    this.zoomSpeed = Math.max(0.5, speed)
  }

  update(target: Vec2, dt: number): void {
    const goal = this.goal(target)
    const t = 1 - Math.exp(-this.stiffness * dt)
    this.x += (goal.x - this.x) * t
    this.y += (goal.y - this.y) * t
    const zt = 1 - Math.exp(-this.zoomSpeed * dt)
    this.zoom += (this.zoomTarget - this.zoom) * zt
    if (Math.abs(this.zoomTarget - this.zoom) < 0.001) this.zoom = this.zoomTarget
    this.shakeLeft = Math.max(0, this.shakeLeft - dt)
  }

  /** `strength` en píxeles de mundo y `duration` en segundos. */
  shake(strength: number, duration: number): void {
    if (duration <= 0 || strength < this.currentShake()) return
    this.shakeStrength = strength
    this.shakeDuration = duration
    this.shakeLeft = duration
  }

  currentShake(): number {
    return this.shakeLeft > 0 ? this.shakeStrength * (this.shakeLeft / this.shakeDuration) ** 2 : 0
  }

  /** Posición de render, con temblor y ajustada al píxel físico. */
  renderPosition(scale: number): Vec2 {
    const power = this.currentShake() * this.shakeScale
    const t = this.shakeLeft * 60
    const snap = (value: number) => Math.round(value * scale) / scale
    return {
      x: snap(this.x + Math.sin(t * 1.7) * power),
      y: snap(this.y + Math.cos(t * 2.3) * power),
    }
  }
}
