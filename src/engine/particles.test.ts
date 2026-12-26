import { describe, expect, it } from 'vitest'
import { CLIMA_HOT, SANTUARIO_HOT, THEMES } from '../biomes/themes'
import {
  BIOME_PARTICLE_PRESETS,
  biomeWeatherPreset,
  CLIMA_HOT_WEATHER,
  type ParticleKind,
  Particles,
  SANTUARIO_HOT_WEATHER,
} from './Particles'

const ALL_KINDS: readonly ParticleKind[] = [
  'dust',
  'rain',
  'spark',
  'petal',
  'snow',
  'glint',
  'firefly',
  'leaf',
  'crystal',
  'ember',
  'projector',
  'goldSpark',
]

function makeMockCtx() {
  const rec = { saves: 0, restores: 0, rects: 0, ellipses: 0 }
  const ctx = {
    globalAlpha: 1,
    fillStyle: '',
    save: () => { rec.saves += 1 },
    restore: () => { rec.restores += 1 },
    fillRect: () => { rec.rects += 1 },
    beginPath: () => {},
    ellipse: () => { rec.ellipses += 1 },
    fill: () => {},
  } as unknown as CanvasRenderingContext2D
  return { ctx, rec }
}

describe('Particles presets y render', () => {
  it('define presets atmosféricos esperados por bioma y los conecta a themes.ts', () => {
    expect(BIOME_PARTICLE_PRESETS.campus.some((w) => w.kind === 'firefly')).toBe(true)
    expect(BIOME_PARTICLE_PRESETS.fruteria.some((w) => w.kind === 'petal')).toBe(true)
    expect(BIOME_PARTICLE_PRESETS.fruteria.some((w) => w.kind === 'leaf')).toBe(true)
    expect(BIOME_PARTICLE_PRESETS.clima.some((w) => w.kind === 'snow')).toBe(true)
    expect(BIOME_PARTICLE_PRESETS.clima.some((w) => w.kind === 'crystal')).toBe(true)
    expect(CLIMA_HOT_WEATHER.some((w) => w.kind === 'ember')).toBe(true)
    expect(BIOME_PARTICLE_PRESETS.cine.some((w) => w.kind === 'projector')).toBe(true)
    expect(BIOME_PARTICLE_PRESETS.santuario.some((w) => w.kind === 'goldSpark')).toBe(true)

    expect(biomeWeatherPreset('clima', 'frio')).toBe(BIOME_PARTICLE_PRESETS.clima)
    expect(biomeWeatherPreset('clima', 'calor')).toBe(CLIMA_HOT_WEATHER)
    expect(biomeWeatherPreset('santuario', 'calor')).toBe(SANTUARIO_HOT_WEATHER)

    expect(THEMES.campus.atmosphere.weather).toBe(BIOME_PARTICLE_PRESETS.campus)
    expect(THEMES.fruteria.atmosphere.weather).toBe(BIOME_PARTICLE_PRESETS.fruteria)
    expect(THEMES.clima.atmosphere.weather).toBe(BIOME_PARTICLE_PRESETS.clima)
    expect(THEMES.cine.atmosphere.weather).toBe(BIOME_PARTICLE_PRESETS.cine)
    expect(THEMES.santuario.atmosphere.weather).toBe(BIOME_PARTICLE_PRESETS.santuario)
    expect(CLIMA_HOT.atmosphere.weather).toBe(CLIMA_HOT_WEATHER)
    expect(SANTUARIO_HOT.atmosphere.weather).toBe(SANTUARIO_HOT_WEATHER)
  })

  it('respeta la capacidad fija y la escala de density en ambientPreset', () => {
    const view = { x: 0, y: 0 }
    const size = { w: 640, h: 360 }

    const capped = new Particles(25, () => 0.5)
    expect(capped.capacity).toBe(25)
    for (let i = 0; i < 180; i++) capped.ambientPreset(BIOME_PARTICLE_PRESETS.clima, 1 / 60, view, size)
    expect(capped.active).toBe(25)

    const countWithDensity = (density: number) => {
      const p = new Particles(600, () => 0.5)
      p.density = density
      for (let i = 0; i < 300; i++) p.ambientPreset(BIOME_PARTICLE_PRESETS.campus, 1 / 60, view, size)
      return p.active
    }
    expect(countWithDensity(0)).toBe(0)
    expect(Math.abs(countWithDensity(1) - 65)).toBeLessThanOrEqual(3)
    expect(Math.abs(countWithDensity(0.25) - 16.25)).toBeLessThanOrEqual(3)
  })

  it('renderiza todos los tipos de partículas en ambas pasadas sin desbalance de save/restore', () => {
    const p = new Particles(200, () => 0.5)
    for (const kind of ALL_KINDS) p.emit(kind, 100, 100, 2)
    p.update(0.12)

    const nonGlow = makeMockCtx()
    p.render(nonGlow.ctx, false)
    expect(nonGlow.rec.saves).toBe(nonGlow.rec.restores)
    expect(nonGlow.rec.rects).toBeGreaterThan(0)
    expect(nonGlow.rec.ellipses).toBeGreaterThan(0)

    const glow = makeMockCtx()
    p.render(glow.ctx, true)
    expect(glow.rec.saves).toBe(glow.rec.restores)
    expect(glow.rec.rects).toBeGreaterThan(0)
  })

  it('las partículas ascendentes (ember, goldSpark) suben hacia arriba', () => {
    const ys: number[] = []
    const ctx = {
      globalAlpha: 1,
      fillStyle: '',
      save: () => {},
      restore: () => {},
      fillRect: (_x: number, y: number) => { ys.push(y) },
      beginPath: () => {},
      ellipse: () => {},
      fill: () => {},
    } as unknown as CanvasRenderingContext2D

    for (const kind of ['ember', 'goldSpark'] as const) {
      ys.length = 0
      const p = new Particles(10, () => 0.5)
      p.emit(kind, 100, 100, 1)
      p.render(ctx, true)
      const beforeMin = Math.min(...ys)
      ys.length = 0
      p.update(0.5)
      p.render(ctx, true)
      const afterMin = Math.min(...ys)
      expect(afterMin).toBeLessThan(beforeMin)
    }
  })
})
