import { describe, expect, it } from 'vitest'
import { lore } from '../data/lore'
import { balance } from '../store/balance'
import { useGameStore } from '../store/gameStore'
import { Arena, HEART_SPEED } from './Arena'
import { Battle } from './Battle'
import { ARENA, attackOf, DODGE_SECONDS, type Hazard, HEART_RADIUS, MIN_WARNING, touches } from './hazards'
import { BOSS_IDS, type BossId } from './schema'

const texts = lore.combat
const make = (id: BossId) => new Battle(id, lore.bosses[id], balance(false).combat, texts, 5)
const calm = { pace: 1, shield: 0, fast: false, immune: [] }
const TURNS = [0, 1, 2, 3, 4, 5]

/** Busca un recorrido sin daño moviéndose a la velocidad real del corazón. */
function survivable(hazards: readonly Hazard[]): boolean {
  const step = 9
  const dt = (step * Math.SQRT2) / HEART_SPEED
  const cols = Math.floor((ARENA.w - 12) / step) + 1
  const rows = Math.floor((ARENA.h - 12) / step) + 1
  const at = (c: number, r: number) => ({ x: 6 + c * step, y: 6 + r * step })
  let alive = new Set([Math.floor(rows / 2) * cols + Math.floor(cols / 2)])
  for (let t = dt; t < DODGE_SECONDS; t += dt) {
    const near = hazards.filter((h) => h.kind !== 'wave' && h.at <= t)
    const next = new Set<number>()
    for (const key of alive) {
      const c = key % cols
      const r = Math.floor(key / cols)
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nc = c + dc
          const nr = r + dr
          if (nc < 0 || nr < 0 || nc >= cols || nr >= rows || next.has(nr * cols + nc)) continue
          const to = at(nc, nr)
          const from = at(c, r)
          const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
          if (!near.some((h) => touches(h, t, to) || touches(h, t - dt / 2, middle))) next.add(nr * cols + nc)
        }
      }
    }
    if (next.size === 0) return false
    alive = next
  }
  return true
}

