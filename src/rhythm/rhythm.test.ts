import { describe, expect, it } from 'vitest'
import { useGameStore } from '../store/gameStore'
import { notesOf, RHYTHM_IDS, SONGS, songSeconds } from './chart'
import { laneOf, rate, Score } from './judge'

const windows = { perfect: 0.05, good: 0.11 }
const note = (time: number, lane = 0) => ({ time, lane, pitch: 440 })

describe('juicio', () => {
  it('respeta los límites exactos de cada ventana', () => {
    for (const sign of [1, -1]) {
      expect(rate(0.05 * sign, windows)).toBe('perfect')
      expect(rate(0.051 * sign, windows)).toBe('good')
      expect(rate(0.11 * sign, windows)).toBe('good')
      expect(rate(0.111 * sign, windows)).toBeNull()
    }
  })

  it('cada pulsación consume una sola nota: la más cercana de su carril', () => {
    const s = new Score([note(1), note(1.08), note(1, 1)], windows)
    expect(s.press(0, 1.07)).toBe('perfect')
    expect(s.ratings).toEqual([null, 'perfect', null])
    expect(s.press(2, 1)).toBeNull()
    expect(s.press(0, 1.07)).toBe('good')
    expect(s.combo).toBe(2)
  })

  it('una nota perdida rompe el combo una vez', () => {
    const s = new Score([note(1), note(2)], windows)
    s.press(0, 1)
    expect(s.expire(2.11)).toEqual([])
    expect(s.expire(2.12)).toEqual([0])
    expect(s.expire(3)).toEqual([])
    expect(s).toMatchObject({ combo: 0, best: 1 })
    expect(s.accuracy).toBe(0.5)
  })

  it('acepta letras y flechas', () => {
    expect(['KeyD', 'KeyF', 'KeyJ', 'KeyK'].map(laneOf)).toEqual([0, 1, 2, 3])
    expect(['ArrowLeft', 'ArrowDown', 'ArrowUp', 'ArrowRight'].map(laneOf)).toEqual([0, 1, 2, 3])
    expect(laneOf('KeyA')).toBe(-1)
  })
})

describe.each(RHYTHM_IDS)('canción %s', (id) => {
  const song = SONGS[id]
  const notes = notesOf(song)

  it('tiene compases válidos y notas ordenadas', () => {
    for (const bar of song.bars) expect(bar).toMatch(/^[1-4.]{8}$/)
    notes.forEach((n, i) => expect(n.time).toBeGreaterThanOrEqual(notes[i - 1]?.time ?? 0))
    expect(notes.at(-1)?.time).toBeLessThan(songSeconds(song))
  })

  it('no repite carril más rápido que las ventanas', () => {
    for (let lane = 0; lane < 4; lane++) {
      const times = notes.filter((n) => n.lane === lane).map((n) => n.time)
      times.forEach((t, i) => { if (i > 0) expect(t - (times[i - 1] ?? 0)).toBeGreaterThan(windows.good * 2) })
    }
  })
})

it('superar la canción abre el portal y da su fragmento una sola vez', () => {
  const s = () => useGameStore.getState()
  useGameStore.setState({ state: 'MENU' })
  s().begin()
  expect(s().startRhythm('clic')).toBe(true)
  s().finishRhythm(false)
  expect(s().progress.fragments).toEqual([])
  s().startRhythm('clic')
  s().finishRhythm(true)
  expect(s().state).toBe('EXPLORING')
  expect(s().progress.fragments).toEqual([15])
  expect(s().progress.decisions['ritmo/clic']).toBe('superado')
})
