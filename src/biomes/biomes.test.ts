import { beforeEach, describe, expect, it } from 'vitest'
import { lore } from '../data/lore'
import { WALK_SPEED } from '../engine/Player'
import { reachable, TILE, TileMap } from '../engine/TileMap'
import { useGameStore, worldActive } from '../store/gameStore'
import { FRAGMENT_TOTAL } from '../store/save'
import { MELODIES } from './cine'
import { NOTE_SECONDS } from './cineRules'
import { BIOMES, biomeTally, buildBiome, FRAGMENT_RANGE } from './index'

const s = () => useGameStore.getState()

describe.each(BIOMES)('mapa de %s', (id) => {
  const map = new TileMap(buildBiome(id))
  const { data } = map
  for (const o of data.objects) if (o.goneWith || o.timer || o.kind === 'ice') data.collision[map.index(o.x, o.y)] = 0
  for (const b of data.bridges) {
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) data.collision[map.index(x, y)] = 0
  }
  // Con frío los lagos del bioma del clima se pueden cruzar.
  if (id === 'clima') data.ground.forEach((tile, i) => { if (tile === 'water') data.collision[i] = 0 })
  const area = reachable(map, data.spawn)
  const near = (x: number, y: number) =>
    [[0, 0], [0, 1], [1, 0], [-1, 0], [0, -1]].some(([dx = 0, dy = 0]) => area.has(map.index(x + dx, y + dy)))

  it('tiene borde sólido y aparición libre', () => {
    for (let x = 0; x < data.cols; x++) expect(map.isSolid(x, 0) && map.isSolid(x, data.rows - 1)).toBe(true)
    for (let y = 0; y < data.rows; y++) expect(map.isSolid(0, y) && map.isSolid(data.cols - 1, y)).toBe(true)
    expect(map.isSolid(data.spawn.x, data.spawn.y)).toBe(false)
  })

  it('todo lo importante es alcanzable y tiene contenido', () => {
    for (const o of data.objects) {
      if (!o.action) continue
      expect(near(o.x, o.y), o.id).toBe(true)
      if (o.action.type === 'dialogue') expect(lore.dialogues[o.action.id], o.action.id).toBeDefined()
      if (o.action.type === 'puzzle') expect(lore.puzzles[o.action.id], o.action.id).toBeDefined()
      if (o.action.type === 'travel') expect(map.isSolid(o.x, o.y + 1), `${o.id} llegada`).toBe(false)
    }
    for (const p of data.pickups) expect(area.has(map.index(p.x, p.y)), p.id).toBe(true)
  })

  it('no repite identificadores ni superpone objetos', () => {
    const ids = [...data.objects, ...data.pickups].map((o) => o.id)
    expect(new Set(ids).size).toBe(ids.length)
    const solid = data.objects.filter((o) => o.kind !== 'arch').map((o) => `${o.x},${o.y}`)
    expect(new Set(solid).size).toBe(solid.length)
  })
})

describe('viajes', () => {
  beforeEach(() => {
    useGameStore.setState({ state: 'MENU' })
    s().begin()
  })

  it('las zonas forman un camino de ida y vuelta', () => {
    const exits = (id: (typeof BIOMES)[number]) =>
      buildBiome(id).objects.flatMap((o) => (o.action?.type === 'travel' ? [o.action.to] : []))
    BIOMES.forEach((id, i) => {
      const next = BIOMES[i + 1]
      if (!next) return
      expect(exits(id)).toContain(next)
      expect(exits(next)).toContain(id)
    })
  })

  it('los fragmentos se reparten sin huecos', () => {
    const all = BIOMES.flatMap((id) => {
      const [a, b] = FRAGMENT_RANGE[id]
      return Array.from({ length: b - a + 1 }, (_, i) => a + i)
    })
    expect(all).toEqual(Array.from({ length: FRAGMENT_TOTAL }, (_, i) => i + 1))
  })

  it('un portal sellado no deja pasar', () => {
    expect(s().travel('fruteria', 'llave/x')).toBe(false)
    expect(s().transit).toBeNull()
  })

  it('viajar detiene el mundo y cambia de zona al llegar', () => {
    expect(s().travel('fruteria')).toBe(true)
    expect(worldActive(s())).toBe(false)
    expect(s().travel('clima')).toBe(false)
    s().arrive()
    expect(s().progress).toMatchObject({ biome: 'fruteria', position: null })
    s().endTransit()
    expect(worldActive(s())).toBe(true)
  })

  it('cuenta lo encontrado en cada zona', () => {
    s().collectFragment(2)
    s().collectFragment(5)
    const planted = buildBiome('campus').pickups.filter((p) => p.loot.type === 'mamoncillo').length
    s().collect('campus/m0', { type: 'mamoncillo' })
    expect(biomeTally('campus', s().progress)).toMatchObject({ fragments: { found: 1, total: 4 }, mamoncillos: { found: 1, total: planted } })
    expect(biomeTally('fruteria', s().progress).fragments.found).toBe(1)
  })
})

describe('melodías del cine', () => {
  const map = new TileMap(buildBiome('cine'))
  it('cada nota se alcanza a tiempo caminando', () => {
    for (const { key, notes } of MELODIES) {
      notes.forEach((note, i) => {
        expect(map.isSolid(note.x, note.y), key).toBe(false)
        const before = notes[i - 1]
        if (before) expect((Math.hypot(note.x - before.x, note.y - before.y) * TILE) / WALK_SPEED, `${key} nota ${i}`).toBeLessThan(NOTE_SECONDS * 0.85)
      })
      expect(lore.dialogues[`eco-${key.at(-1)}`]).toBeDefined()
    }
  })
})
