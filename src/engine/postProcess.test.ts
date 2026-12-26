import { afterEach, describe, expect, it, vi } from 'vitest'
import { BIOMES } from '../store/save'
import { useGameStore } from '../store/gameStore'
import { BIOME_GRADES, lerpGrade, PostProcessor, resolveGrade } from './PostProcess'

describe('PostProcess presets y transiciones', () => {
  it('define corrección de color, bloom y viñeta válidos para todos los biomas y variantes de calor', () => {
    for (const biome of BIOMES) {
      const g = resolveGrade(biome, 'frio')
      expect(g.saturation).toBeGreaterThan(0.5)
      expect(g.contrast).toBeGreaterThan(0.5)
      expect(g.exposure).toBeGreaterThan(0.5)
      expect(g.bloomThreshold).toBeGreaterThan(0)
      expect(g.bloomThreshold).toBeLessThan(1)
      expect(g.bloomStrength).toBeGreaterThan(0)
      expect(g.vignette).toBeGreaterThanOrEqual(0)
      expect(g.vignette).toBeLessThan(1)
    }

    const climaCold = resolveGrade('clima', 'frio')
    const climaHot = resolveGrade('clima', 'calor')
    expect(climaHot.tint[0]).toBeGreaterThan(climaCold.tint[0])
    expect(climaHot.tint[2]).toBeLessThan(climaCold.tint[2])

    const santuarioBase = resolveGrade('santuario', null)
    const santuarioHot = resolveGrade('santuario', 'calor')
    expect(santuarioHot.tint[0]).toBeGreaterThan(santuarioBase.tint[0])
  })

  it('interpola suavemente entre perfiles de color sin desbordar con dt grandes', () => {
    const start = BIOME_GRADES.campus
    const target = BIOME_GRADES.fruteria
    const mid = lerpGrade(start, target, 0.1)
    expect(mid.vignette).toBeLessThan(start.vignette)
    expect(mid.vignette).toBeGreaterThan(target.vignette)

    const settled = lerpGrade(start, target, 10)
    expect(settled.vignette).toBeCloseTo(target.vignette, 5)
    expect(settled.tint[0]).toBeCloseTo(target.tint[0], 5)
  })
})

describe('PostProcessor fallback seguro', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    useGameStore.setState({ lowPower: false })
  })

  it('cae de forma transparente a 2D cuando WebGL no está disponible', () => {
    const overlay = {
      width: 0,
      height: 0,
      className: '',
      style: { display: '' },
      setAttribute: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      remove: () => {},
      getContext: () => null,
    }
    vi.stubGlobal('document', { createElement: () => overlay })
    const source = {
      width: 640,
      height: 360,
      parentElement: {},
      after: () => {},
    } as unknown as HTMLCanvasElement

    const post = new PostProcessor(source)
    post.attach()
    expect(post.active).toBe(false)
    expect(post.render('campus', null, 1 / 60)).toBe(false)
    expect(overlay.style.display).toBe('none')
    post.detach()
  })

  it('expone lowPower en gameStore sin tocar progress.decisions', () => {
    const before = { ...useGameStore.getState().progress.decisions }
    useGameStore.getState().setLowPower(true)
    expect(useGameStore.getState().lowPower).toBe(true)
    expect(useGameStore.getState().progress.decisions).toEqual(before)
  })
})
