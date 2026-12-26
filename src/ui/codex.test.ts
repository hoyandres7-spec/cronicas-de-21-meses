import { expect, it } from 'vitest'
import { lore } from '../data/lore'
import { playTime, wordGlow, wordShape } from './constellation'

it('las palabras brillan una tras otra y terminan completas', () => {
  expect(wordGlow(0, 3, 21)).toEqual([0, 0, 0])
  expect(wordGlow(7, 3, 21)).toEqual([1, 0, 0])
  expect(wordGlow(21, 3, 21)).toEqual([1, 1, 1])
  let before = -1
  for (let i = 0; i <= 21; i++) {
    const sum = wordGlow(i, 3, 21).reduce((a, b) => a + b, 0)
    expect(sum).toBeGreaterThan(before)
    before = sum
  }
})

it('cada palabra de la constelación se puede dibujar', () => {
  for (const word of lore.constellation) expect(wordShape(word).stars.length).toBeGreaterThan(8)
  expect(() => wordShape('XYZ')).toThrow()
})

it('hay 21 fragmentos con títulos e iconos distintos', () => {
  expect(new Set(lore.fragments.map((f) => f.title)).size).toBe(21)
  expect(new Set(lore.fragments.map((f) => f.icon)).size).toBe(21)
})

it('formatea el tiempo de juego', () => {
  expect(playTime(3725)).toEqual({ hours: 1, minutes: 2 })
})
