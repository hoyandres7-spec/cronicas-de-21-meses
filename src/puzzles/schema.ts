import { z } from 'zod'
import { effectSchema } from '../dialogue/schema'

const text = z.string().min(1)
const base = { title: text, prompt: text, hint: text, success: text, effects: z.array(effectSchema).min(1),
  /** Decisiones necesarias antes de poder intentarlo. */
  needs: z.array(text).optional() }

export const puzzleSchema = z.discriminatedUnion('type', [
  /** Candado: cada rueda recorre sus símbolos. */
  z.strictObject({
    type: z.literal('lock'), ...base,
    wheels: z.array(z.array(text).min(2)).min(2).max(6), solution: z.array(text),
  }),
  /** Pistas que se ordenan; `items` ya está en el orden correcto. */
  z.strictObject({ type: z.literal('order'), ...base, items: z.array(text).min(3).max(6) }),
  /** Cada interruptor cambia su propio estado y el de sus vecinos. */
  z.strictObject({
    type: z.literal('switches'), ...base,
    links: z.array(z.array(z.number().int().nonnegative())).min(3).max(6), start: z.array(z.boolean()),
  }),
  /** Tablero: une cada pista con su significado. */
  z.strictObject({
    type: z.literal('deduction'), ...base,
    pairs: z.array(z.strictObject({ clue: text, meaning: text })).min(3).max(6),
  }),
]).superRefine((puzzle, ctx) => {
  const fail = (message: string) => ctx.addIssue({ code: 'custom', message })
  if (puzzle.type === 'lock') {
    if (puzzle.solution.length !== puzzle.wheels.length) fail('La solución no coincide con las ruedas')
    puzzle.wheels.forEach((wheel, i) => {
      if (!wheel.includes(puzzle.solution[i] ?? '')) fail(`La rueda ${i} no contiene su solución`)
    })
    if (puzzle.wheels.every((wheel, i) => wheel[0] === puzzle.solution[i])) fail('El candado empieza abierto')
  } else if (puzzle.type === 'order') {
    if (new Set(puzzle.items).size !== puzzle.items.length) fail('Hay pistas repetidas')
  } else if (puzzle.type === 'deduction') {
    if (new Set(puzzle.pairs.flatMap((p) => [p.clue, p.meaning])).size !== puzzle.pairs.length * 2) fail('Hay textos repetidos')
  } else {
    if (puzzle.start.length !== puzzle.links.length) fail('Falta el estado de algún interruptor')
    if (puzzle.links.flat().some((i) => i >= puzzle.links.length)) fail('Un enlace apunta fuera')
  }
})
export type Puzzle = z.infer<typeof puzzleSchema>
