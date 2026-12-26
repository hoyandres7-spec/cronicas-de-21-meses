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
    newGame: text,
    overwrite: text,
    keep: text,
    confirmNew: text,
    energy: text,
    fragments: text,
    mamoncillos: text,
    inventory: text,
    inventoryEmpty: text,
    codex: text,
    found: text,
    locked: text,
    close: text,
    saveFailed: text,
  }),
})

export type Lore = z.infer<typeof loreSchema>
export const lore: Lore = loreSchema.parse(raw)
