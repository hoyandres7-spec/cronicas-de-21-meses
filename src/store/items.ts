export const ITEM_IDS = ['cafe', 'helado', 'pasta', 'pasiflora', 'bolsa'] as const
export type ItemId = (typeof ITEM_IDS)[number]
export const BUFF_IDS = ['speed', 'heatproof', 'calm'] as const
export type BuffId = (typeof BUFF_IDS)[number]

interface ItemRule {
  consumable: boolean
  energy: number
  /** Alivio de estrés; solo tiene efecto en combate. */
  stress: number
  buff?: { id: BuffId; seconds: number }
}

export const ITEM_RULES: Record<ItemId, ItemRule> = {
  cafe: { consumable: true, energy: 30, stress: 0, buff: { id: 'speed', seconds: 20 } },
  helado: { consumable: true, energy: 40, stress: 0, buff: { id: 'heatproof', seconds: 25 } },
  pasta: { consumable: true, energy: 100, stress: 0 },
  pasiflora: { consumable: true, energy: 0, stress: 50, buff: { id: 'calm', seconds: 8 } },
  bolsa: { consumable: false, energy: 0, stress: 0 },
}

export const isItem = (id: string): id is ItemId => (ITEM_IDS as readonly string[]).includes(id)

/** Un objeto se usa si es consumible y aporta algo en este momento. */
export function isUseful(id: ItemId, energy: number, maxEnergy: number): boolean {
  const rule = ITEM_RULES[id]
  return rule.consumable && (rule.buff !== undefined || energy < maxEnergy)
}

/** Cuenta atrás de efectos temporales. Vive fuera de React. */
export class Buffs {
  private readonly left = new Map<BuffId, number>()

  add(id: BuffId, seconds: number): void {
    this.left.set(id, Math.max(seconds, this.left.get(id) ?? 0))
  }

  has(id: BuffId): boolean {
    return this.left.has(id)
  }

  list(): BuffId[] {
    return [...this.left.keys()]
  }

  /** Devuelve true si algún efecto terminó. */
  tick(dt: number): boolean {
    let ended = false
    for (const [id, seconds] of this.left) {
      if (seconds > dt) this.left.set(id, seconds - dt)
      else {
        this.left.delete(id)
        ended = true
      }
    }
    return ended
  }

  clear(): void {
    this.left.clear()
  }
}

export const buffs = new Buffs()
