import { describe, expect, it } from 'vitest'
import { lore } from '../data/lore'
import { balance } from '../store/balance'
import { drawBattle } from './arenaView'
import { Battle } from './Battle'
import { type BossState, drawBoss } from './bossSprites'
import type { BossId } from './schema'

function makeMockCtx() {
  const rec = { saves: 0, restores: 0, calls: 0 }
  const grad = { addColorStop: () => {} }
  const noop = () => { rec.calls += 1 }
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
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
    fillText: noop,
    setLineDash: noop,
    lineDashOffset: 0,
    createRadialGradient: () => grad,
    createLinearGradient: () => grad,
  } as unknown as CanvasRenderingContext2D
  return { ctx, rec }
}

const BOSSES: readonly BossId[] = ['aduana', 'nino', 'eco']
const STATES: readonly BossState[] = ['idle', 'charge', 'hurt', 'defeat']

describe('bossSprites & arenaView', () => {
  it('drawBoss renderiza los 3 jefes en los 4 estados con save/restore equilibrados', () => {
    for (const id of BOSSES) {
      for (const state of STATES) {
        const { ctx, rec } = makeMockCtx()
        drawBoss(ctx, id, {
          time: 1.25,
          stance: id === 'nino' ? 'frio' : null,
          resolve: state === 'defeat' ? 0 : 0.65,
          state,
          flash: state === 'hurt' || state === 'charge' ? 0.8 : 0,
        })
        expect(rec.saves).toBe(rec.restores)
        expect(rec.calls).toBeGreaterThan(10)
      }
    }
  })

  it('drawBattle dibuja las arenas, avisos, peligros e impactos en los 3 jefes sin desbalance', () => {
    const labels = { hot: lore.ui.hot, cold: lore.ui.cold }
    for (const id of BOSSES) {
      const battle = new Battle(id, lore.bosses[id], balance(false).combat, lore.combat, 42)
      while (battle.phase !== 'dodge') {
        if (battle.phase === 'menu') battle.talk(0)
        else if (battle.phase === 'tune') battle.tuned(true, '')
        else battle.advance()
      }
      expect(battle.arena).not.toBeNull()
      if (battle.arena) {
        battle.arena.time = 1.4
        battle.arena.attackTime = 1.4
        battle.arena.hits = 1
      }
      const { ctx, rec } = makeMockCtx()
      drawBattle(ctx, battle, 1.5, null, labels)
      expect(rec.saves).toBe(rec.restores)
      expect(rec.calls).toBeGreaterThan(20)
    }
  })

  it('drawBattle renderiza el osciloscopio de sintonización del Eco sin errores', () => {
    const battle = new Battle('eco', lore.bosses.eco, balance(false).combat, lore.combat, 7)
    battle.advance()
    battle.tune()
    const { ctx, rec } = makeMockCtx()
    drawBattle(ctx, battle, 2.0, { value: 0.48, target: 0.5, held: 0.6, left: 8 }, { hot: 'Calor', cold: 'Frío' })
    expect(rec.saves).toBe(rec.restores)
  })
})
