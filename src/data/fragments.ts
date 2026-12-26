import { z } from 'zod'

export const FRAGMENT_ICONS = [
  'flask', 'message', 'music', 'flame', 'bike', 'wine', 'users', 'dumbbell', 'rain', 'warmth', 'sun', 'drops', 'cherry', 'star',
  'sparkles', 'moon', 'mail', 'palette', 'home', 'coffee', 'heart',
] as const
export type FragmentIconName = (typeof FRAGMENT_ICONS)[number]

export const fragmentsSchema = z.array(z.strictObject({
  title: z.string().min(1), date: z.string().min(1), dedication: z.string().min(1), icon: z.enum(FRAGMENT_ICONS),
})).length(21)
