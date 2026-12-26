import type { Vec2 } from '../types/game'
import { touch } from './touch'

const KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  interact: ['KeyE'],
  dash: ['ShiftLeft', 'ShiftRight', 'Space'],
  climate: ['KeyQ'],
} as const satisfies Record<string, readonly string[]>

export type Action = keyof typeof KEYS

const GAME_CODES: ReadonlySet<string> = new Set(Object.values(KEYS).flat())

/** Teclado leído por el bucle del juego. Solo captura teclas si `active()` lo permite. */
export class Input {
  private readonly held = new Set<string>()
  private readonly pressed = new Set<string>()
  private readonly active: () => boolean

  constructor(active: () => boolean) {
    this.active = active
  }

  attach(): void {
    window.addEventListener('keydown', this.onDown)
    window.addEventListener('keyup', this.onUp)
    window.addEventListener('blur', this.clear)
  }

  detach(): void {
    window.removeEventListener('keydown', this.onDown)
    window.removeEventListener('keyup', this.onUp)
    window.removeEventListener('blur', this.clear)
    this.clear()
  }

  isDown(action: Action): boolean {
    return KEYS[action].some((code) => this.held.has(code))
  }

  wasPressed(action: Action): boolean {
    if ((action === 'dash' || action === 'interact' || action === 'climate') && touch.pressed.has(action)) return true
    return KEYS[action].some((code) => this.pressed.has(code))
  }

  /** Dirección normalizada: la diagonal no es más rápida. */
  direction(): Vec2 {
    const x = Number(this.isDown('right')) - Number(this.isDown('left'))
    const y = Number(this.isDown('down')) - Number(this.isDown('up'))
    if (x === 0 && y === 0) return touch.direction
    const length = Math.hypot(x, y)
    return { x: x / length, y: y / length }
  }

  /** Descarta las pulsaciones ya atendidas por un paso de física. */
  endStep(): void {
    this.pressed.clear()
    touch.pressed.clear()
  }

  readonly clear = (): void => {
    this.held.clear()
    this.pressed.clear()
    touch.pressed.clear()
  }

  private readonly onDown = (event: KeyboardEvent): void => {
    if (!this.active() || !GAME_CODES.has(event.code) || event.ctrlKey || event.metaKey || event.altKey) return
    event.preventDefault()
    if (!event.repeat) this.pressed.add(event.code)
    this.held.add(event.code)
  }

  private readonly onUp = (event: KeyboardEvent): void => {
    this.held.delete(event.code)
  }
}
