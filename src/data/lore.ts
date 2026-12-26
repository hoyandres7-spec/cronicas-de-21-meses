import { z } from 'zod'
import raw from './lore.json'

const text = z.string().min(1)

export const loreSchema = z.strictObject({
  ui: z.strictObject({
    title: text,
    tagline: text,
    start: text,
    paused: text,
    resume: text,
    quit: text,
    pause: text,
    dash: text,
    interact: text,
    shake: text,
    controls: text,
    canvasLabel: text,
  }),
})

export type Lore = z.infer<typeof loreSchema>
export const lore: Lore = loreSchema.parse(raw)
