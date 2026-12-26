import type { Vec2 } from '../types/game'

/** Trazos de cada letra en una rejilla de 4×6. */
const LETTERS: Record<string, readonly (readonly (readonly [number, number])[])[]> = {
  A: [[[0, 6], [2, 0], [4, 6]], [[1, 4], [3, 4]]],
  C: [[[4, 1], [2, 0], [0, 2], [0, 4], [2, 6], [4, 5]]],
  D: [[[0, 0], [0, 6], [2, 6], [4, 4], [4, 2], [2, 0], [0, 0]]],
  E: [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3, 3]]],
  I: [[[2, 0], [2, 6]]],
  L: [[[0, 0], [0, 6], [4, 6]]],
  M: [[[0, 6], [0, 0], [2, 3], [4, 0], [4, 6]]],
  O: [[[2, 0], [4, 2], [4, 4], [2, 6], [0, 4], [0, 2], [2, 0]]],
  R: [[[0, 6], [0, 0], [3, 0], [4, 2], [3, 3], [0, 3]], [[2, 3], [4, 6]]],
  V: [[[0, 0], [2, 6], [4, 0]]],
}

export interface WordShape { lines: Vec2[][]; stars: Vec2[]; width: number }

export function wordShape(word: string): WordShape {
  const lines: Vec2[][] = []
  const stars = new Map<string, Vec2>()
  let left = 0
  for (const letter of word.toUpperCase()) {
    const strokes = LETTERS[letter]
    if (!strokes) throw new Error(`Falta el trazo de la letra ${letter}`)
    for (const stroke of strokes) {
      const line = stroke.map(([x, y]) => ({ x: left + x, y }))
      lines.push(line)
      for (const star of line) stars.set(`${star.x},${star.y}`, star)
    }
    left += 6
  }
  return { lines, stars: [...stars.values()], width: left - 2 }
}

/** Brillo de cada palabra: se reparten los fragmentos por orden de hallazgo. */
export function wordGlow(found: number, words: number, total: number): number[] {
  const share = total / words
  return Array.from({ length: words }, (_, i) => Math.min(1, Math.max(0, (found - i * share) / share)))
}

export function playTime(seconds: number): { hours: number; minutes: number } {
  const minutes = Math.floor(seconds / 60)
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 }
}
