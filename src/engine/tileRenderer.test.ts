import { beforeEach, describe, expect, it, vi } from 'vitest'
import { buildBiome } from '../biomes'
import { CLIMA_HOT, THEMES } from '../biomes/themes'
import { TILE, TileMap } from './TileMap'
import { TileRenderer } from './TileRenderer'

function makeMockCtx(): CanvasRenderingContext2D {
  const grad = { addColorStop: () => {} }
  const noop = () => {}
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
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
    fillRect: noop,
    drawImage: noop,
    createRadialGradient: () => grad,
    createLinearGradient: () => grad,
  } as unknown as CanvasRenderingContext2D
}

describe('TileRenderer', () => {
  beforeEach(() => {
    vi.stubGlobal('document', {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => makeMockCtx(),
      }),
    })
  })

  it('conserva tiles de 32 px y renderiza los 5 biomas más CLIMA_HOT sin errores', () => {
    expect(TILE).toBe(32)
    const ctx = makeMockCtx()
    const cases = [
      ['campus', THEMES.campus.palette],
      ['fruteria', THEMES.fruteria.palette],
      ['clima', THEMES.clima.palette],
      ['clima', CLIMA_HOT.palette],
      ['cine', THEMES.cine.palette],
      ['santuario', THEMES.santuario.palette],
    ] as const

    for (const [biome, palette] of cases) {
      const map = new TileMap(buildBiome(biome))
      const renderer = new TileRenderer(map, palette)
      const view = { x: 0, y: 0 }
      const size = { w: 640, h: 360 }
      expect(() => {
        renderer.drawGround(ctx, view, size)
        renderer.drawSorted(ctx, view, size, [{ feet: 100, draw: () => {} }])
        renderer.drawUpper(ctx, view, size)
      }).not.toThrow()
    }
  })

  it('ordena actores y objetos por la Y de sus pies y omite hidden/open', () => {
    const order: string[] = []
    const data = buildBiome('campus')
    data.objects = [
      { id: 'near', kind: 'bench', x: 2, y: 5 },
      { id: 'far', kind: 'bench', x: 2, y: 1 },
      { id: 'secret', kind: 'chest', x: 2, y: 2, hidden: true },
      { id: 'opened', kind: 'gate', x: 2, y: 3, open: true },
    ]
    const renderer = new TileRenderer(new TileMap(data), THEMES.campus.palette)
    const ctx = makeMockCtx()
    renderer.drawSorted(ctx, { x: 0, y: 0 }, { w: 640, h: 360 }, [
      { feet: 3.5 * TILE, draw: () => order.push('actor') },
    ])
    // Solo 'far' (feet=64), 'actor' (feet=112), 'near' (feet=192); 'secret' y 'opened' se omiten.
    expect(order).toEqual(['actor'])
  })

  it('cachea chunks en llamadas repetidas a drawGround', () => {
    let created = 0
    vi.stubGlobal('document', {
      createElement: () => {
        created += 1
        return { width: 0, height: 0, getContext: () => makeMockCtx() }
      },
    })
    const renderer = new TileRenderer(new TileMap(buildBiome('campus')), THEMES.campus.palette)
    const ctx = makeMockCtx()
    renderer.drawGround(ctx, { x: 0, y: 0 }, { w: 320, h: 240 })
    const afterFirst = created
    expect(afterFirst).toBeGreaterThan(0)
    renderer.drawGround(ctx, { x: 0, y: 0 }, { w: 320, h: 240 })
    expect(created).toBe(afterFirst)
  })
})
