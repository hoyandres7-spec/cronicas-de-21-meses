import { describe, expect, it } from 'vitest'
import { DASH_COOLDOWN, DASH_SPEED, DASH_TIME, Player, type PlayerIntent, WALK_SPEED } from './Player'
import { STEP } from './FixedStep'
import { TileMap } from './TileMap'
import { stickDirection } from './touch'

const SIDE = 60
const cells = SIDE * SIDE
const field = new TileMap({
  id: 'campus', cols: SIDE, rows: SIDE, spawn: { x: 30, y: 30 },
  ground: Array.from({ length: cells }, () => 'grass' as const),
  decoration: Array.from({ length: cells }, () => 'none' as const),
  collision: new Uint8Array(cells), objects: [], pickups: [], bridges: [],
})

const intent = (x = 0, y = 0, extra: Partial<PlayerIntent> = {}): PlayerIntent => {
  const l = Math.hypot(x, y) || 1
  return { direction: { x: x / l, y: y / l }, dash: false, interact: false, ...extra }
}
const run = (p: Player, seconds: number, i: PlayerIntent) => {
  for (let n = 0; n < Math.round(seconds / STEP); n++) p.update(STEP, field, i)
}

describe('Player', () => {
  it('camina igual de rápido en las 8 direcciones', () => {
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
      const p = new Player({ x: 30, y: 30 })
      run(p, 1, intent(x, y))
      const before = p.feet
      run(p, 1, intent(x, y))
      expect(Math.hypot(p.feet.x - before.x, p.feet.y - before.y)).toBeCloseTo(WALK_SPEED, 0)
    }
  })

  it('mira hacia donde camina y vuelve al reposo', () => {
    const p = new Player({ x: 30, y: 30 })
    run(p, 0.2, intent(-1, 0))
    expect([p.facing, p.pose]).toEqual(['left', 'walk'])
    run(p, 0.2, intent(-1, 1))
    expect(p.facing).toBe('left')
    run(p, 0.2, intent(0, -1))
    expect(p.facing).toBe('up')
    run(p, 0.5, intent())
    expect(p.pose).toBe('idle')
  })

  it('el dash avanza lo previsto, deja estela y respeta el enfriamiento', () => {
    const p = new Player({ x: 30, y: 30 })
    const start = p.feet.y
    p.update(STEP, field, intent(0, 0, { dash: true }))
    expect(p.dashing).toBe(true)
    run(p, DASH_TIME - STEP, intent())
    expect(p.feet.y - start).toBeGreaterThan(DASH_SPEED * DASH_TIME * 0.9)
    expect(p.ghosts.length).toBeGreaterThan(2)
    run(p, 0.1, intent())
    p.update(STEP, field, intent(0, 0, { dash: true }))
    expect(p.dashing).toBe(false)
    run(p, DASH_COOLDOWN, intent())
    expect(p.ghosts).toHaveLength(0)
    expect(p.dashCharge).toBe(1)
    p.update(STEP, field, intent(0, 0, { dash: true }))
    expect(p.dashing).toBe(true)
  })

  it('un golpe empuja una vez y protege un segundo', () => {
    const p = new Player({ x: 30, y: 30 })
    const x = p.feet.x
    expect(p.knock({ x: x + 10, y: p.feet.y })).toBe(true)
    expect(p.knock({ x: x + 10, y: p.feet.y })).toBe(false)
    run(p, 0.5, intent())
    expect(p.feet.x).toBeLessThan(x - 15)
    run(p, 0.6, intent())
    expect(p.safe).toBe(false)
  })

  it('sin energía no hay dash', () => {
    const p = new Player({ x: 30, y: 30 })
    p.canDash = false
    p.update(STEP, field, intent(1, 0, { dash: true }))
    expect(p.dashing).toBe(false)
  })

  it('se detiene un momento al interactuar', () => {
    const p = new Player({ x: 30, y: 30 })
    p.update(STEP, field, intent(1, 0, { interact: true }))
    expect(p.pose).toBe('interact')
    run(p, 0.5, intent(1, 0))
    expect(p.pose).toBe('walk')
  })
})

describe('mando táctil', () => {
  it('tiene zona muerta y entrega direcciones unitarias', () => {
    expect(stickDirection(4, 4, 44)).toEqual({ x: 0, y: 0 })
    expect(stickDirection(40, 3, 44)).toEqual({ x: 1, y: 0 })
    const diagonal = stickDirection(-30, 28, 44)
    expect(diagonal.x).toBeLessThan(0)
    expect(Math.hypot(diagonal.x, diagonal.y)).toBeCloseTo(1)
  })
})
