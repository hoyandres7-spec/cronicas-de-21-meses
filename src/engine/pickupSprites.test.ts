import { describe, expect, it } from 'vitest'
import type { Loot } from '../store/gameStore'
import { ITEM_IDS } from '../store/items'
import { drawPickup } from './pickupSprites'

function makeMockCtx() {
  const rec = { saves: 0, restores: 0, radialGradients: 0, calls: 0 }
  const grad = { addColorStop: () => {} }
  const noop = () => { rec.calls += 1 }
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    globalAlpha: 1,
    save: () => { rec.saves += 1 },
    restore: () => { rec.restores += 1 },
    translate: noop,
    rotate: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    ellipse: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    createRadialGradient: () => { rec.radialGradients += 1; return grad },
    createLinearGradient: () => grad,
  } as unknown as CanvasRenderingContext2D
  return { ctx, rec }
}

describe('drawPickup', () => {
  it('renderiza mamoncillo, los 21 fragmentos y todos los objetos sin errores ni desbalance', () => {
    const loots: Loot[] = [
      { type: 'mamoncillo' },
      ...Array.from({ length: 21 }, (_, i): Loot => ({ type: 'fragment', id: i + 1 })),
      ...ITEM_IDS.map((id): Loot => ({ type: 'item', id })),
    ]

    for (const loot of loots) {
      const { ctx, rec } = makeMockCtx()
      drawPickup(ctx, loot, 64, 64, 1.25)
      expect(rec.saves).toBe(rec.restores)
      // Todos los hallazgos dibujan un halo radial sutil.
      expect(rec.radialGradients).toBeGreaterThanOrEqual(1)
      expect(rec.calls).toBeGreaterThan(5)
    }
  })

  it('conserva globalAlpha en 1 tras dibujar vapor en café y pasta', () => {
    for (const id of ['cafe', 'pasta'] as const) {
      const { ctx } = makeMockCtx()
      drawPickup(ctx, { type: 'item', id }, 40, 40, 0.37)
      expect(ctx.globalAlpha).toBe(1)
    }
  })
})
