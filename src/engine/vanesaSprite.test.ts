import { describe, expect, it } from 'vitest'
import type { Facing, Pose } from './Player'
import { drawShadow, drawVanesa } from './vanesaSprite'

interface RecordedCtx {
  ctx: CanvasRenderingContext2D
  calls: { name: string; args: unknown[] }[]
  radialGradients: number
  linearGradients: number
  saves: number
  restores: number
}

function makeMockCtx(): RecordedCtx {
  const rec: RecordedCtx = {
    ctx: null as unknown as CanvasRenderingContext2D,
    calls: [],
    radialGradients: 0,
    linearGradients: 0,
    saves: 0,
    restores: 0,
  }
  const grad = { addColorStop: () => {} }
  const noop = (name: string) => (...args: unknown[]) => {
    rec.calls.push({ name, args })
    if (name === 'save') rec.saves += 1
    if (name === 'restore') rec.restores += 1
  }
  rec.ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    save: noop('save'),
    restore: noop('restore'),
    translate: noop('translate'),
    scale: noop('scale'),
    rotate: noop('rotate'),
    beginPath: noop('beginPath'),
    closePath: noop('closePath'),
    moveTo: noop('moveTo'),
    lineTo: noop('lineTo'),
    quadraticCurveTo: noop('quadraticCurveTo'),
    bezierCurveTo: noop('bezierCurveTo'),
    arc: noop('arc'),
    ellipse: noop('ellipse'),
    fill: noop('fill'),
    stroke: noop('stroke'),
    fillRect: noop('fillRect'),
    createRadialGradient: (...args: unknown[]) => {
      rec.radialGradients += 1
      rec.calls.push({ name: 'createRadialGradient', args })
      return grad
    },
    createLinearGradient: (...args: unknown[]) => {
      rec.linearGradients += 1
      rec.calls.push({ name: 'createLinearGradient', args })
      return grad
    },
  } as unknown as CanvasRenderingContext2D
  return rec
}

const FACINGS: readonly Facing[] = ['down', 'up', 'left', 'right']
const POSES: readonly Pose[] = ['idle', 'walk', 'interact']

describe('drawVanesa', () => {
  it('mantiene save/restore equilibrados y el anclaje en (x, y) en todas las direcciones y poses', () => {
    for (const facing of FACINGS) {
      for (const pose of POSES) {
        const rec = makeMockCtx()
        drawVanesa(rec.ctx, 120.4, 80.7, { facing, pose, stride: 1.1, time: 0.6 })
        expect(rec.saves).toBe(rec.restores)
        const firstTranslate = rec.calls.find((c) => c.name === 'translate')
        expect(firstTranslate?.args).toEqual([120.5, 80.5])
        // Siempre incluye la sombra radial de contacto en los pies.
        expect(rec.radialGradients).toBeGreaterThanOrEqual(1)
      }
    }
  })

  it('refleja horizontalmente al mirar a la izquierda', () => {
    const left = makeMockCtx()
    const right = makeMockCtx()
    drawVanesa(left.ctx, 50, 50, { facing: 'left', pose: 'walk', stride: 0.8, time: 1.2 })
    drawVanesa(right.ctx, 50, 50, { facing: 'right', pose: 'walk', stride: 0.8, time: 1.2 })
    expect(left.calls.some((c) => c.name === 'scale' && c.args[0] === -1 && c.args[1] === 1)).toBe(true)
    expect(right.calls.some((c) => c.name === 'scale' && c.args[0] === -1 && c.args[1] === 1)).toBe(false)
  })

  it('añade un destello radial extra al interactuar en las 4 direcciones', () => {
    for (const facing of FACINGS) {
      const idle = makeMockCtx()
      const interact = makeMockCtx()
      drawVanesa(idle.ctx, 40, 40, { facing, pose: 'idle', stride: 0, time: 0.5 })
      drawVanesa(interact.ctx, 40, 40, { facing, pose: 'interact', stride: 0, time: 0.5 })
      expect(interact.radialGradients).toBeGreaterThan(idle.radialGradients)
    }
  })

  it('anima la respiración en reposo y el ciclo de caminata con stride', () => {
    const idleA = makeMockCtx()
    const idleB = makeMockCtx()
    drawVanesa(idleA.ctx, 40, 40, { facing: 'down', pose: 'idle', stride: 0, time: 0.1 })
    drawVanesa(idleB.ctx, 40, 40, { facing: 'down', pose: 'idle', stride: 0, time: 1.1 })
    expect(idleA.calls).not.toEqual(idleB.calls)

    const walkA = makeMockCtx()
    const walkB = makeMockCtx()
    drawVanesa(walkA.ctx, 40, 40, { facing: 'right', pose: 'walk', stride: 0, time: 1 })
    drawVanesa(walkB.ctx, 40, 40, { facing: 'right', pose: 'walk', stride: Math.PI / 2, time: 1 })
    expect(walkA.calls).not.toEqual(walkB.calls)
  })

  it('conserva drawShadow funcionando con o sin luces cercanas', () => {
    const rec = makeMockCtx()
    drawShadow(rec.ctx, 100, 100, [])
    drawShadow(rec.ctx, 100, 100, [{ x: 80, y: 90 }])
    expect(rec.saves).toBe(rec.restores)
  })
})
