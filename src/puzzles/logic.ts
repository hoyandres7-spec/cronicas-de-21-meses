/** Orden inicial fijo y siempre distinto del correcto. */
export function shuffled<T>(items: readonly T[]): T[] {
  const half = Math.ceil(items.length / 2)
  const result: T[] = []
  for (let i = 0; i < half; i++) {
    const back = items[items.length - 1 - i]
    const front = items[i]
    if (back !== undefined) result.push(back)
    if (front !== undefined && items.length - 1 - i !== i) result.push(front)
  }
  return result
}

export function move<T>(items: readonly T[], from: number, by: -1 | 1): T[] {
  const to = from + by
  const result = [...items]
  const a = result[from]
  const b = result[to]
  if (a === undefined || b === undefined) return result
  result[from] = b
  result[to] = a
  return result
}

/** Une dos extremos; cada uno participa en una sola conexión. */
export function connect(links: Readonly<Record<string, string>>, clue: string, meaning: string): Record<string, string> {
  const rest = Object.entries(links).filter(([c, m]) => c !== clue && m !== meaning)
  return { ...Object.fromEntries(rest), [clue]: meaning }
}

export const sameOrder = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((value, i) => value === b[i])

export function press(state: readonly boolean[], links: readonly (readonly number[])[], index: number): boolean[] {
  const affected = new Set([index, ...(links[index] ?? [])])
  return state.map((on, i) => (affected.has(i) ? !on : on))
}

/** Combinación mínima de pulsaciones que enciende todo, o null si no existe. */
export function solveSwitches(start: readonly boolean[], links: readonly (readonly number[])[]): number[] | null {
  let best: number[] | null = null
  for (let mask = 0; mask < 2 ** start.length; mask++) {
    const presses = start.map((_, i) => i).filter((i) => (mask >> i) & 1)
    if (best && presses.length >= best.length) continue
    if (presses.reduce<boolean[]>((state, i) => press(state, links, i), [...start]).every(Boolean)) best = presses
  }
  return best
}
