import { describe, expect, it } from 'vitest'
import { Arena } from '../combat/Arena'
import { Battle } from '../combat/Battle'
import { ARENA, attackOf, DODGE_SECONDS, waveX } from '../combat/hazards'
import { BOSS_IDS } from '../combat/schema'
import { lore } from '../data/lore'
import { notesOf, RHYTHM_IDS, SONGS } from '../rhythm/chart'
import { balance, STORY_PROMPT_LOSSES } from './balance'
import { isStory, shouldOfferStory, tuning, useGameStore } from './gameStore'

const normal = balance(false)
const story = balance(true)

it('el Modo Historia nunca es más difícil', () => {
  for (const key of ['perfect', 'good'] as const) expect(story.rhythm[key]).toBeGreaterThan(normal.rhythm[key])
  expect(story.rhythm.pass).toBeLessThan(normal.rhythm.pass)
  expect(story.combat.damage).toBeLessThan(normal.combat.damage)
  expect(story.combat.pace).toBeLessThan(normal.combat.pace)
  for (const key of ['calm', 'good', 'fair', 'favorite', 'memory', 'shieldHits', 'shieldCalm', 'memoryCalm'] as const) {
    expect(story.combat[key]).toBeGreaterThan(normal.combat[key])
  }
  for (const key of ['hurt', 'obstaclePace'] as const) expect(story.world[key]).toBeLessThan(normal.world[key])
  for (const key of ['rest', 'missionSeconds', 'noteSeconds'] as const) expect(story.world[key]).toBeGreaterThan(normal.world[key])
})

it('los golpes que se aguantan en un combate son razonables', () => {
  expect(Math.ceil(normal.combat.calm / normal.combat.damage)).toBe(8)
  expect(Math.ceil(story.combat.calm / story.combat.damage)).toBe(16)
})

it('los proyectiles avanzan más lento en Modo Historia', () => {
  const run = (pace: number) => {
    const arena = new Arena(attackOf('aduana', 1, 1), { pace, shield: 0, fast: false, immune: [] })
    for (let i = 0; i < 120; i++) arena.update(1 / 60, { x: 0, y: 0 })
    return arena.attackTime
  }
  expect(run(story.combat.pace)).toBeCloseTo(run(1) * story.combat.pace)
})

it('se activa y desactiva desde la partida', () => {
  useGameStore.setState({ state: 'MENU' })
  useGameStore.getState().begin()
  expect(isStory(useGameStore.getState().progress)).toBe(false)
  useGameStore.getState().setStory(true)
  expect(tuning()).toBe(story)
  useGameStore.getState().setStory(false)
  expect(tuning()).toBe(normal)
})

