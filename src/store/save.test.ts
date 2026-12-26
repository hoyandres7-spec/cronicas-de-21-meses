import { beforeEach, describe, expect, it } from 'vitest'
import { useGameStore, worldActive } from './gameStore'
import { CORRUPT_KEY, newProgress, readSave, SAVE_KEY, writeSave } from './save'

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  }
}

describe('guardado', () => {
  it('recupera exactamente lo guardado', () => {
    const storage = memory()
    const progress = {
      ...newProgress(), position: { x: 12.5, y: 80 }, fragments: [1, 21], mamoncillos: 7,
      inventory: { cafe: 2 }, decisions: { saludo: 'broma' }, energy: 40, playSeconds: 90.5,
    }
    expect(writeSave(storage, progress)).toBe(true)
    expect(readSave(storage)).toEqual(progress)
  })

  it.each([
    ['JSON roto', '{oops'],
    ['otra versión', JSON.stringify({ version: 2, progress: newProgress() })],
    ['fragmento 22', JSON.stringify({ version: 1, progress: { ...newProgress(), fragments: [22] } })],
    ['repetidos', JSON.stringify({ version: 1, progress: { ...newProgress(), fragments: [3, 3] } })],
    ['energía negativa', JSON.stringify({ version: 1, progress: { ...newProgress(), energy: -1 } })],
  ])('aparta una partida dañada: %s', (_, text) => {
    const storage = memory({ [SAVE_KEY]: text })
    expect(readSave(storage)).toBeNull()
    expect(storage.data.get(CORRUPT_KEY)).toBe(text)
    expect(storage.data.has(SAVE_KEY)).toBe(false)
  })

  it('sigue funcionando si el navegador bloquea el almacenamiento', () => {
    const fail = () => { throw new Error('bloqueado') }
    const storage = { getItem: fail, setItem: fail, removeItem: fail }
    expect(readSave(storage)).toBeNull()
    expect(writeSave(storage, newProgress())).toBe(false)
  })
})

describe('progreso', () => {
  beforeEach(() => {
    useGameStore.setState({ state: 'MENU', paused: false, panel: null })
    useGameStore.getState().begin()
  })
  const store = () => useGameStore.getState()

  it('cada fragmento cuenta una sola vez', () => {
    expect(store().collectFragment(5)).toBe(true)
    expect(store().collectFragment(5)).toBe(false)
    expect(store().collectFragment(0)).toBe(false)
    expect(store().collectFragment(22)).toBe(false)
    store().collectFragment(2)
    expect(store().progress.fragments).toEqual([2, 5])
  })

  it('no permite gastar objetos que no hay', () => {
    store().changeItem('cafe', 1)
    expect(store().changeItem('cafe', -2)).toBe(false)
    expect(store().changeItem('cafe', -1)).toBe(true)
    expect(store().progress.inventory).toEqual({})
  })

  it('limita la energía', () => {
    store().changeEnergy(50)
    expect(store().progress.energy).toBe(100)
    store().changeEnergy(-500)
    expect(store().progress.energy).toBe(0)
  })

  it('una partida nueva no hereda la anterior', () => {
    store().addMamoncillos(9)
    store().transition('MENU')
    store().begin()
    expect(store().progress).toEqual(newProgress())
  })

  it('los paneles detienen el mundo y la pausa los cierra', () => {
    expect(worldActive(store())).toBe(true)
    store().togglePanel('codex')
    expect(worldActive(store())).toBe(false)
    store().setPaused(true)
    expect(store().panel).toBeNull()
    store().togglePanel('codex')
    expect(store().panel).toBeNull()
  })
})
