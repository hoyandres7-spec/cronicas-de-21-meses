import { z } from 'zod'

export const BOSS_IDS = ['aduana', 'nino', 'eco'] as const
export type BossId = (typeof BOSS_IDS)[number]

const text = z.string().min(1)
const lines = z.array(text).min(1)

export const bossSchema = z.strictObject({
  name: text,
  /** Nombre de la barra que hay que vaciar. */
  bar: text,
  intro: lines,
  /** Rondas de Hablar: exactamente una opción es la mejor. */
  rounds: z.array(z.strictObject({
    line: text,
    options: z.array(z.strictObject({ text, reply: text, power: z.enum(['good', 'fair', 'none']) })).min(3).max(4),
  })).min(3),
  memory: z.strictObject({ favorites: z.array(z.number().int().min(1).max(21)).min(1), favorite: text, other: text }),
  shield: text,
  /** Frase del jefe antes de atacar; rota por turno. */
  attack: lines,
  win: lines,
  lose: text,
}).superRefine((boss, ctx) => {
  boss.rounds.forEach((round, i) => {
    if (round.options.filter((o) => o.power === 'good').length !== 1) ctx.addIssue({ code: 'custom', message: `Ronda ${i}: debe haber una opción mejor` })
  })
})
export type Boss = z.infer<typeof bossSchema>
