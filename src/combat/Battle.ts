import type { Balance } from '../store/balance'
import type { ItemId } from '../store/items'
import { Arena } from './Arena'
import { attackOf, type Element, stanceOf } from './hazards'
import type { Boss, BossId } from './schema'

export type Phase = 'intro' | 'menu' | 'tune' | 'phrase' | 'say' | 'dodge' | 'victory' | 'defeat'
export const ARMOR = 3

/** Lo que hace cada objeto en combate. */
export const COMBAT_ITEMS: Record<ItemId, { calm: number; next?: 'fast' | 'slow' | Element; reusable?: boolean }> = {
  cafe: { calm: 15, next: 'fast' },
  helado: { calm: 20, next: 'calor' },
  pasta: { calm: 55 },
  pasiflora: { calm: 25, next: 'slow' },
  bolsa: { calm: 6, next: 'frio', reusable: true },
}

export interface BattleTexts { armor: string; broken: string; counter: string; offer: string; combo: string }

/** Combate por turnos. No guarda nada hasta ganar: perder no cuesta objetos. */
export class Battle {
  phase: Phase = 'intro'
  lines: string[]
  calm: number
  readonly maxCalm: number
  /** Resistencia que le queda al jefe, de 100 a 0. */
  resolve = 100
  turn = 0
  round = 0
  streak = 0
  armor: number
  shield = 0
  offered = false
  arena: Arena | null = null
  readonly usedMemories = new Set<number>()
  readonly usedItems: Partial<Record<ItemId, number>> = {}
  readonly id: BossId
  readonly boss: Boss
  private readonly tuning: Balance['combat']
  private readonly texts: BattleTexts
  private readonly seed: number
  private next: 'fast' | 'slow' | Element | null = null

  constructor(id: BossId, boss: Boss, tuning: Balance['combat'], texts: BattleTexts, seed: number) {
    this.id = id
    this.boss = boss
    this.tuning = tuning
    this.texts = texts
    this.seed = seed
    this.lines = [...boss.intro]
    this.calm = this.maxCalm = tuning.calm
    this.armor = id === 'nino' ? ARMOR : 0
  }

  get stance(): Element | null {
    return this.id === 'nino' ? stanceOf(this.turn) : null
  }

  get question(): Boss['rounds'][number] {
    const round = this.boss.rounds[this.round % this.boss.rounds.length]
    if (!round) throw new Error('El jefe no tiene rondas')
    return round
  }

  /** Pasa a la siguiente línea o a la fase que toque. */
  advance(): void {
    if (this.lines.length > 1) {
      this.lines = this.lines.slice(1)
      return
    }
    if (this.phase === 'intro') this.phase = 'menu'
    else if (this.phase === 'say') {
      if (this.resolve <= 0) {
        this.phase = 'victory'
        this.lines = [...this.boss.win]
      } else this.startDodge()
    }
  }

  talk(option: number): void {
    const chosen = this.question.options[option]
    if (!chosen || (this.phase !== 'menu' && this.phase !== 'phrase')) return
    const power = chosen.power === 'none' ? 0 : this.tuning[chosen.power]
    this.streak = chosen.power === 'good' ? this.streak + 1 : 0
    // Un argumento fallido se puede volver a intentar en la siguiente ronda.
    if (chosen.power === 'good') this.round++
    const bonus = this.streak > 1 ? 4 * (this.streak - 1) : 0
    this.say([chosen.reply, ...(bonus > 0 ? [this.texts.combo] : [])], power + bonus)
  }

  /** El Eco se escucha antes de responder. */
  tune(): void {
    if (this.phase === 'menu') this.phase = 'tune'
  }

  tuned(success: boolean, failLine: string): void {
    if (this.phase !== 'tune') return
    if (success) this.phase = 'phrase'
    else this.say([failLine], 0)
  }

  remember(fragment: number): void {
    if (this.phase !== 'menu' || this.usedMemories.has(fragment)) return
    this.usedMemories.add(fragment)
    const favorite = this.boss.memory.favorites.includes(fragment)
    this.heal(this.tuning.memoryCalm)
    this.say([favorite ? this.boss.memory.favorite : this.boss.memory.other], favorite ? this.tuning.favorite : this.tuning.memory)
  }

  useItem(id: ItemId, line: string): void {
    if (this.phase !== 'menu') return
    const rule = COMBAT_ITEMS[id]
    if (!rule.reusable) this.usedItems[id] = (this.usedItems[id] ?? 0) + 1
    this.heal(rule.calm)
    this.next = rule.next ?? null
    // El objeto justo contra el clima que está cargando rompe su escudo de golpe.
    if (this.stance !== null && rule.next === this.stance) {
      this.armor = 0
      this.say([line, this.texts.counter], this.tuning.fair)
    } else this.say([line], 0)
  }

  /** Ofrecer un mamoncillo al Guardián; solo una vez. */
  offer(): void {
    if (this.phase !== 'menu' || this.offered || this.id !== 'aduana') return
    this.offered = true
    this.say([this.texts.offer], this.tuning.good)
  }

  guard(): void {
    if (this.phase !== 'menu') return
    this.shield = this.tuning.shieldHits
    this.heal(this.tuning.shieldCalm)
    this.say([this.boss.shield], 0)
  }

  private heal(amount: number): void {
    this.calm = Math.min(this.maxCalm, this.calm + amount)
  }

  private say(lines: string[], power: number): void {
    const extra: string[] = []
    let total = power
    if (this.id === 'nino' && power > 0) {
      if (this.armor > 0) {
        total = Math.round(power * 0.3)
        extra.push(this.texts.armor)
      } else {
        total = Math.round(power * 1.5)
        extra.push(this.texts.broken)
        this.armor = ARMOR
      }
    }
    this.resolve = Math.max(0, this.resolve - total)
    this.lines = [...lines, ...extra]
    if (this.resolve > 0) this.lines.push(this.boss.attack[this.turn % this.boss.attack.length] ?? '')
    this.phase = 'say'
  }

  private startDodge(): void {
    const { next } = this
    this.arena = new Arena(attackOf(this.id, this.turn, this.seed + this.turn * 7919), {
      pace: this.tuning.pace * (next === 'slow' ? 0.55 : 1), shield: this.shield, fast: next === 'fast',
      immune: next === 'calor' || next === 'frio' ? [next] : [],
    })
    this.phase = 'dodge'
  }

  /** Aplica un golpe recibido en la arena. */
  hit(): void {
    this.calm = Math.max(0, this.calm - this.tuning.damage)
    if (this.calm === 0) {
      this.phase = 'defeat'
      this.lines = [this.boss.lose]
    }
  }

  finishDodge(): void {
    if (this.phase !== 'dodge' || !this.arena) return
    this.armor = Math.max(0, this.armor - this.arena.neutralized)
    this.arena = null
    this.shield = 0
    this.next = null
    this.turn++
    this.phase = 'menu'
  }
}
