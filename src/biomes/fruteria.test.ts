import { expect, it } from 'vitest'
import { WALK_SPEED } from '../engine/Player'
import { TILE, TileMap } from '../engine/TileMap'
import { BUNCHES, buildFruteria, LANES, TIMED_GATES } from './fruteria'
import { balance } from '../store/balance'
import { cartY } from './fruteriaRules'

const MISSION_SECONDS = balance(false).world.missionSeconds

const map = new TileMap(buildFruteria())

/** Distancia caminando entre dos tiles, por anchura. */
function steps(from: readonly [number, number], to: readonly [number, number]): number {
  const seen = new Map([[map.index(...from), 0]])
  const queue: (readonly [number, number])[] = [from]
  for (const [x, y] of queue) {
    const d = seen.get(map.index(x, y)) ?? 0
    if (x === to[0] && y === to[1]) return d
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
      if (map.isSolid(nx, ny) || seen.has(map.index(nx, ny))) continue
      seen.set(map.index(nx, ny), d + 1)
      queue.push([nx, ny])
    }
  }
  return Infinity
}

it('los carritos se mantienen en su carril', () => {
  for (const lane of LANES) {
    for (let t = 0; t < 60; t += 0.1) {
      const y = cartY(lane, t)
      expect(y).toBeGreaterThanOrEqual(lane.from)
      expect(y).toBeLessThanOrEqual(lane.to)
      expect(map.isSolid(lane.x, Math.floor(y))).toBe(false)
    }
  }
})

it('la misión se puede ganar caminando, con margen y sin dash', () => {
  const permute = (rest: readonly (readonly [number, number])[], at: readonly [number, number]): number =>
    rest.length === 0 ? 0 : Math.min(...rest.map((b) => steps(at, b) + permute(rest.filter((r) => r !== b), b)))
  const seconds = (permute(BUNCHES, [34, 9]) * TILE) / WALK_SPEED
  expect(seconds).toBeLessThan(MISSION_SECONDS * 0.85)
  expect(seconds).toBeGreaterThan(MISSION_SECONDS * 0.4)
})

it('la reja cronometrada da tiempo a pasar desde ambos lados', () => {
  for (const gate of TIMED_GATES) {
    const bars = map.data.objects.find((o) => o.timer === gate.id)
    if (!bars) throw new Error('placa sin reja')
    expect(gate.plates.some((p) => p.y < bars.y) && gate.plates.some((p) => p.y > bars.y)).toBe(true)
    for (const plate of gate.plates) {
      expect(((Math.abs(bars.y - plate.y) + 1) * TILE) / WALK_SPEED).toBeLessThan(gate.seconds * 0.6)
      for (let i = 0; i < 3; i++) expect(map.isSolid(plate.x + i, plate.y)).toBe(false)
    }
  }
})
