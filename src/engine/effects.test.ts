import { describe, expect, it } from 'vitest'
import { illuminates, type Light, lightVisible } from './Lighting'
import { Particles } from './Particles'

const view = { x: 0, y: 0 }
const size = { w: 640, h: 360 }

describe('Particles', () => {
  it('nunca supera su capacidad y se vacía sola', () => {
    const p = new Particles(50, () => 0.5)
    p.emit('spark', 0, 0, 500)
    expect(p.active).toBe(50)
    for (let i = 0; i < 120; i++) p.update(1 / 60)
    expect(p.active).toBe(0)
    p.emit('glint', 0, 0, 10)
    expect(p.active).toBe(10)
  })

  it('el ambiente respeta el ritmo y la densidad', () => {
    const emitted = (density: number) => {
      const p = new Particles(500, () => 0.5)
      p.density = density
      for (let i = 0; i < 60; i++) p.ambient('snow', 40, 1 / 60, view, size)
      return p.active
    }
    expect(Math.abs(emitted(1) - 40)).toBeLessThanOrEqual(1)
    expect(Math.abs(emitted(0.25) - 10)).toBeLessThanOrEqual(1)
    expect(emitted(0)).toBe(0)
  })
})

describe('luces', () => {
  const light = (extra: Partial<Light> = {}): Light => ({ x: 100, y: 100, radius: 50, tint: '255,255,255', intensity: 1, ...extra })

  it('descarta solo las que no tocan la vista', () => {
    expect(lightVisible(light({ x: -40 }), view, size)).toBe(true)
    expect(lightVisible(light({ x: -60 }), view, size)).toBe(false)
    expect(lightVisible(light({ y: 420 }), view, size)).toBe(false)
  })

  it('el cono ilumina delante, no detrás ni a los lados', () => {
    const torch = light({ cone: { angle: Math.PI, spread: 1 } })
    expect(illuminates(torch, { x: 60, y: 100 })).toBe(true)
    expect(illuminates(torch, { x: 60, y: 101 })).toBe(true)
    expect(illuminates(torch, { x: 60, y: 99 })).toBe(true)
    expect(illuminates(torch, { x: 140, y: 100 })).toBe(false)
    expect(illuminates(torch, { x: 100, y: 60 })).toBe(false)
    expect(illuminates(torch, { x: 40, y: 100 })).toBe(false)
  })
})
