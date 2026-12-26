import type { Vec2 } from '../types/game'

/** Mando táctil: la interfaz escribe aquí y `Input` lo lee en cada paso. */
export const touch: { direction: Vec2; pressed: Set<'dash' | 'interact' | 'climate'> } = {
  direction: { x: 0, y: 0 },
  pressed: new Set(),
}

/** Convierte el arrastre en una dirección unitaria, con zona muerta. */
export function stickDirection(dx: number, dy: number, radius: number): Vec2 {
  const length = Math.hypot(dx, dy)
  if (length < radius * 0.25) return { x: 0, y: 0 }
  // Se ajusta a 8 direcciones para que coincida con el teclado.
  const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4)
  const clean = (n: number) => (Math.abs(n) < 1e-9 ? 0 : n)
  return { x: clean(Math.cos(angle)), y: clean(Math.sin(angle)) }
}
