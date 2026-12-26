import { describe, expect, it, vi } from 'vitest'
import {
  clampStickOrigin,
  computeStickState,
  DEAD_ZONE_RATIO,
  followStickOrigin,
  HAPTIC_PATTERNS,
  RELEASE_ZONE_RATIO,
  resetTouch,
  stickDirection,
  touch,
  triggerHaptic,
} from './touch'

describe('stickDirection', () => {
  it('respeta la zona muerta calibrada y evita salidas inválidas', () => {
    const radius = 50
    expect(stickDirection(0, 0, radius)).toEqual({ x: 0, y: 0 })
    expect(stickDirection(radius * DEAD_ZONE_RATIO * 0.9, 0, radius)).toEqual({ x: 0, y: 0 })
    expect(stickDirection(radius * DEAD_ZONE_RATIO * 1.05, 0, radius)).toEqual({ x: 1, y: 0 })
    expect(stickDirection(10, 10, 0)).toEqual({ x: 0, y: 0 })
    expect(stickDirection(Number.NaN, 10, radius)).toEqual({ x: 0, y: 0 })
  })

  it('aplica histéresis para evitar vibraciones en el borde de la zona muerta', () => {
    const radius = 50
    const middle = radius * ((DEAD_ZONE_RATIO + RELEASE_ZONE_RATIO) / 2)
    expect(stickDirection(middle, 0, radius, { wasActive: false })).toEqual({ x: 0, y: 0 })
    expect(stickDirection(middle, 0, radius, { wasActive: true })).toEqual({ x: 1, y: 0 })
    expect(stickDirection(radius * RELEASE_ZONE_RATIO * 0.8, 0, radius, { wasActive: true })).toEqual({ x: 0, y: 0 })
  })

  it('devuelve las 8 direcciones unitarias sin -0', () => {
    const cases: readonly [number, number, number, number][] = [
      [40, 0, 1, 0],
      [30, 30, Math.SQRT1_2, Math.SQRT1_2],
      [0, 40, 0, 1],
      [-30, 30, -Math.SQRT1_2, Math.SQRT1_2],
      [-40, 0, -1, 0],
      [-30, -30, -Math.SQRT1_2, -Math.SQRT1_2],
      [0, -40, 0, -1],
      [30, -30, Math.SQRT1_2, -Math.SQRT1_2],
    ]
    for (const [dx, dy, ex, ey] of cases) {
      const dir = stickDirection(dx, dy, 48)
      expect(dir.x).toBeCloseTo(ex, 6)
      expect(dir.y).toBeCloseTo(ey, 6)
      expect(Object.is(dir.x, -0)).toBe(false)
      expect(Object.is(dir.y, -0)).toBe(false)
    }
  })
})

describe('computeStickState', () => {
  it('limita el pomo al radio mientras entrega sector y fuerza normalizados', () => {
    const idle = computeStickState(4, 2, 48)
    expect(idle.active).toBe(false)
    expect(idle.sector).toBeNull()
    expect(idle.strength).toBe(0)
    expect(idle.knob).toEqual({ x: 4, y: 2 })

    const far = computeStickState(96, 0, 48)
    expect(far.active).toBe(true)
    expect(far.sector).toBe(0)
    expect(far.strength).toBe(1)
    expect(far.knob).toEqual({ x: 48, y: 0 })
    expect(far.direction).toEqual({ x: 1, y: 0 })

    const up = computeStickState(0, -32, 48)
    expect(up.sector).toBe(6)
    expect(up.direction).toEqual({ x: 0, y: -1 })
    expect(up.strength).toBeGreaterThan(0.5)
    expect(up.strength).toBeLessThan(1)
  })
})

describe('joystick flotante', () => {
  const bounds = { width: 220, height: 260, left: 62, right: 62, top: 62, bottom: 62 }

  it('limita el origen dentro de los márgenes seguros', () => {
    expect(clampStickOrigin(10, 12, bounds)).toEqual({ x: 62, y: 62 })
    expect(clampStickOrigin(215, 255, bounds)).toEqual({ x: 158, y: 198 })
    expect(clampStickOrigin(110, 140, bounds)).toEqual({ x: 110, y: 140 })
  })

  it('solo desplaza el origen cuando el pulgar supera el margen libre', () => {
    const origin = { x: 100, y: 140 }
    expect(followStickOrigin(origin, { x: 130, y: 140 }, 54, bounds)).toEqual(origin)
    const moved = followStickOrigin(origin, { x: 180, y: 140 }, 54, bounds)
    expect(moved).toEqual({ x: 126, y: 140 })
    const clamped = followStickOrigin(origin, { x: 300, y: 140 }, 54, bounds)
    expect(clamped).toEqual({ x: 158, y: 140 })
  })
})

describe('háptica y limpieza', () => {
  it('invoca navigator.vibrate cuando está disponible y degrada sin error si falla', () => {
    const vibrate = vi.fn(() => true)
    expect(triggerHaptic('dash', { vibrate })).toBe(true)
    expect(vibrate).toHaveBeenCalledWith([...(HAPTIC_PATTERNS.dash as readonly number[])])

    expect(triggerHaptic('interact', { vibrate })).toBe(true)
    expect(vibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.interact)

    const broken = vi.fn(() => {
      throw new Error('blocked')
    })
    expect(triggerHaptic('pause', { vibrate: broken })).toBe(false)
    expect(triggerHaptic('climate', {} as Pick<Navigator, 'vibrate'>)).toBe(false)
  })

  it('resetTouch limpia dirección y pulsaciones pendientes', () => {
    touch.direction = { x: 1, y: 0 }
    touch.pressed.add('interact')
    touch.pressed.add('dash')
    resetTouch()
    expect(touch.direction).toEqual({ x: 0, y: 0 })
    expect(touch.pressed.size).toBe(0)
  })
})
