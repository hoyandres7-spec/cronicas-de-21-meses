import { beforeEach, describe, expect, it } from 'vitest'
import { lore } from '../data/lore'
import { useGameStore } from './gameStore'
import { buffs, ITEM_IDS } from './items'

const s = () => useGameStore.getState()

describe('objetos', () => {
  beforeEach(() => {
    useGameStore.setState({ state: 'MENU' })
    s().begin()
  })

  it('todos tienen texto', () => {
    for (const id of ITEM_IDS) expect(lore.items[id]?.description).toBeTruthy()
  })

  it('el café da energía y velocidad por tiempo limitado', () => {
    s().changeEnergy(-50)
    s().changeItem('cafe', 1)
    expect(s().useItem('cafe')).toBe(true)
    expect(s().progress.energy).toBe(80)
    expect(s().progress.inventory).toEqual({})
    expect(s().activeBuffs).toEqual(['speed'])
    s().tickBuffs(19)
    expect(buffs.has('speed')).toBe(true)
    s().tickBuffs(2)
    expect(s().activeBuffs).toEqual([])
  })

  it('la pasta no se desperdicia con la energía llena', () => {
    s().changeItem('pasta', 1)
    expect(s().useItem('pasta')).toBe(false)
    s().changeEnergy(-90)
    expect(s().useItem('pasta')).toBe(true)
    expect(s().progress.energy).toBe(100)
  })

  it('no usa lo que no tiene ni gasta los objetos clave', () => {
    expect(s().useItem('helado')).toBe(false)
    s().changeItem('bolsa', 1)
    expect(s().useItem('bolsa')).toBe(false)
    expect(s().progress.inventory).toEqual({ bolsa: 1 })
  })

  it('un hallazgo solo se recoge una vez, también al recargar', () => {
    expect(s().collect('garden/m1', { type: 'mamoncillo' })).toBe(true)
    expect(s().collect('garden/m1', { type: 'mamoncillo' })).toBe(false)
    expect(s().progress.mamoncillos).toBe(1)
    const saved = s().progress
    s().transition('MENU')
    s().begin(saved)
    expect(s().collect('garden/m1', { type: 'mamoncillo' })).toBe(false)
  })

  it('una partida nueva empieza sin efectos activos', () => {
    s().changeItem('cafe', 1)
    s().useItem('cafe')
    s().transition('MENU')
    s().begin()
    expect(s().activeBuffs).toEqual([])
    expect(buffs.list()).toEqual([])
  })
})
