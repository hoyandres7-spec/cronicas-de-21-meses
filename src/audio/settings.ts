import { z } from 'zod'

const KEY = 'cronicas-21-meses/sonido'
const schema = z.strictObject({ volume: z.number().min(0).max(1), muted: z.boolean() })
export type SoundSettings = z.infer<typeof schema>

export const DEFAULT_SOUND: SoundSettings = { volume: 0.7, muted: false }

export function readSound(storage: Pick<Storage, 'getItem'>): SoundSettings {
  try {
    return schema.parse(JSON.parse(storage.getItem(KEY) ?? 'null'))
  } catch {
    return DEFAULT_SOUND
  }
}

export function writeSound(storage: Pick<Storage, 'setItem'>, settings: SoundSettings): void {
  try {
    storage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // Sin almacenamiento la preferencia dura lo que dure la sesión.
  }
}
