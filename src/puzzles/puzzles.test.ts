import { beforeEach, describe, expect, it } from 'vitest'
import { lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'
import {
  connect,
  deductionHint,
  hintTierFor,
  lockHint,
  move,
  orderHint,
  press,
  sameOrder,
  shuffled,
  solveSwitches,
  switchHint,
} from './logic'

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

  it('el tablero exige las cuatro pistas y abre el puente', () => {
    expect(s().startPuzzle('algoritmo')).toBe(false)
    for (const id of ['pista-albert', 'pista-red', 'pista-cancion', 'pista-velas']) {
      s().startDialogue(id)
      for (let i = 0; i < 9 && s().dialogue; i++) s().advanceDialogue()
    }
    expect(s().progress.fragments).toEqual([1, 2, 3])
    expect(s().travel('fruteria', 'puente/fruteria')).toBe(false)
    expect(s().startPuzzle('algoritmo')).toBe(true)
    s().solvePuzzle()
    expect(s().progress.fragments).toEqual([1, 2, 3, 4])
    expect(s().travel('fruteria', 'puente/fruteria')).toBe(true)
  })

  it('cada pista tiene una sola conexión', () => {
    const links = connect(connect({}, 'a', '1'), 'b', '1')
    expect(links).toEqual({ b: '1' })
    expect(connect(links, 'b', '2')).toEqual({ b: '2' })
  })

  it('salir sin resolver no premia', () => {
    const id = Object.keys(lore.puzzles)[0] ?? ''
    s().startPuzzle(id)
    s().leavePuzzle()
    expect(s().state).toBe('EXPLORING')
    expect(s().startPuzzle(id)).toBe(true)
  })
})

describe('pistas visuales progresivas', () => {
  it('hintTierFor escala en 3 y 4+ fallos', () => {
    expect(hintTierFor(0)).toBe(0)
    expect(hintTierFor(2)).toBe(0)
    expect(hintTierFor(3)).toBe(1)
    expect(hintTierFor(4)).toBe(2)
    expect(hintTierFor(9)).toBe(2)
  })

  it('lockHint sugiere el giro más corto progresivamente', () => {
    const wheels = [['a', 'b', 'c', 'd'], ['x', 'y', 'z', 'w']]
    const solution = ['d', 'y']
    expect(lockHint(wheels, [0, 0], solution, 0).nudge).toEqual([0, 0])
    expect(lockHint(wheels, [0, 0], solution, 1).nudge).toEqual([-1, 0])
    expect(lockHint(wheels, [0, 0], solution, 2).nudge).toEqual([-1, 1])
  })

  it('orderHint marca aciertos y sugiere dirección de movimiento', () => {
    const solution = ['1', '2', '3', '4']
    const current = ['1', '3', '4', '2']
    expect(orderHint(current, solution, 1)).toEqual({
      correct: [true, false, false, false],
      nudge: [0, 1, 0, 0],
    })
    expect(orderHint(current, solution, 2)).toEqual({
      correct: [true, false, false, false],
      nudge: [0, 1, 1, -1],
    })
  })

  it('deductionHint clasifica aciertos, errores y sugiere pareja en nivel 2', () => {
    const pairs = [
      { clue: 'A', meaning: '1' },
      { clue: 'B', meaning: '2' },
    ]
    const links = { A: '1', B: '3' }
    expect(deductionHint(pairs, links, 0)).toEqual({ correctClues: [], wrongClues: [], targetFor: {} })
    expect(deductionHint(pairs, links, 1)).toEqual({ correctClues: ['A'], wrongClues: ['B'], targetFor: {} })
    expect(deductionHint(pairs, links, 2)).toEqual({
      correctClues: ['A'],
      wrongClues: ['B'],
      targetFor: { B: '2' },
    })
  })

  it('switchHint devuelve la siguiente pulsación óptima solo desde nivel 1', () => {
    const faroles = lore.puzzles.faroles
    if (faroles?.type !== 'switches') throw new Error('falta faroles')
    expect(switchHint(faroles.start, faroles.links, 0)).toBeNull()
    const next = switchHint(faroles.start, faroles.links, 1)
    expect(next).not.toBeNull()
    expect(next).toBeGreaterThanOrEqual(0)
    expect(next).toBeLessThan(faroles.start.length)
    expect(switchHint(faroles.start.map(() => true), faroles.links, 2)).toBeNull()
  })
})
