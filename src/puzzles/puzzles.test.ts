import { beforeEach, describe, expect, it } from 'vitest'
import { lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'
import { move, press, sameOrder, shuffled, solveSwitches } from './logic'

const s = () => useGameStore.getState()

describe('acertijos', () => {
  beforeEach(() => {
    useGameStore.setState({ state: 'MENU' })
    s().begin()
  })

  it('todos los del juego tienen solución y no empiezan resueltos', () => {
    for (const [id, puzzle] of Object.entries(lore.puzzles)) {
      if (puzzle.type === 'order') expect(sameOrder(shuffled(puzzle.items), puzzle.items), id).toBe(false)
      if (puzzle.type === 'switches') expect(solveSwitches(puzzle.start, puzzle.links)?.length, id).toBeGreaterThan(1)
    }
  })

  it.each([3, 4, 5, 6])('mezcla %i pistas sin perder ninguna', (n) => {
    const items = Array.from({ length: n }, (_, i) => String(i))
    expect([...shuffled(items)].sort()).toEqual(items)
    expect(shuffled(items)).not.toEqual(items)
  })

  it('mover fuera de la lista no cambia nada', () => {
    expect(move(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
    expect(move(['a', 'b'], 0, 1)).toEqual(['b', 'a'])
  })

  it('pulsar dos veces deshace', () => {
    const links = [[1], [0, 2], [1]]
    expect(press(press([true, false, false], links, 1), links, 1)).toEqual([true, false, false])
  })

  it('resolver premia una sola vez y vuelve a explorar', () => {
    const [id, puzzle] = Object.entries(lore.puzzles)[0] ?? []
    if (!id || !puzzle) throw new Error('sin acertijos')
    expect(s().startPuzzle(id)).toBe(true)
    expect(s().state).toBe('PUZZLE')
    s().solvePuzzle()
    expect(s().state).toBe('EXPLORING')
    expect(s().progress.decisions[`acertijo/${id}`]).toBe('resuelto')
    expect(s().startPuzzle(id)).toBe(false)
  })

  it('salir sin resolver no premia', () => {
    const id = Object.keys(lore.puzzles)[0] ?? ''
    s().startPuzzle(id)
    s().leavePuzzle()
    expect(s().state).toBe('EXPLORING')
    expect(s().startPuzzle(id)).toBe(true)
  })
})
