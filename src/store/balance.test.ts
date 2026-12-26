import { expect, it } from 'vitest'
import { Arena } from '../combat/Arena'
import { attackOf } from '../combat/hazards'
import { balance } from './balance'
import { isStory, tuning, useGameStore } from './gameStore'

const normal = balance(false)
const story = balance(true)

it('el Modo Historia nunca es más difícil', () => {
  for (const key of ['perfect', 'good'] as const) expect(story.rhythm[key]).toBeGreaterThan(normal.rhythm[key])
  expect(story.rhythm.pass).toBeLessThan(normal.rhythm.pass)
  for (const key of ['damage', 'pace'] as const) expect(story.combat[key]).toBeLessThan(normal.combat[key])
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
