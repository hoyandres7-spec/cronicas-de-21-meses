import { describe, expect, it, vi } from 'vitest'
import { useGameStore } from '../store/gameStore'
import { notesOf, RHYTHM_IDS, SONGS, songSeconds } from './chart'
import { laneOf, rate, Score } from './judge'
import { beatPulse, highwayRow, makeHighwayLayout, perspectiveDepth, RhythmGame } from './RhythmGame'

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

describe('perspectiva, pulso BPM y calibración de latencia', () => {
  it('calcula profundidad y carriles crecientes desde el horizonte hasta la línea', () => {
    const layout = makeHighwayLayout(1280, 720)
    const top = highwayRow(layout, 0)
    const mid = highwayRow(layout, 0.5)
    const hit = highwayRow(layout, 1)
    expect(perspectiveDepth(0)).toBe(0)
    expect(perspectiveDepth(1)).toBe(1)
    expect(top.y).toBeLessThan(mid.y)
    expect(mid.y).toBeLessThan(hit.y)
    expect(top.halfW).toBeLessThan(mid.halfW)
    expect(mid.halfW).toBeLessThan(hit.halfW)
    expect(hit.scale).toBe(1)
  })

  it('beatPulse alcanza 1 en cada pulso del BPM y decae suavemente', () => {
    const beat = 60 / SONGS.clic.bpm
    expect(beatPulse(0, SONGS.clic.bpm)).toBeCloseTo(1, 5)
    expect(beatPulse(beat, SONGS.clic.bpm)).toBeCloseTo(1, 5)
    expect(beatPulse(beat * 0.5, SONGS.clic.bpm)).toBeLessThan(0.2)
  })

  it('audioOffsetMs se acota a [-250, 250] ms y compensa el reloj de RhythmGame', () => {
    const s = useGameStore.getState()
    s.setAudioOffsetMs(420)
    expect(useGameStore.getState().audioOffsetMs).toBe(250)
    s.setAudioOffsetMs(-999)
    expect(useGameStore.getState().audioOffsetMs).toBe(-250)
    s.setAudioOffsetMs(84.6)
    expect(useGameStore.getState().audioOffsetMs).toBe(85)
    s.setAudioOffsetMs(0)

    vi.stubGlobal('window', {
      matchMedia: () => ({ matches: false }),
      devicePixelRatio: 1,
    })
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', () => {})

    const canvas = {
      clientWidth: 800,
      clientHeight: 600,
      width: 800,
      height: 600,
      getContext: () => ({}),
    } as unknown as HTMLCanvasElement

    let offset = 0
    const game = new RhythmGame(canvas, SONGS.latido, windows, () => offset)
    const t0 = game.time
    offset = 120
    const tShifted = game.time
    expect(t0 - tShifted).toBeCloseTo(0.12, 2)
    game.dispose()
    vi.unstubAllGlobals()
  })
})
