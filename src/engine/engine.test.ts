import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loreSchema } from '../data/lore'
import raw from '../data/lore.json'
import { useGameStore } from '../store/gameStore'
import { Camera } from './Camera'
import { FixedStep } from './FixedStep'
import { Viewport, pixelScale } from './Viewport'

describe('FixedStep', () => {
  it.each([30, 60, 144])('simula un segundo igual a %i FPS', (fps) => {
    const clock = new FixedStep()
    let steps = 0
    for (let i = 0; i < fps; i++) clock.advance(1 / fps, () => steps++)
    expect(Math.abs(steps - 60)).toBeLessThanOrEqual(1)
  })

  it('limita los saltos largos y los tiempos negativos', () => {
    const clock = new FixedStep()
    let steps = 0
    clock.advance(10, () => steps++)
    clock.advance(-5, () => steps++)
    expect(steps).toBe(3)
  })
})

describe('Camera', () => {
  const make = () => Object.assign(new Camera(), { view: { w: 100, h: 100 }, world: { w: 500, h: 500 } })

  it('se acerca al objetivo igual a distintos FPS', () => {
    const a = make()
    const b = make()
    for (let i = 0; i < 30; i++) a.update({ x: 250, y: 250 }, 1 / 30)
    for (let i = 0; i < 120; i++) b.update({ x: 250, y: 250 }, 1 / 120)
    expect(a.x).toBeCloseTo(b.x, 6)
    expect(a.x).toBeGreaterThan(190)
  })

  it('no sale del mundo y centra mundos pequeños', () => {
    const c = make()
    c.snapTo({ x: 9999, y: -50 })
    expect([c.x, c.y]).toEqual([400, 0])
    c.world = { w: 60, h: 60 }
    c.snapTo({ x: 30, y: 30 })
    expect([c.x, c.y]).toEqual([-20, -20])
  })

  it('el temblor decae a cero y se puede desactivar', () => {
    const c = make()
    c.snapTo({ x: 250, y: 250 })
    c.shake(10, 0.5)
    expect(c.currentShake()).toBe(10)
    c.shakeScale = 0
    expect(c.renderPosition(1)).toEqual({ x: 200, y: 200 })
    for (let i = 0; i < 31; i++) c.update({ x: 250, y: 250 }, 1 / 60)
    expect(c.currentShake()).toBe(0)
  })
})

describe('estados', () => {
  beforeEach(() => useGameStore.setState({ state: 'MENU', paused: false }))

  it('acepta solo transiciones válidas', () => {
    const { transition } = useGameStore.getState()
    expect(transition('COMBAT')).toBe(false)
    expect(transition('EXPLORING')).toBe(true)
    expect(transition('COMBAT')).toBe(true)
    expect(useGameStore.getState().state).toBe('COMBAT')
  })

  it('no pausa en el menú y al salir quita la pausa', () => {
    const s = useGameStore.getState()
    s.setPaused(true)
    expect(useGameStore.getState().paused).toBe(false)
    s.transition('EXPLORING')
    s.setPaused(true)
    s.transition('MENU')
    expect(useGameStore.getState()).toMatchObject({ state: 'MENU', paused: false })
  })
})

it('la escala del lienzo es entera y nunca cero', () => {
  expect(pixelScale(1920, 1080)).toBe(3)
  expect(pixelScale(390, 844)).toBe(1)
  expect(pixelScale(1, 1)).toBe(1)
})

it('lore.json cumple su esquema y rechaza textos vacíos', () => {
  expect(loreSchema.safeParse(raw).success).toBe(true)
  expect(loreSchema.safeParse({ ...raw, ui: { ...raw.ui, title: '' } }).success).toBe(false)
})

describe('Viewport', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('un segundo motor sobre el mismo lienzo calcula su escala', () => {
    vi.stubGlobal('window', { devicePixelRatio: 1 })
    const canvas = { clientWidth: 1920, clientHeight: 1080, width: 300, height: 150 } as HTMLCanvasElement
    new Viewport(canvas).resize()
    const second = new Viewport(canvas)
    expect(second.resize()).toBe(true)
    expect(second.scale).toBe(3)
    expect(second.view).toEqual({ w: 640, h: 360 })
    expect(second.resize()).toBe(false)
  })

  it('limita el DPR según la calidad gráfica', () => {
    vi.stubGlobal('window', { devicePixelRatio: 3 })
    const canvas = { clientWidth: 390, clientHeight: 844, width: 0, height: 0 } as HTMLCanvasElement
    const vp = new Viewport(canvas)
    expect(vp.resize(1)).toBe(true)
    expect([canvas.width, canvas.height]).toEqual([390, 844])
    expect(vp.resize(2)).toBe(true)
    expect([canvas.width, canvas.height]).toEqual([780, 1688])
  })
})
