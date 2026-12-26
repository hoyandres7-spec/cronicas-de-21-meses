import { z } from 'zod'

export const FRAGMENT_TOTAL = 21
export const MAX_ENERGY = 100
export const SAVE_KEY = 'cronicas-21-meses/partida'
export const CORRUPT_KEY = `${SAVE_KEY}/danada`

export const BIOMES = ['campus', 'fruteria', 'clima', 'cine', 'santuario'] as const
export type BiomeId = (typeof BIOMES)[number]

const count = z.number().int().nonnegative()

export const progressSchema = z.strictObject({
  biome: z.enum(BIOMES),
  /** Pies del personaje en píxeles; null usa la aparición del mapa. */
  position: z.strictObject({ x: z.number().nonnegative(), y: z.number().nonnegative() }).nullable(),
  fragments: z.array(z.number().int().min(1).max(FRAGMENT_TOTAL)).max(FRAGMENT_TOTAL)
    .refine((ids) => new Set(ids).size === ids.length, 'Fragmentos repetidos'),
  mamoncillos: count,
  inventory: z.record(z.string().min(1), count),
  decisions: z.record(z.string().min(1), z.string()),
  energy: z.number().min(0).max(MAX_ENERGY),
  playSeconds: z.number().nonnegative(),
})
export type Progress = z.infer<typeof progressSchema>

const saveSchema = z.strictObject({ version: z.literal(1), progress: progressSchema })

export const newProgress = (): Progress => ({
  biome: 'campus', position: null, fragments: [], mamoncillos: 0,
  inventory: {}, decisions: {}, energy: MAX_ENERGY, playSeconds: 0,
})

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Lee la partida. Si está dañada la aparta en otra clave en vez de borrarla. */
export function readSave(storage: Store): Progress | null {
  let text: string | null = null
  try {
    text = storage.getItem(SAVE_KEY)
    if (text === null) return null
    return saveSchema.parse(JSON.parse(text)).progress
  } catch {
    try {
      if (text !== null) {
        storage.setItem(CORRUPT_KEY, text)
        storage.removeItem(SAVE_KEY)
      }
    } catch {
      // Sin acceso a localStorage el juego continúa sin partida previa.
    }
    return null
  }
}

/** Devuelve false si el navegador no permite guardar. */
export function writeSave(storage: Store, progress: Progress): boolean {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify({ version: 1, progress }))
    return true
  } catch {
    return false
  }
}
