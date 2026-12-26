import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Light, Lighting, organicFlicker, temperatureOverlay } from './Lighting'

interface Recorder {
  saves: number
  restores: number
  strokes: number
  conicGradients: number
  screenStrokes: number
  colorStops: number[]
  radialStops: string[]
}

function makeMockCtx(rec: Recorder): CanvasRenderingContext2D {
  const ctx: {
    fillStyle: unknown
    strokeStyle: string
    lineWidth: number
    lineCap: string
    globalAlpha: number
    globalCompositeOperation: string
    imageSmoothingEnabled: boolean
    [key: string]: unknown
  } = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    imageSmoothingEnabled: true,
    setTransform: () => {},
    clearRect: () => {},
    fillRect: () => {},
    drawImage: () => {},
    save: () => { rec.saves += 1 },
    restore: () => { rec.restores += 1 },
    translate: () => {},
    rotate: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    stroke: () => {
      rec.strokes += 1
      if (ctx.globalCompositeOperation === 'screen') rec.screenStrokes += 1
    },
    createRadialGradient: () => ({
      addColorStop: (offset: number, color: string) => {
        rec.colorStops.push(offset)
        rec.radialStops.push(color)
      },
    }),
    createLinearGradient: () => ({
      addColorStop: (offset: number) => {
        rec.colorStops.push(offset)
      },
    }),
    createConicGradient: () => {
      rec.conicGradients += 1
      return {
        addColorStop: (offset: number) => {
          rec.colorStops.push(offset)
        },
      }
    },
  }
  return ctx as unknown as CanvasRenderingContext2D
}

