import { expect, it } from 'vitest'
import type { Light } from './Lighting'
import { Reveal } from './Reveal'

const torch = (angle: number): Light => ({ x: 0, y: 0, radius: 180, tint: '', intensity: 1, cone: { angle, spread: 1.25 } })

it('una pista exige luz sostenida y avisa una sola vez', () => {
  const r = new Reveal()
  const at = { x: 100, y: 0 }
  for (let i = 0; i < 30; i++) expect(r.update('a', at, torch(0), 1 / 60)).toBe(false)
  const half = r.progress('a')
  for (let i = 0; i < 30; i++) r.update('a', at, torch(Math.PI), 1 / 60)
  expect(r.progress('a')).toBeLessThan(half)
  let reveals = 0
  for (let i = 0; i < 120; i++) if (r.update('a', at, torch(0), 1 / 60)) reveals++
  expect(reveals).toBe(1)
  expect(r.progress('a')).toBe(1)
})

it('no se revela nada fuera del alcance', () => {
  const r = new Reveal()
  for (let i = 0; i < 200; i++) r.update('a', { x: 200, y: 0 }, torch(0), 1 / 60)
  expect(r.progress('a')).toBe(0)
})
