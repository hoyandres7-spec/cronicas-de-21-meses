import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildBiome } from '../biomes'
import { lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'
import { BIOMES, newProgress } from '../store/save'
import { Camera } from './Camera'
import { MapScene } from './MapScene'

function makeMockCtx(): CanvasRenderingContext2D {
  const grad = { addColorStop: () => {} }
  const noop = () => {}
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    imageSmoothingEnabled: true,
    setTransform: noop,
    clearRect: noop,
    fillRect: noop,
    drawImage: noop,
    save: noop,
    restore: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    fill: noop,
    stroke: noop,
    createRadialGradient: () => grad,
    createLinearGradient: () => grad,
    createConicGradient: () => grad,
  } as unknown as CanvasRenderingContext2D
}

describe('transiciones de cámara y lore de actos', () => {
  it('cada bioma en lore.json tiene acto, nombre y subtítulo no vacíos', () => {
    for (const biome of BIOMES) {
      const entry = lore.biomes[biome]
      expect(entry.act.length).toBeGreaterThan(0)
      expect(entry.name.length).toBeGreaterThan(0)
      expect(entry.subtitle.length).toBeGreaterThan(0)
    }
  })

  it('Camera.pulseZoom vuelve suavemente a 1 igual a distintos FPS y acota extremos', () => {
    const a = new Camera()
    const b = new Camera()
    a.pulseZoom(1.08, 2.4)
    b.pulseZoom(1.08, 2.4)
    for (let i = 0; i < 30; i++) a.update({ x: 0, y: 0 }, 1 / 30)
    for (let i = 0; i < 120; i++) b.update({ x: 0, y: 0 }, 1 / 120)
    expect(a.zoom).toBeCloseTo(b.zoom, 5)
    expect(a.zoom).toBeGreaterThan(1)
    expect(a.zoom).toBeLessThan(1.08)

    for (let i = 0; i < 400; i++) a.update({ x: 0, y: 0 }, 1 / 60)
    expect(a.zoom).toBe(1)

    a.pulseZoom(5)
    expect(a.zoom).toBe(1.3)
    a.pulseZoom(0.1)
    expect(a.zoom).toBe(0.85)
  })
})

describe('revelaciones en MapScene', () => {
  beforeEach(() => {
    vi.stubGlobal('document', {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => makeMockCtx(),
      }),
    })
    useGameStore.setState({ state: 'EXPLORING', paused: false, panel: null, transit: null, progress: newProgress() })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('no dispara revelaciones al cargar una partida ya desbloqueada', () => {
    const progress = newProgress()
    progress.decisions = { 'puente/fruteria': 'si', 'puerta/jardin': 'si' }
    useGameStore.setState({ progress })
    const scene = new MapScene(buildBiome('campus'))
    expect(scene.activeRevelations).toBe(0)
    expect(scene.pendingZoom).toBeNull()
  })

  it('dispara revelación y zoom al desbloquear puente/fruteria en el Campus y la limpia tras expirar', () => {
    const scene = new MapScene(buildBiome('campus'))
    const view = { x: 0, y: 0 }
    const size = { w: 640, h: 360 }

    useGameStore.getState().decide('puente/fruteria', 'si')
    scene.update(0.016, null, view, size)
    expect(scene.activeRevelations).toBe(1)
    expect(scene.pendingZoom).toBeGreaterThan(1)

    const ctx = makeMockCtx()
    scene.render(ctx, view, size)
    expect(scene.activeRevelations).toBe(1)

    scene.update(2.1, null, view, size)
    scene.render(ctx, view, size)
    expect(scene.activeRevelations).toBe(0)
  })

  it('dispara revelación al desbloquear puente y árbol del Santuario sin duplicar', () => {
    const progress = newProgress()
    progress.biome = 'santuario'
    useGameStore.setState({ progress })
    const scene = new MapScene(buildBiome('santuario'))
    const view = { x: 0, y: 0 }
    const size = { w: 640, h: 360 }

    useGameStore.getState().decide('santuario/luz', 'si')
    scene.update(0.016, null, view, size)
    expect(scene.activeRevelations).toBe(1)
    expect(scene.pendingZoom).toBeGreaterThan(1)

    scene.pendingZoom = null
    useGameStore.getState().decide('santuario/encendido', 'si')
    scene.update(0.016, null, view, size)
    expect(scene.activeRevelations).toBe(2)
    expect(scene.pendingZoom).toBeGreaterThan(1)

    // No debe duplicar la revelación en el siguiente tick.
    scene.update(0.016, null, view, size)
    expect(scene.activeRevelations).toBe(2)
  })
})