describe('auditoría de equidad y ritmo', () => {
  it('ninguna canción solapa ventanas del mismo carril ni en Modo Historia', () => {
    for (const id of RHYTHM_IDS) {
      const notes = notesOf(SONGS[id])
      for (let lane = 0; lane < 4; lane++) {
        const times = notes.filter((n) => n.lane === lane).map((n) => n.time)
        for (let i = 1; i < times.length; i++) {
          const gap = (times[i] ?? 0) - (times[i - 1] ?? 0)
          expect(gap, `${id} carril ${lane}`).toBeGreaterThan(normal.rhythm.good * 2)
          expect(gap, `${id} carril ${lane} (historia)`).toBeGreaterThan(story.rhythm.good * 2)
        }
      }
    }
  })

  it('el umbral de ritmo perdona deslices puntuales en normal y prioriza la historia', () => {
    const clicTotal = notesOf(SONGS.clic).length
    // En normal, 20% perfecto + 60% bien + 20% fallo supera el corte.
    expect(0.2 + 0.6 * 0.6).toBeGreaterThanOrEqual(normal.rhythm.pass)
    // Todos "bien" salvo 1 fallo también aprueba `clic`.
    expect(((clicTotal - 1) * 0.6) / clicTotal).toBeGreaterThanOrEqual(normal.rhythm.pass)
    // En historia, acertar el 60% con "bien" basta para continuar.
    expect(0.6 * 0.6).toBeGreaterThanOrEqual(story.rhythm.pass)
  })

  it('en el Fenómeno del Niño al menos 3 frentes cruzan el centro por turno en ambos modos', () => {
    for (const mode of [normal, story]) {
      const maxAttackTime = DODGE_SECONDS * mode.combat.pace
      for (let turn = 0; turn < 6; turn++) {
        const waves = attackOf('nino', turn, 101 + turn * 37).filter((h) => h.kind === 'wave')
        const reachingCenter = waves.filter((w) => {
          if (maxAttackTime <= w.at) return false
          const x = waveX(w, maxAttackTime)
          return w.from === 'left' ? x > ARENA.w / 2 : x < ARENA.w / 2
        })
        expect(reachingCenter.length, `pace ${mode.combat.pace} turno ${turn}`).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('todos los jefes terminan en un ritmo ágil en normal y aún más rápido en Modo Historia', () => {
    const turnsToWin = (id: (typeof BOSS_IDS)[number], mode: typeof normal) => {
      const b = new Battle(id, lore.bosses[id], mode.combat, lore.combat, 7)
      for (let guard = 0; guard < 200 && b.phase !== 'victory'; guard++) {
        if (b.phase === 'intro' || b.phase === 'say') b.advance()
        else if (b.phase === 'menu' && id === 'eco') b.tune()
        else if (b.phase === 'tune') b.tuned(true, '')
        else if (b.phase === 'menu' || b.phase === 'phrase') b.talk(b.question.options.findIndex((o) => o.power === 'good'))
        else if (b.phase === 'dodge' && b.arena) {
          b.arena.neutralized = 3
          b.finishDodge()
        }
      }
      expect(b.phase).toBe('victory')
      return b.turn
    }
    for (const id of BOSS_IDS) {
      const nTurns = turnsToWin(id, normal)
      const sTurns = turnsToWin(id, story)
      expect(nTurns, id).toBeLessThanOrEqual(6)
      expect(sTurns, id).toBeLessThanOrEqual(nTurns)
    }
  })

  it('en el mundo el Modo Historia da margen amplio frente a ventisca y golpes', () => {
    const blizzardDrainPerSec = 16 * story.world.hurt
    expect(100 / blizzardDrainPerSec).toBeGreaterThan(15)
    const cartDamage = 12 * story.world.hurt
    expect(Math.ceil(story.world.rest / cartDamage)).toBeGreaterThanOrEqual(14)
  })
})

describe('aviso amable de Modo Historia tras derrotas seguidas', () => {
  it('sugiere el Modo Historia solo tras 2 derrotas seguidas contra el mismo jefe', () => {
    const s = () => useGameStore.getState()
    useGameStore.setState({ state: 'MENU' })
    s().begin()
    expect(STORY_PROMPT_LOSSES).toBe(2)

    expect(shouldOfferStory(s().progress, s().bossLosses, 'aduana')).toBe(false)
    expect(s().recordBossLoss('aduana')).toBe(1)
    expect(shouldOfferStory(s().progress, s().bossLosses, 'aduana')).toBe(false)

    // Perder contra otro jefe no suma a la racha del primero.
    expect(s().recordBossLoss('nino')).toBe(1)
    expect(shouldOfferStory(s().progress, s().bossLosses, 'aduana')).toBe(false)
    expect(shouldOfferStory(s().progress, s().bossLosses, 'nino')).toBe(false)

    // Segunda derrota contra el mismo jefe activa el aviso.
    expect(s().recordBossLoss('aduana')).toBe(2)
    expect(shouldOfferStory(s().progress, s().bossLosses, 'aduana')).toBe(true)

    // Si se activa el Modo Historia, deja de insistir.
    s().setStory(true)
    expect(shouldOfferStory(s().progress, s().bossLosses, 'aduana')).toBe(false)

    // Al volver a modo normal y ganar, la racha del jefe se reinicia.
    s().setStory(false)
    expect(s().startCombat('aduana')).toBe(true)
    s().winCombat({}, 0)
    expect(s().bossLosses.aduana).toBeUndefined()
    expect(s().bossLosses.nino).toBe(1)

    // Una nueva partida limpia todas las rachas.
    useGameStore.setState({ state: 'MENU' })
    s().begin()
    expect(s().bossLosses).toEqual({})
  })
})
