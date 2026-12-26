import type { BiomeId } from '../store/save'
import { CineRules } from './cineRules'
import { ClimaRules } from './climaRules'
import { FruteriaRules } from './fruteriaRules'
import { SantuarioRules } from './santuarioRules'
import type { BiomeRules, RuleContext } from './rules'

export function createRules(id: BiomeId, context: RuleContext): BiomeRules | null {
  if (id === 'fruteria') return new FruteriaRules(context)
  if (id === 'clima') return new ClimaRules(context)
  if (id === 'santuario') return new SantuarioRules(context)
  if (id === 'cine') return new CineRules(context)
  return null
}
