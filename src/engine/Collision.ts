import type { Rect, Vec2 } from '../types/game'
import { TILE, type TileMap } from './TileMap'

/** Distancia máxima a un hueco para rodear una esquina. */
export const CORNER_REACH = 8
const MAX_STEP = TILE / 4

type Axis = 'x' | 'y'

const shifted = (body: Rect, axis: Axis, amount: number): Rect =>
  axis === 'x' ? { ...body, x: body.x + amount } : { ...body, y: body.y + amount }

/** Mueve un eje y, si choca, deja el cuerpo pegado al tile. */
function moveAxis(map: TileMap, body: Rect, axis: Axis, amount: number): boolean {
  if (amount === 0) return false
  const next = shifted(body, axis, amount)
  if (!map.overlaps(next)) {
    body[axis] = next[axis]
    return false
  }
  const length = axis === 'x' ? body.w : body.h
  const edge = amount > 0
    ? Math.floor((next[axis] + length) / TILE) * TILE - length
    : Math.ceil(next[axis] / TILE) * TILE
  const contact = shifted(body, axis, edge - body[axis])
  const forward = (edge - body[axis]) * Math.sign(amount) >= 0
  if (forward && Math.abs(edge - body[axis]) <= Math.abs(amount) && !map.overlaps(contact)) body[axis] = edge
  return true
}

/** Desplaza de lado hacia el hueco más cercano cuando se roza una esquina. */
function slideCorner(map: TileMap, body: Rect, axis: Axis, amount: number): void {
  const side: Axis = axis === 'x' ? 'y' : 'x'
  const ahead = Math.sign(amount)
  for (let reach = 1; reach <= CORNER_REACH; reach++) {
    for (const direction of [-1, 1]) {
      const aside = shifted(body, side, reach * direction)
      if (map.overlaps(aside) || map.overlaps(shifted(aside, axis, ahead))) continue
      moveAxis(map, body, side, Math.min(Math.abs(amount), reach) * direction)
      return
    }
  }
}

/**
 * Mueve `body` por el mapa resolviendo X y luego Y.
 * Divide los desplazamientos largos para no atravesar muros.
 */
export function moveBody(map: TileMap, body: Rect, delta: Vec2): { hitX: boolean; hitY: boolean } {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(delta.x), Math.abs(delta.y)) / MAX_STEP))
  const dx = delta.x / steps
  const dy = delta.y / steps
  let hitX = false
  let hitY = false
  for (let i = 0; i < steps; i++) {
    const blockedX = moveAxis(map, body, 'x', dx)
    const blockedY = moveAxis(map, body, 'y', dy)
    if (blockedX && dy === 0) slideCorner(map, body, 'x', dx)
    if (blockedY && dx === 0) slideCorner(map, body, 'y', dy)
    hitX ||= blockedX
    hitY ||= blockedY
  }
  return { hitX, hitY }
}