describe('Lighting', () => {
  beforeEach(() => {
    vi.stubGlobal('document', {
      createElement: () => {
        const rec: Recorder = {
          saves: 0,
          restores: 0,
          strokes: 0,
          conicGradients: 0,
          screenStrokes: 0,
          colorStops: [],
          radialStops: [],
        }
        return {
          width: 0,
          height: 0,
          getContext: () => makeMockCtx(rec),
        }
      },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('organicFlicker es determinista, fijo sin amplitud y se acota >= 0.55', () => {
    expect(organicFlicker(3.4, 1.2, 0)).toBe(1)
    expect(organicFlicker(3.4, 1.2, -0.2)).toBe(1)

    const a = organicFlicker(1.1, 2.3, 0.16)
    const b = organicFlicker(1.8, 2.3, 0.16)
    const c = organicFlicker(1.1, 7.9, 0.16)
    expect(a).toBe(organicFlicker(1.1, 2.3, 0.16))
    expect(a).not.toBe(b)
    expect(a).not.toBe(c)

    for (let t = 0; t < 20; t += 0.13) {
      expect(organicFlicker(t, 0.5, 0.9)).toBeGreaterThanOrEqual(0.55)
    }
  })

  it('temperatureOverlay devuelve perfiles distintos en clima frío/calor y null en biomas neutros', () => {
    const cold = temperatureOverlay('clima', 'frio')
    const hot = temperatureOverlay('clima', 'calor')
    const sanctuaryHot = temperatureOverlay('santuario', 'calor')

    expect(cold).not.toBeNull()
    expect(cold?.shimmer).toBe(false)
    expect(hot).not.toBeNull()
    expect(hot?.shimmer).toBe(true)
    expect(cold?.tint).not.toBe(hot?.tint)
    expect(sanctuaryHot?.shimmer).toBe(false)
    expect(temperatureOverlay('campus', null)).toBeNull()
    expect(temperatureOverlay('fruteria', 'calor')).toBeNull()
  })

  it('renderiza linterna, faroles cálidos, luz fría y mantiene compatibilidad sin opciones', () => {
    const lighting = new Lighting()
    const rec: Recorder = {
      saves: 0,
      restores: 0,
      strokes: 0,
      conicGradients: 0,
      screenStrokes: 0,
      colorStops: [],
      radialStops: [],
    }
    const offscreenRec: Recorder = {
      saves: 0,
      restores: 0,
      strokes: 0,
      conicGradients: 0,
      screenStrokes: 0,
      colorStops: [],
      radialStops: [],
    }
    vi.stubGlobal('document', {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => makeMockCtx(offscreenRec),
      }),
    })

    const ctx = makeMockCtx(rec)
    const lights: Light[] = [
      { x: 120, y: 120, radius: 180, tint: '255,232,190', intensity: 0.9, glow: 0.24, cone: { angle: 0.4, spread: 1.25 } },
      { x: 240, y: 110, radius: 118, tint: '255,168,72', intensity: 0.95, glow: 0.34, flicker: 0.1, seed: 1.7 },
      { x: 300, y: 140, radius: 124, tint: '200,235,205', intensity: 0.8, glow: 0.24, flicker: 0.06, seed: 42 },
    ]

    // Llamada compatible sin sexto argumento.
    lighting.render(ctx, { x: 0, y: 0 }, { w: 640, h: 360 }, { color: '#080c20', darkness: 0.64 }, lights)
    expect(rec.saves).toBe(rec.restores)
    // Cono principal + haz central concentrado.
    expect(offscreenRec.conicGradients).toBeGreaterThanOrEqual(2)
    // El farol cálido genera núcleo incandescente; la luz fría conserva su matiz.
    expect(offscreenRec.radialStops.some((s) => s.startsWith('rgba(255,198,96,'))).toBe(true)
    expect(offscreenRec.radialStops.some((s) => s.startsWith('rgba(200,235,205,'))).toBe(true)
    for (const stop of offscreenRec.colorStops) {
      expect(stop).toBeGreaterThanOrEqual(0)
      expect(stop).toBeLessThanOrEqual(1)
    }
  })

  it('dibuja ondas de distorsión térmica solo en clima calor y las oculta con reducedMotion', () => {
    const lighting = new Lighting()
    const lights: Light[] = [{ x: 100, y: 100, radius: 80, tint: '255,168,72', intensity: 0.8 }]

    const hotRec: Recorder = {
      saves: 0, restores: 0, strokes: 0, conicGradients: 0, screenStrokes: 0, colorStops: [], radialStops: [],
    }
    lighting.render(
      makeMockCtx(hotRec),
      { x: 0, y: 0 },
      { w: 640, h: 360 },
      { color: '#6b2c10', darkness: 0.1 },
      lights,
      { time: 1.5, biome: 'clima', climate: 'calor', reducedMotion: false },
    )
    expect(hotRec.saves).toBe(hotRec.restores)
    expect(hotRec.screenStrokes).toBe(10)

    const calmRec: Recorder = {
      saves: 0, restores: 0, strokes: 0, conicGradients: 0, screenStrokes: 0, colorStops: [], radialStops: [],
    }
    lighting.render(
      makeMockCtx(calmRec),
      { x: 0, y: 0 },
      { w: 640, h: 360 },
      { color: '#6b2c10', darkness: 0.1 },
      lights,
      { time: 1.5, biome: 'clima', climate: 'calor', reducedMotion: true },
    )
    expect(calmRec.saves).toBe(calmRec.restores)
    expect(calmRec.screenStrokes).toBe(0)

    const coldRec: Recorder = {
      saves: 0, restores: 0, strokes: 0, conicGradients: 0, screenStrokes: 0, colorStops: [], radialStops: [],
    }
    lighting.render(
      makeMockCtx(coldRec),
      { x: 0, y: 0 },
      { w: 640, h: 360 },
      { color: '#0d2138', darkness: 0.3 },
      lights,
      { time: 1.5, biome: 'clima', climate: 'frio', reducedMotion: false },
    )
    expect(coldRec.saves).toBe(coldRec.restores)
    expect(coldRec.screenStrokes).toBe(0)
  })
})
