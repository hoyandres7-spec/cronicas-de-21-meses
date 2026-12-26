import type { Size } from '../types/game'

const TARGET_HEIGHT = 360
const TARGET_WIDTH = 480

/** Escala entera de mundo a píxel físico: mantiene nítido el dibujo. */
export function pixelScale(width: number, height: number): number {
  return Math.max(1, Math.round(Math.min(height / TARGET_HEIGHT, width / TARGET_WIDTH)))
}

export class Viewport {
  scale = 1
  view: Size = { w: 640, h: 360 }
  private pixels: Size = { w: 0, h: 0 }
  private readonly canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
  }

  /** Ajusta el lienzo a su caja CSS; devuelve si hubo cambios. */
  resize(maxDpr = 2): boolean {
    const dpr = Math.min(window.devicePixelRatio || 1, Math.max(1, maxDpr))
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr))
    const h = Math.max(1, Math.round(this.canvas.clientHeight * dpr))
    if (this.canvas.width !== w) this.canvas.width = w
    if (this.canvas.height !== h) this.canvas.height = h
    // Se compara con el estado propio: otro motor pudo haber medido ya este lienzo.
    if (this.pixels.w === w && this.pixels.h === h) return false
    this.pixels = { w, h }
    this.scale = pixelScale(w, h)
    this.view = { w: w / this.scale, h: h / this.scale }
    return true
  }
}
