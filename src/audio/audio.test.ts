import { beforeEach, describe, expect, it } from 'vitest'
import { useGameStore } from '../store/gameStore'
import { audio, EFFECTS } from './AudioManager'
import { cueFor, trackFor } from './cues'
import { soundsAt, type TrackId, TRACKS } from './music'
import { DEFAULT_SOUND, readSound, writeSound } from './settings'

const ids = Object.keys(TRACKS) as TrackId[]
const melody = (id: TrackId) => Array.from({ length: TRACKS[id].steps * 8 }, (_, i) => soundsAt(TRACKS[id], i).lead)

describe('música', () => {
  it('cada pista tiene melodía propia, acordes y silencios', () => {
    for (const id of ids) {
      const notes = melody(id)
      const sung = notes.filter((n) => n !== null)
      expect(sung.length, id).toBeGreaterThan(notes.length * 0.2)
      expect(sung.length, id).toBeLessThan(notes.length)
      expect(new Set(sung).size, id).toBeGreaterThanOrEqual(3)
      expect(soundsAt(TRACKS[id], 0).chord).toEqual(TRACKS[id].chords[0])
    }
    expect(new Set(ids.map((id) => JSON.stringify(melody(id)))).size).toBe(ids.length)
  })

  it('el estado elige la pista', () => {
    const { progress } = useGameStore.getState()
    expect(trackFor({ state: 'EXPLORING', progress: { ...progress, biome: 'cine' } })).toBe('cine')
    expect(trackFor({ state: 'COMBAT', progress })).toBe('combate')
    expect(trackFor({ state: 'ENDING', progress })).toBe('final')
  })
})

describe('señales', () => {
  const s = () => useGameStore.getState()
  const during = (action: () => void) => {
    const before = s()
    action()
    return cueFor(s(), before)
  }
  beforeEach(() => {
    useGameStore.setState({ state: 'MENU' })
    s().begin()
  })

  it('cada acción importante tiene su sonido', () => {
    expect(during(() => useGameStore.setState({ progress: { ...s().progress, fragments: [1] } }))).toBe('fragment')
    expect(during(() => s().addMamoncillos(1))).toBe('item')
    expect(during(() => s().changeItem('cafe', 1))).toBe('item')
    expect(during(() => s().changeItem('cafe', -1))).toBeNull()
    expect(during(() => s().decide('jefe/eco', 'superado'))).toBe('victory')
    expect(during(() => s().decide('acertijo/cofre', 'resuelto'))).toBe('solve')
    expect(during(() => s().travel('cine'))).toBe('portal')
    expect(during(() => s().changeEnergy(-1))).toBeNull()
  })

  it('cargar una partida no dispara sonidos', () => {
    const before = s()
    useGameStore.setState({ state: 'MENU' })
    s().begin({ ...s().progress, fragments: [1, 2, 3] })
    expect(cueFor(s(), before)).toBeNull()
  })
})

it('antes de desbloquear, todo es silencioso y seguro', () => {
  for (const name of EFFECTS) audio.effect(name)
  audio.note(440)
  audio.letter(440, 1)
  audio.playTrack('cine')
  audio.setExclusive(true)
  audio.setExclusive(false)
  expect(audio.engine).toBeNull()
})

it('la preferencia de volumen se guarda y tolera datos dañados', () => {
  let stored: string | null = null
  const storage = { getItem: () => stored, setItem: (_: string, value: string) => { stored = value } }
  expect(readSound(storage)).toEqual(DEFAULT_SOUND)
  writeSound(storage, { volume: 0.2, muted: true })
  expect(readSound(storage)).toEqual({ volume: 0.2, muted: true })
  stored = '{"volume":9}'
  expect(readSound(storage)).toEqual(DEFAULT_SOUND)
})
