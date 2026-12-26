import { expect, it } from 'vitest'
import { lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'
import { finaleAt, RISE_SECONDS, STARS } from './finale'

it('la cinemática empieza en el jardín y termina con la constelación completa', () => {
  const start = finaleAt(0)
  expect(start.camera).toBe(0)
  expect(Math.max(...start.lights)).toBe(0)
  expect(finaleAt(9).line).toBe(0)
  const end = finaleAt(RISE_SECONDS)
  expect(end.camera).toBe(1)
  expect(end.line).toBe(1)
  expect(end.lights).toHaveLength(21)
  expect(Math.min(...end.lights)).toBe(1)
})

it('las 21 estrellas son distintas', () => {
  expect(new Set(STARS.map((s) => `${s.x.toFixed(3)},${s.y.toFixed(3)}`)).size).toBe(21)
})

it('la carta reserva el espacio de la dedicatoria', () => {
  expect(lore.letter.FINAL_SECRET_MESSAGE.length).toBeGreaterThan(0)
})

it('el final se puede volver a ver desde el árbol', () => {
  const s = () => useGameStore.getState()
  useGameStore.setState({ state: 'MENU' })
  s().begin()
  expect(s().startEnding()).toBe(false)
  for (let i = 1; i <= 21; i++) s().collectFragment(i)
  s().touchHeart()
  expect(s().state).toBe('ENDING')
  expect(s().progress.decisions['final/visto']).toBe('si')
  s().transition('EXPLORING')
  expect(s().state).toBe('EXPLORING')
  s().touchHeart()
  expect(s().state).toBe('ENDING')
})

it('las palabras de constelación del final generan trazos válidos sin alterar finale.ts', () => {
  expect(RISE_SECONDS).toBe(15)
  const mid = finaleAt(11.9)
  expect(mid.camera).toBe(1)
  expect(mid.line).toBeGreaterThan(0)
  expect(mid.line).toBeLessThan(1)
  expect(lore.constellation).toHaveLength(3)
})
