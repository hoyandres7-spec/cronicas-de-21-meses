import type { Vec2 } from '../types/game'
import type { BossId } from './schema'

export const ARENA = { w: 220, h: 104 }
export const DODGE_SECONDS = 8
/** Aviso mínimo, en segundos, antes de que algo pueda dañar. */
export const MIN_WARNING = 0.5
export const HEART_RADIUS = 4

export type Element = 'calor' | 'frio'

interface Timed {
  /** Segundo en que empieza a ser peligroso. */
  at: number
  warn: number
}
/** Sello que cae sobre un punto. */
export interface Stamp extends Timed, Vec2 { kind: 'stamp'; r: number; hold: number }
/** Objeto que cruza la caja en línea recta. */
export interface Mover extends Timed, Vec2 { kind: 'mover'; sprite: 'case' | 'ember' | 'flake' | 'note'; vx: number; vy: number; w: number; h: number }
/** Frente que cruza toda la caja; el clima opuesto lo neutraliza. */
export interface Wave extends Timed { kind: 'wave'; element: Element; from: 'left' | 'right'; speed: number; width: number }
/** Onda de silencio con una abertura. */
export interface Ring extends Timed, Vec2 { kind: 'ring'; speed: number; width: number; gap: number; opening: number }
export type Hazard = Stamp | Mover | Wave | Ring

/** Generador reproducible (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const waveX = (wave: Wave, time: number): number => {
  const travelled = (time - wave.at) * wave.speed - wave.width
  return wave.from === 'left' ? travelled : ARENA.w - travelled
}

const angleGap = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))

/** Indica si un peligro toca el corazón en ese instante. */
export function touches(hazard: Hazard, time: number, { x, y }: Vec2): boolean {
  const age = time - hazard.at
  if (age < 0) return false
  switch (hazard.kind) {
    case 'stamp':
      return age <= hazard.hold && Math.hypot(x - hazard.x, y - hazard.y) < hazard.r + HEART_RADIUS
    case 'mover': {
      const dx = Math.abs(x - (hazard.x + hazard.vx * age))
      const dy = Math.abs(y - (hazard.y + hazard.vy * age))
      return dx < hazard.w / 2 + HEART_RADIUS && dy < hazard.h / 2 + HEART_RADIUS
    }
    case 'wave':
      return Math.abs(x - waveX(hazard, time)) < hazard.width / 2 + HEART_RADIUS
    case 'ring': {
      const dx = x - hazard.x
      const dy = y - hazard.y
      if (Math.abs(Math.hypot(dx, dy) - age * hazard.speed) >= hazard.width / 2 + HEART_RADIUS) return false
      return angleGap(Math.atan2(dy, dx), hazard.gap) > hazard.opening / 2
    }
  }
}

function stamps(random: () => number, every: number): Hazard[] {
  const list: Hazard[] = []
  for (let at = 1; at < DODGE_SECONDS; at += every) {
    list.push({ kind: 'stamp', at, warn: 0.8, x: 22 + random() * (ARENA.w - 44), y: 20 + random() * (ARENA.h - 40), r: 19, hold: 0.22 })
  }
  return list
}

/** Maletas por carriles: siempre quedan dos libres de cuatro. */
function cases(random: () => number, every: number, speed: number): Hazard[] {
  const list: Hazard[] = []
  const lane = ARENA.h / 4
  for (let at = 0.9; at < DODGE_SECONDS - 0.4; at += every) {
    const right = random() > 0.5
    const first = Math.floor(random() * 4)
    for (const row of [first, (first + 1 + Math.floor(random() * 3)) % 4]) {
      list.push({
        kind: 'mover', sprite: 'case', at, warn: 0.7, x: right ? -18 : ARENA.w + 18, y: (row + 0.5) * lane,
        vx: right ? speed : -speed, vy: 0, w: 28, h: 18,
      })
    }
  }
  return list
}

function weather(random: () => number, level: number, element: Element): Hazard[] {
  const list: Hazard[] = []
  let next: Element = element
  for (let at = 1.2; at < DODGE_SECONDS - 0.6; at += 1.75 - level * 0.12) {
    list.push({ kind: 'wave', element: next, at, warn: 1, from: random() > 0.5 ? 'left' : 'right', speed: 105, width: 12 })
    if (random() > 0.3) next = next === 'calor' ? 'frio' : 'calor'
  }
  for (let at = 0.8; at < DODGE_SECONDS; at += 0.6 - level * 0.09) {
    const hot = random() > 0.5
    list.push({
      kind: 'mover', sprite: hot ? 'ember' : 'flake', at, warn: 0.5, x: 8 + random() * (ARENA.w - 16), y: hot ? ARENA.h + 8 : -8,
      vx: (random() - 0.5) * 24, vy: hot ? -52 : 52, w: 8, h: 8,
    })
  }
  return list
}

function silence(random: () => number, level: number): Hazard[] {
  const list: Hazard[] = []
  const sources = [{ x: ARENA.w / 2, y: -14 }, { x: -14, y: ARENA.h / 2 }, { x: ARENA.w + 14, y: ARENA.h / 2 }, { x: ARENA.w / 2, y: ARENA.h + 14 }]
  for (let at = 1; at < DODGE_SECONDS - 0.8; at += 2 - level * 0.15) {
    const source = sources[Math.floor(random() * sources.length)] ?? { x: 0, y: 0 }
    const aim = { x: ARENA.w * (0.2 + random() * 0.6), y: ARENA.h * (0.2 + random() * 0.6) }
    list.push({ kind: 'ring', at, warn: 0.8, ...source, speed: 72, width: 7, gap: Math.atan2(aim.y - source.y, aim.x - source.x), opening: 1.15 - level * 0.1 })
  }
  for (let at = 0.9; at < DODGE_SECONDS; at += 0.95 - level * 0.15) {
    const right = random() > 0.5
    list.push({
      kind: 'mover', sprite: 'note', at, warn: 0.6, x: right ? -8 : ARENA.w + 8, y: 8 + random() * (ARENA.h - 16),
      vx: right ? 58 : -58, vy: (random() - 0.5) * 20, w: 9, h: 9,
    })
  }
  return list
}

/** Ataque de un turno. Con la misma semilla, el mismo ataque. */
export function attackOf(boss: BossId, turn: number, seed: number): Hazard[] {
  const random = seeded(seed)
  const level = Math.min(2, Math.floor(turn / 2))
  if (boss === 'nino') return weather(random, level, stanceOf(turn))
  if (boss === 'eco') return silence(random, level)
  if (turn % 3 === 0) return stamps(random, 0.8 - level * 0.1)
  if (turn % 3 === 1) return cases(random, 1.35 - level * 0.12, 100 + level * 10)
  return [...stamps(random, 1.5), ...cases(random, 1.9, 95)]
}

/** Clima que carga el Fenómeno del Niño en cada turno. */
export const stanceOf = (turn: number): Element => (turn % 2 === 0 ? 'calor' : 'frio')
