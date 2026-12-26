import { z } from 'zod'
import { ITEM_IDS } from '../store/items'

const text = z.string().min(1)

export const MOODS = ['feliz', 'sorprendida', 'bromista', 'pensativa', 'emotiva'] as const
export type Mood = (typeof MOODS)[number]

export const effectSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('decide'), key: text, value: text }),
  z.strictObject({ type: z.literal('item'), id: z.enum(ITEM_IDS), amount: z.number().int() }),
  z.strictObject({ type: z.literal('energy'), amount: z.number() }),
  z.strictObject({ type: z.literal('mamoncillos'), amount: z.number().int() }),
  z.strictObject({ type: z.literal('fragment'), id: z.number().int().min(1).max(21) }),
])
export type Effect = z.infer<typeof effectSchema>

const nodeSchema = z.strictObject({
  speaker: text,
  mood: z.enum(MOODS),
  text,
  /** Multiplicador de velocidad de escritura; 1 es normal. */
  speed: z.number().positive().optional(),
  effects: z.array(effectSchema).optional(),
  next: text.optional(),
  choices: z.array(z.strictObject({
    text, next: text.optional(), effects: z.array(effectSchema).optional(),
  })).min(2).max(4).optional(),
})
export type DialogueNode = z.infer<typeof nodeSchema>

export const dialogueSchema = z.strictObject({
  start: text,
  /** La primera variante cuya decisión coincida reemplaza el inicio. */
  variants: z.array(z.strictObject({ key: text, value: text, start: text })).optional(),
  nodes: z.record(text, nodeSchema),
}).superRefine((dialogue, ctx) => {
  const check = (target: string | undefined, path: string) => {
    if (target !== undefined && !(target in dialogue.nodes)) {
      ctx.addIssue({ code: 'custom', message: `${path} apunta a un nodo inexistente: ${target}` })
    }
  }
  check(dialogue.start, 'start')
  for (const variant of dialogue.variants ?? []) check(variant.start, 'variants')
  for (const [id, node] of Object.entries(dialogue.nodes)) {
    check(node.next, id)
    for (const choice of node.choices ?? []) check(choice.next, id)
  }
})
export type Dialogue = z.infer<typeof dialogueSchema>