describe.each(BOSS_IDS)('ataques de %s', (id) => {
  it('avisan a tiempo y son reproducibles', () => {
    for (const turn of TURNS) {
      const hazards = attackOf(id, turn, 3)
      expect(attackOf(id, turn, 3)).toEqual(hazards)
      expect(attackOf(id, turn, 4)).not.toEqual(hazards)
      for (const h of hazards) {
        expect(h.warn).toBeGreaterThanOrEqual(MIN_WARNING)
        expect(h.at - h.warn).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it('siempre se pueden esquivar sin recibir daño', () => {
    for (const turn of TURNS) for (let seed = 1; seed <= 8; seed++) expect(survivable(attackOf(id, turn, seed * 101)), `turno ${turn}, semilla ${seed}`).toBe(true)
  })

  it('se gana hablando bien y cada jefe tiene su final', () => {
    const battle = make(id)
    for (let guard = 0; guard < 400 && battle.phase !== 'victory'; guard++) {
      if (battle.phase === 'intro' || battle.phase === 'say') battle.advance()
      else if (battle.phase === 'menu' && id === 'eco') battle.tune()
      else if (battle.phase === 'tune') battle.tuned(true, '')
      else if (battle.phase === 'menu' || battle.phase === 'phrase') battle.talk(battle.question.options.findIndex((o) => o.power === 'good'))
      else if (battle.phase === 'dodge' && battle.arena) {
        battle.arena.neutralized = 3
        battle.finishDodge()
      }
    }
    expect(battle.phase).toBe('victory')
    expect(battle.turn).toBeGreaterThanOrEqual(3)
    expect(battle.turn).toBeLessThanOrEqual(9)
  })
})

describe('arena', () => {
  const stamp: Hazard = { kind: 'stamp', at: 0.1, warn: 0.5, x: ARENA.w / 2, y: ARENA.h / 2, r: 20, hold: 5 }

  it('un golpe protege durante un segundo', () => {
    const arena = new Arena([stamp], calm)
    for (let t = 0; t < 1; t += 1 / 60) arena.update(1 / 60, { x: 0, y: 0 })
    expect(arena.hits).toBe(1)
    for (let t = 0; t < 0.3; t += 1 / 60) arena.update(1 / 60, { x: 0, y: 0 })
    expect(arena.hits).toBe(2)
  })

  it('el escudo absorbe antes de dañar', () => {
    const arena = new Arena([stamp], { ...calm, shield: 2 })
    for (let t = 0; t < 2.8; t += 1 / 60) arena.update(1 / 60, { x: 0, y: 0 })
    expect(arena).toMatchObject({ absorbed: 2, hits: 1 })
  })

  it('el corazón no sale de la caja', () => {
    const arena = new Arena([], calm)
    for (let i = 0; i < 300; i++) arena.update(1 / 60, { x: 1, y: -1 })
    expect(arena.heart.x).toBeLessThanOrEqual(ARENA.w - HEART_RADIUS)
    expect(arena.heart.y).toBeGreaterThanOrEqual(HEART_RADIUS)
  })

  it('el clima opuesto neutraliza el frente', () => {
    const wave: Hazard = { kind: 'wave', element: 'calor', at: 0.5, warn: 0.5, from: 'left', speed: 105, width: 12 }
    const run = (toggle: boolean) => {
      const arena = new Arena([wave], calm)
      if (toggle) arena.toggleClimate()
      for (let t = 0; t < 3; t += 1 / 60) arena.update(1 / 60, { x: 0, y: 0 })
      return [arena.neutralized, arena.hits]
    }
    expect(run(false)).toEqual([1, 0])
    expect(run(true)).toEqual([0, 1])
  })

  it('entre dos frentes hay tiempo para cambiar de clima', () => {
    for (const turn of TURNS) {
      const waves = attackOf('nino', turn, 9).filter((h) => h.kind === 'wave')
      waves.forEach((w, i) => { if (i > 0) expect(w.at - (waves[i - 1]?.at ?? 0)).toBeGreaterThan(1.2) })
    }
  })
})

describe('batalla', () => {
  it('perder toda la calma termina y no gasta objetos', () => {
    const s = () => useGameStore.getState()
    useGameStore.setState({ state: 'MENU' })
    s().begin()
    s().changeItem('cafe', 1)
    expect(s().startCombat('aduana')).toBe(true)
    const battle = make('aduana')
    while (battle.phase === 'intro') battle.advance()
    battle.useItem('cafe', 'x')
    while (battle.phase === 'say') battle.advance()
    for (let i = 0; i < 9; i++) battle.hit()
    expect(battle.phase).toBe('defeat')
    s().leaveCombat()
    expect(s().progress.inventory).toEqual({ cafe: 1 })
    expect(s().progress.decisions).not.toHaveProperty('jefe/aduana')
  })

  it('ganar descuenta lo usado y abre el paso', () => {
    const s = () => useGameStore.getState()
    s().startCombat('aduana')
    const before = s().progress.mamoncillos
    s().winCombat({ cafe: 1 }, 0)
    expect(s().state).toBe('EXPLORING')
    expect(s().progress.inventory).toEqual({})
    expect(s().progress.decisions['jefe/aduana']).toBe('superado')
    expect(s().progress.mamoncillos).toBeGreaterThan(before)
  })

  it('el objeto justo rompe el escudo del Niño', () => {
    const battle = make('nino')
    while (battle.phase === 'intro') battle.advance()
    expect(battle.stance).toBe('calor')
    battle.useItem('helado', 'x')
    expect(battle.resolve).toBe(100 - Math.round(balance(false).combat.fair * 1.5))
  })

  it('un recuerdo solo sirve una vez por combate', () => {
    const battle = make('eco')
    while (battle.phase === 'intro') battle.advance()
    battle.remember(17)
    const { resolve } = battle
    while (battle.phase === 'say') battle.advance()
    battle.finishDodge()
    battle.remember(17)
    expect(battle.resolve).toBe(resolve)
    expect(battle.phase).toBe('menu')
  })
})

it('el buscador de recorridos reconoce un ataque imposible', () => {
  const wall: Hazard = { kind: 'stamp', at: 3, warn: 1, x: ARENA.w / 2, y: ARENA.h / 2, r: 400, hold: 0.5 }
  expect(survivable([wall])).toBe(false)
})
