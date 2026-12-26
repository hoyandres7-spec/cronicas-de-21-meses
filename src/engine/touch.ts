import type { Vec2 } from '../types/game'

export type TouchAction = 'dash' | 'interact' | 'climate'

export type HapticPattern = 'stickEngage' | 'interact' | 'dash' | 'climate' | 'pause' | 'denied'

export interface StickOptions {
  /** Radio normalizado (0..1) para activar el movimiento desde reposo. */
  deadZone?: number
  /** Radio normalizado (0..1) para volver al reposo una vez activo (histéresis). */
  releaseZone?: number
  /** Si el mando ya estaba activo en el paso anterior. */
  wasActive?: boolean
}

export interface StickState {
  direction: Vec2
  knob: Vec2
  active: boolean
  /** Intensidad normalizada (0..1) fuera de la zona muerta. */
  strength: number
  /** Sector de 8 direcciones (0 = E, 1 = SE, ..., 7 = NE) o null en reposo. */
  sector: number | null
}

export interface StickBounds {
  width: number
  height: number
  left: number
  right: number
  top: number
  bottom: number
}

export const DEAD_ZONE_RATIO = 0.22
export const RELEASE_ZONE_RATIO = 0.16
export const DEFAULT_STICK_RADIUS = 48
export const STICK_FOLLOW_RATIO = 1.12

export const HAPTIC_PATTERNS: Record<HapticPattern, number | readonly number[]> = {
  stickEngage: 6,
  interact: 14,
  dash: [10, 16, 8],
  climate: [10, 16, 10],
  pause: 8,
  denied: [16, 26, 14],
}

/** Mando táctil: la interfaz escribe aquí y `Input` lo lee en cada paso. */
export const touch: { direction: Vec2; pressed: Set<TouchAction> } = {
  direction: { x: 0, y: 0 },
  pressed: new Set(),
}

const clean = (n: number): number => (Math.abs(n) < 1e-9 ? 0 : n)

/** Convierte el arrastre en una dirección unitaria de 8 rumbos, con zona muerta calibrada. */
export function stickDirection(dx: number, dy: number, radius: number, options?: StickOptions): Vec2 {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(radius) || radius <= 0) {
    return { x: 0, y: 0 }
  }
  const deadZone = Math.max(0, Math.min(0.9, options?.deadZone ?? DEAD_ZONE_RATIO))
  const releaseZone = Math.max(0, Math.min(deadZone, options?.releaseZone ?? RELEASE_ZONE_RATIO))
  const threshold = radius * (options?.wasActive ? releaseZone : deadZone)
  const length = Math.hypot(dx, dy)
  if (length < threshold) return { x: 0, y: 0 }
  // Se ajusta a 8 direcciones para que coincida con el teclado.
  const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4)
  return { x: clean(Math.cos(angle)), y: clean(Math.sin(angle)) }
}

/** Calcula dirección, desplazamiento visual del botón y sector activo con histéresis. */
export function computeStickState(dx: number, dy: number, radius: number, options?: StickOptions): StickState {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(radius) || radius <= 0) {
    return { direction: { x: 0, y: 0 }, knob: { x: 0, y: 0 }, active: false, strength: 0, sector: null }
  }
  const deadZone = Math.max(0, Math.min(0.9, options?.deadZone ?? DEAD_ZONE_RATIO))
  const releaseZone = Math.max(0, Math.min(deadZone, options?.releaseZone ?? RELEASE_ZONE_RATIO))
  const threshold = radius * (options?.wasActive ? releaseZone : deadZone)
  const length = Math.hypot(dx, dy)
  const limit = length > radius ? radius / length : 1
  const knob = { x: clean(dx * limit), y: clean(dy * limit) }

  if (length < threshold) {
    return { direction: { x: 0, y: 0 }, knob, active: false, strength: 0, sector: null }
  }

  const rawSector = Math.round(Math.atan2(dy, dx) / (Math.PI / 4))
  const sector = ((rawSector % 8) + 8) % 8
  const angle = sector * (Math.PI / 4)
  const span = Math.max(1e-6, radius - radius * releaseZone)
  const strength = Math.max(0, Math.min(1, (length - radius * releaseZone) / span))
  return {
    direction: { x: clean(Math.cos(angle)), y: clean(Math.sin(angle)) },
    knob,
    active: true,
    strength,
    sector,
  }
}

/** Limita el centro del joystick flotante para que su aro nunca se corte en los bordes. */
export function clampStickOrigin(x: number, y: number, bounds: StickBounds): Vec2 {
  const minX = Math.min(bounds.left, bounds.width / 2)
  const maxX = Math.max(minX, bounds.width - bounds.right)
  const minY = Math.min(bounds.top, bounds.height / 2)
  const maxY = Math.max(minY, bounds.height - bounds.bottom)
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    y: Math.max(minY, Math.min(maxY, y)),
  }
}

/** Desliza suavemente el origen del joystick flotante cuando el pulgar supera el margen libre. */
export function followStickOrigin(
  origin: Vec2,
  pointer: Vec2,
  maxDrift: number,
  bounds: StickBounds,
): Vec2 {
  if (!Number.isFinite(maxDrift) || maxDrift <= 0) return clampStickOrigin(origin.x, origin.y, bounds)
  const dx = pointer.x - origin.x
  const dy = pointer.y - origin.y
  const distance = Math.hypot(dx, dy)
  if (distance <= maxDrift) return origin
  const pull = distance - maxDrift
  const nextX = origin.x + (dx / distance) * pull
  const nextY = origin.y + (dy / distance) * pull
  return clampStickOrigin(nextX, nextY, bounds)
}

/** Limpia por completo el estado táctil compartido. */
export function resetTouch(): void {
  touch.direction = { x: 0, y: 0 }
  touch.pressed.clear()
}

/** Dispara vibración corta cuando el dispositivo soporta `navigator.vibrate`. */
export function triggerHaptic(pattern: HapticPattern, nav?: Pick<Navigator, 'vibrate'>): boolean {
  const target = nav ?? (typeof navigator !== 'undefined' ? navigator : undefined)
  if (typeof target?.vibrate !== 'function') return false
  const spec = HAPTIC_PATTERNS[pattern]
  try {
    return Boolean(target.vibrate(Array.isArray(spec) ? [...spec] : (spec as number)))
  } catch {
    return false
  }
}
