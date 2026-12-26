import { describe, expect, it } from 'vitest'
import { lore } from '../data/lore'
import { balance } from '../store/balance'
import { drawBattle } from './arenaView'
import { Battle } from './Battle'
import { bossWhiteFlash, FloatingNumbers, HITSTOP, MAX_FLOATERS } from './combatFeedback'

function makeMockCtx() {
  const rec = { saves: 0, restores: 0, stroked: 0, filled: 0, dashed: 0 }
  const grad = { addColorStop: () => {} }
  const noop = () => {}
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'miter',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    lineDashOffset: 0,
    save: () => { rec.saves += 1 },
    restore: () => { rec.restores += 1 },
    translate: noop,
    scale: noop,
    rotate: noop,
    beginPath: noop,
    closePath: noop,
    clip: noop,
    rect: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    ellipse: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    strokeRect: noop,
    strokeText: () => { rec.stroked += 1 },
    fillText: () => { rec.filled += 1 },
    setLineDash: () => { rec.dashed += 1 },
    createRadialGradient: () => grad,
    createLinearGradient: () => grad,
  } as unknown as CanvasRenderingContext2D
  return { ctx, rec }
}

describe('combatFeedback', () => {
  it('mantiene los tiempos de hitstop entre 40 y 60 ms', () => {
    for (const ms of Object.values(HITSTOP)) {
      expect(ms).toBeGreaterThanOrEqual(0.04)
      expect(ms).toBeLessThanOrEqual(0.06)
    }
  })

  it('FloatingNumbers aplica física de gravedad, tope máximo, expiración y render equilibrado', () => {
    const floaters = new FloatingNumbers()
    for (let i = 0; i < MAX_FLOATERS + 10; i++) {
      floaters.spawn({ text: `-${i}`, x: 150, y: 80, color: '#fff', vx: 10, vy: -60, gravity: 120, life: 0.8 })
    }
    expect(floaters.active).toBe(MAX_FLOATERS)

    const startY = floaters.list[0]?.y ?? 0
    floaters.update(0.1)
    expect(floaters.list[0]?.y ?? 0).toBeLessThan(startY)
    // Tras suficiente tiempo la gravedad los devuelve hacia abajo.
    floaters.update(0.55)
    expect(floaters.list[0]?.vy ?? 0).toBeGreaterThan(0)

    const { ctx, rec } = makeMockCtx()
    floaters.render(ctx)
    expect(rec.saves).toBe(rec.restores)
    expect(rec.stroked).toBe(MAX_FLOATERS)
    expect(rec.filled).toBe(MAX_FLOATERS)

    floaters.update(0.5)
    expect(floaters.active).toBe(0)
  })

  it('bossWhiteFlash arranca tras el pico de impacto y se acota <= 0.92', () => {
    expect(bossWhiteFlash(0)).toBe(0)
    expect(bossWhiteFlash(0.35)).toBe(0)
    expect(bossWhiteFlash(0.8)).toBeGreaterThan(0.5)
    expect(bossWhiteFlash(1.5)).toBe(0.92)
  })

  it('drawBattle dibuja el anillo y onda del escudo térmico al alternar clima contra Niño', () => {
    const labels = { hot: lore.ui.hot, cold: lore.ui.cold }
    const battle = new Battle('nino', lore.bosses.nino, balance(false).combat, lore.combat, 19)
    while (battle.phase !== 'dodge') {
      if (battle.phase === 'menu') battle.talk(0)
      else battle.advance()
    }
    const { ctx, rec } = makeMockCtx()
    drawBattle(ctx, battle, 0.2, null, labels)
    battle.arena?.toggleClimate()
    drawBattle(ctx, battle, 0.25, null, labels)
    expect(rec.saves).toBe(rec.restores)
    expect(rec.dashed).toBeGreaterThan(0)
  })
})
