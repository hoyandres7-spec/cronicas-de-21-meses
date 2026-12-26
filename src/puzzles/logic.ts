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

export type HintTier = 0 | 1 | 2

/** Calcula el nivel de pista visual progresiva según fallos acumulados. */
export function hintTierFor(failures: number): HintTier {
  if (failures >= 4) return 2
  if (failures >= 3) return 1
  return 0
}

/** Pista progresiva para cerradura: ruedas correctas y giro más corto sugerido. */
export function lockHint(
  wheels: readonly (readonly string[])[],
  turns: readonly number[],
  solution: readonly string[],
  tier: HintTier,
): { correct: boolean[]; nudge: (-1 | 0 | 1)[] } {
  const correct = wheels.map((w, i) => w[turns[i] ?? 0] === solution[i])
  const nudge: (-1 | 0 | 1)[] = wheels.map(() => 0)
  if (tier === 0) return { correct, nudge }
  let nudgedOne = false
  for (let i = 0; i < wheels.length; i++) {
    if (correct[i]) continue
    if (tier === 1 && nudgedOne) continue
    const wheel = wheels[i] ?? []
    const cur = turns[i] ?? 0
    const goal = wheel.indexOf(solution[i] ?? '')
    if (goal < 0 || wheel.length === 0) continue
    const fwd = (goal - cur + wheel.length) % wheel.length
    const back = (cur - goal + wheel.length) % wheel.length
    nudge[i] = fwd <= back ? 1 : -1
    nudgedOne = true
  }
  return { correct, nudge }
}

/** Pista progresiva para orden: posiciones fijas y dirección sugerida. */
export function orderHint(
  current: readonly string[],
  solution: readonly string[],
  tier: HintTier,
): { correct: boolean[]; nudge: (-1 | 0 | 1)[] } {
  const correct = current.map((item, i) => item === solution[i])
  const nudge: (-1 | 0 | 1)[] = current.map(() => 0)
  if (tier === 0) return { correct, nudge }
  let nudgedOne = false
  for (let i = 0; i < current.length; i++) {
    if (correct[i]) continue
    if (tier === 1 && nudgedOne) continue
    const goal = solution.indexOf(current[i] ?? '')
    if (goal < 0) continue
    nudge[i] = goal < i ? -1 : 1
    nudgedOne = true
  }
  return { correct, nudge }
}

/** Pista progresiva para deducción: enlaces correctos/incorrectos y significado sugerido. */
export function deductionHint(
  pairs: readonly { clue: string; meaning: string }[],
  links: Readonly<Record<string, string>>,
  tier: HintTier,
): { correctClues: string[]; wrongClues: string[]; targetFor: Record<string, string> } {
  const correctClues: string[] = []
  const wrongClues: string[] = []
  const targetFor: Record<string, string> = {}
  if (tier === 0) return { correctClues, wrongClues, targetFor }
  for (const pair of pairs) {
    const linked = links[pair.clue]
    if (linked === pair.meaning) correctClues.push(pair.clue)
    else if (linked !== undefined) wrongClues.push(pair.clue)
    if (tier >= 2 && linked !== pair.meaning) targetFor[pair.clue] = pair.meaning
  }
  return { correctClues, wrongClues, targetFor }
}

/** Pista progresiva para interruptores: siguiente lámpara óptima según estado actual. */
export function switchHint(
  state: readonly boolean[],
  links: readonly (readonly number[])[],
  tier: HintTier,
): number | null {
  if (tier === 0 || state.every(Boolean)) return null
  return solveSwitches(state, links)?.[0] ?? null
}
