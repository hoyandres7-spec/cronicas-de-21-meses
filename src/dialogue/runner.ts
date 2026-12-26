import type { Dialogue } from './schema'

const CHAR_SECONDS = 0.028

/** Pausa dramática después de cada signo. */
function pauseAfter(text: string, i: number): number {
  const char = text[i] ?? ''
  // Los signos seguidos (…, ?!) solo hacen pausa al final del grupo.
  if (/[.,;:?!…]/.test(text[i + 1] ?? '')) return 0
  if (/[.?!…]/.test(char)) return 0.32
  if (/[,;:]/.test(char)) return 0.14
  return 0
}

/** Segundo en el que aparece cada carácter. */
export function revealTimes(text: string, speed = 1): number[] {
  let at = 0
  return Array.from({ length: text.length }, (_, i) => {
    const shown = at
    at += (CHAR_SECONDS + pauseAfter(text, i)) / speed
    return shown
  })
}

export function visibleCount(times: readonly number[], elapsed: number): number {
  let low = 0
  let high = times.length
  while (low < high) {
    const mid = (low + high) >> 1
    if ((times[mid] ?? 0) <= elapsed) low = mid + 1
    else high = mid
  }
  return low
}

export function entryNode(dialogue: Dialogue, decisions: Readonly<Record<string, string>>): string {
  return dialogue.variants?.find((v) => decisions[v.key] === v.value)?.start ?? dialogue.start
}
