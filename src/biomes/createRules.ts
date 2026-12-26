import type { BiomeId } from '../store/save'
import { FruteriaRules } from './fruteriaRules'
import type { BiomeRules, RuleContext } from './rules'

export function createRules(id: BiomeId, context: RuleContext): BiomeRules | null {
  if (id === 'fruteria') return new FruteriaRules(context)
  return null
}
