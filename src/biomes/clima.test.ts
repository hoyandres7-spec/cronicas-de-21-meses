import { expect, it } from 'vitest'
import { TileMap } from '../engine/TileMap'
import { buildClima, CHECKPOINTS, SHADES } from './clima'
import { applyClimate, type Climate } from './climaRules'

const maps: Record<Climate, TileMap> = { frio: new TileMap(buildClima()), calor: new TileMap(buildClima()) }
applyClimate(maps.frio, 'frio')
applyClimate(maps.calor, 'calor')

/** Celdas alcanzables desde un punto; `toggles` permite cambiar el clima. */
function explore(from: { x: number; y: number }, start: Climate, toggles: boolean): Map<string, number> {
  const seen = new Map<string, number>([[`${from.x},${from.y},${start}`, 0]])
  const queue: [number, number, Climate, number][] = [[from.x, from.y, start, 0]]
  // Búsqueda 0-1: caminar es gratis, cambiar el clima cuesta uno.
  while (queue.length > 0) {
    const next = queue.shift()
    if (!next) break
    const [x, y, climate, cost] = next
    if (cost > (seen.get(`${x},${y},${climate}`) ?? Infinity)) continue
    const other: Climate = climate === 'frio' ? 'calor' : 'frio'
    const go = (nx: number, ny: number, c: Climate, total: number) => {
      const key = `${nx},${ny},${c}`
      if (maps[c].isSolid(nx, ny) || total >= (seen.get(key) ?? Infinity)) return
      seen.set(key, total)
      if (total === cost) queue.unshift([nx, ny, c, total])
      else queue.push([nx, ny, c, total])
    }
    go(x + 1, y, climate, cost)
    go(x - 1, y, climate, cost)
    go(x, y + 1, climate, cost)
    go(x, y - 1, climate, cost)
    if (toggles) go(x, y, other, cost + 1)
  }
  return seen
}

const rooms = [[1, 2], [2, 3], [3, 4]] as const

it.each(rooms)('la sala que empieza en %i exige alternar los dos climas', (from, to) => {
  const a = CHECKPOINTS[from]
  const b = CHECKPOINTS[to]
  if (!a || !b) throw new Error('sala sin entrada')
  const end = (seen: Map<string, number>) => Math.min(...(['frio', 'calor'] as const).map((c) => seen.get(`${b.x},${b.y},${c}`) ?? Infinity))
  expect(end(explore(a, 'frio', false))).toBe(Infinity)
  expect(end(explore(a, 'calor', false))).toBe(Infinity)
  const cost = end(explore(a, 'frio', true))
  expect(cost).toBeGreaterThanOrEqual(from)
  expect(cost).toBeLessThan(9)
})

it('se puede volver desde cualquier punto y recoger todo', () => {
  const spawn = maps.frio.data.spawn
  const seen = explore(spawn, 'frio', true)
  for (const p of maps.frio.data.pickups) expect(seen.has(`${p.x},${p.y},frio`) || seen.has(`${p.x},${p.y},calor`), p.id).toBe(true)
  const last = CHECKPOINTS.at(-1)
  if (!last) throw new Error('sin salida')
  for (const climate of ['frio', 'calor'] as const) expect(explore(last, climate, true).has(`${spawn.x},${spawn.y},frio`)).toBe(true)
  for (const key of seen.keys()) {
    const [x = '0', y = '0', climate] = key.split(',')
    // Ninguna celda deja a Vanesa encerrada.
    if (Number(x) % 3 || Number(y) % 5) continue
    expect(explore({ x: Number(x), y: Number(y) }, climate as Climate, true).has(`${spawn.x},${spawn.y},frio`), key).toBe(true)
  }
})

it('las sombras se pisan con calor', () => {
  for (const z of SHADES) expect(maps.calor.isSolid(z.x, z.y)).toBe(false)
})
