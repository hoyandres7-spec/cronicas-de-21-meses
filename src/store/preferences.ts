import { z } from 'zod'

export const PREFERENCES_KEY = 'cronicas-21-meses/preferencias'

export const GRAPHICS_QUALITIES = ['high', 'medium'] as const
export type GraphicsQuality = (typeof GRAPHICS_QUALITIES)[number]

export const DIALOGUE_TEXT_SIZES = ['normal', 'large', 'xlarge'] as const
export type DialogueTextSize = (typeof DIALOGUE_TEXT_SIZES)[number]

const preferencesSchema = z.strictObject({
  graphicsQuality: z.enum(GRAPHICS_QUALITIES),
  reducedMotion: z.boolean(),
  dialogueTextSize: z.enum(DIALOGUE_TEXT_SIZES),
})

export type UserPreferences = z.infer<typeof preferencesSchema>

export const DEFAULT_PREFERENCES: UserPreferences = {
  graphicsQuality: 'high',
  reducedMotion: false,
  dialogueTextSize: 'normal',
}

/** Lee las preferencias locales de confort e imagen; nunca falla si no existen o están dañadas. */
export function readPreferences(storage: Pick<Storage, 'getItem'>): UserPreferences {
  try {
    const raw = storage.getItem(PREFERENCES_KEY)
    if (raw === null) return DEFAULT_PREFERENCES
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const result = preferencesSchema.safeParse(parsed)
    return result.success ? result.data : DEFAULT_PREFERENCES
  } catch {
    return DEFAULT_PREFERENCES
  }
}

/** Persiste las preferencias locales de forma independiente de la partida guardada. */
export function writePreferences(storage: Pick<Storage, 'setItem'>, preferences: UserPreferences): void {
  try {
    storage.setItem(PREFERENCES_KEY, JSON.stringify(preferencesSchema.parse(preferences)))
  } catch {
    // Sin almacenamiento las preferencias duran lo que dure la sesión.
  }
}
