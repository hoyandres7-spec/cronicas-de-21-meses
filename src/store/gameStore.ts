import { create } from 'zustand'
import type { BossId } from '../combat/schema'
import { fill, lore } from '../data/lore'
import { entryNode } from '../dialogue/runner'
import type { Effect } from '../dialogue/schema'
import type { RhythmId } from '../rhythm/chart'
import type { GameState } from '../types/game'
import { type Balance, balance, STORY_KEY } from './balance'
import { type BuffId, buffs, isUseful, ITEM_RULES, type ItemId } from './items'
import { type BiomeId, FRAGMENT_TOTAL, MAX_ENERGY, newProgress, type Progress } from './save'

const TRANSITIONS: Record<GameState, readonly GameState[]> = {
  MENU: ['EXPLORING'],
  EXPLORING: ['MENU', 'DIALOGUE', 'PUZZLE', 'COMBAT', 'RHYTHM', 'ENDING'],
  DIALOGUE: ['MENU', 'EXPLORING', 'PUZZLE', 'COMBAT', 'RHYTHM', 'ENDING'],
  PUZZLE: ['MENU', 'EXPLORING', 'DIALOGUE'],
  COMBAT: ['MENU', 'EXPLORING', 'DIALOGUE'],
  RHYTHM: ['MENU', 'EXPLORING', 'DIALOGUE'],
  ENDING: ['MENU', 'EXPLORING'],
}

export function canTransition(from: GameState, to: GameState): boolean {
  return TRANSITIONS[from].includes(to)
}

/** Fragmento que entrega cada canción. */
const RHYTHM_FRAGMENT: Record<RhythmId, number> = { clic: 15, latido: 20 }

const BOSS_REWARD: Record<BossId, readonly Effect[]> = {
  aduana: [{ type: 'mamoncillos', amount: 10 }],
  nino: [{ type: 'item', id: 'helado', amount: 1 }],
  eco: [{ type: 'energy', amount: 100 }],
}

export type Loot = { type: 'mamoncillo' } | { type: 'item'; id: ItemId } | { type: 'fragment'; id: number }

export interface Mission { seconds: number; found: number; total: number }

export type Panel = 'inventory' | 'codex' | 'map'

interface GameStore {
  state: GameState
  paused: boolean
  panel: Panel | null
  dialogue: { id: string; node: string } | null
  puzzle: string | null
  /** Viaje en curso; `arrived` indica que la zona ya cambió. */
  rhythm: RhythmId | null
  combat: BossId | null
  transit: { from: BiomeId; to: BiomeId; arrived: boolean } | null
  showTitle: boolean
  mission: Mission | null
  /** Clima activo; null fuera de la zona del clima. */
  climate: 'frio' | 'calor' | null
  notice: { key: number; text: string } | null
  activeBuffs: BuffId[]
  shakeIntensity: number
  saveFailed: boolean
  progress: Progress
  /** Aumenta con cada partida iniciada o cargada; el motor recrea la escena. */
  session: number
  /** Cambia de estado si la transición es válida; devuelve si se aplicó. */
  transition: (to: GameState) => boolean
  begin: (progress?: Progress) => void
  setPaused: (paused: boolean) => void
  togglePanel: (panel: Panel) => void
  closePanel: () => void
  setShakeIntensity: (value: number) => void
  setStory: (on: boolean) => void
  setSaveFailed: (failed: boolean) => void
  /** Devuelve false si el fragmento ya se tenía o no existe. */
  collectFragment: (id: number) => boolean
  addMamoncillos: (amount: number) => void
  /** Suma o resta objetos; devuelve false si no hay suficientes. */
  changeItem: (id: string, amount: number) => boolean
  decide: (key: string, value: string) => void
  changeEnergy: (amount: number) => void
  notify: (text: string) => void
  /** Actualiza el reloj de la misión solo si cambia lo que se ve. */
  setMission: (mission: Mission | null) => void
  setClimate: (climate: 'frio' | 'calor' | null) => void
  /** Recoge un hallazgo del mapa; devuelve false si ya se había recogido. */
  collect: (key: string, loot: Loot) => boolean
  useItem: (id: ItemId) => boolean
  tickBuffs: (dt: number) => void
  applyEffects: (effects: readonly Effect[] | undefined) => void
  /** Inicia un viaje. `needs` es la decisión que abre el portal. */
  travel: (to: BiomeId, needs?: string) => boolean
  arrive: () => void
  endTransit: () => void
  startDialogue: (id: string) => boolean
  /** Abre un acertijo pendiente; si ya se resolvió, avisa. */
  startPuzzle: (id: string) => boolean
  solvePuzzle: () => void
  /** Toca el árbol del Santuario: avisa qué falta o enciende la última luz. */
  touchHeart: () => void
  /** Abre la secuencia final; exige las 21 luces. */
  startEnding: () => boolean
  startRhythm: (id: RhythmId) => boolean
  finishRhythm: (passed: boolean) => void
  startCombat: (id: BossId, needs?: string) => boolean
  /** Descuenta lo usado y guarda la victoria. */
  winCombat: (used: Partial<Record<ItemId, number>>, mamoncillos: number) => void
  leaveCombat: () => void
  leavePuzzle: () => void
  /** Avanza la conversación; si hay opciones exige un índice válido. */
  advanceDialogue: (choice?: number) => void
}

export const isStory = (progress: Progress): boolean => progress.decisions[STORY_KEY] === 'si'

const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value))

/** El mundo solo avanza al explorar, sin pausa ni paneles abiertos. */
export const worldActive = (s: Pick<GameStore, 'state' | 'paused' | 'panel' | 'transit'>): boolean =>
  s.state === 'EXPLORING' && !s.paused && s.panel === null && s.transit === null

export const useGameStore = create<GameStore>()((set, get) => {
  const enterNode = (id: string, node: string) => {
    get().applyEffects(lore.dialogues[id]?.nodes[node]?.effects)
    set({ dialogue: { id, node } })
  }
  const patch = (change: Partial<Progress>) => set({ progress: { ...get().progress, ...change } })
  return {
    state: 'MENU',
    paused: false,
    panel: null,
    dialogue: null,
    puzzle: null,
    rhythm: null,
    combat: null,
    transit: null,
    showTitle: false,
    mission: null,
    climate: null,
    notice: null,
    activeBuffs: [],
    shakeIntensity: 1,
    saveFailed: false,
    progress: newProgress(),
    session: 0,
    transition: (to) => {
      if (!canTransition(get().state, to)) return false
      set({ state: to, paused: false, panel: null, dialogue: null, puzzle: null, rhythm: null, combat: null, transit: null })
      return true
    },
    begin: (progress = newProgress()) => {
      if (get().state === 'MENU') {
        buffs.clear()
        set({ activeBuffs: [], notice: null, transit: null, mission: null, showTitle: true, state: 'EXPLORING', paused: false, panel: null, progress, session: get().session + 1 })
      }
    },
    setPaused: (paused) => {
      if (get().state !== 'MENU' && get().paused !== paused) set({ paused, panel: null })
    },
    togglePanel: (panel) => {
      if (get().state !== 'EXPLORING' || get().paused || get().transit) return
      set({ panel: get().panel === panel ? null : panel })
    },
    closePanel: () => set({ panel: null }),
    setShakeIntensity: (value) => set({ shakeIntensity: clamp(value, 1) }),
    setStory: (on) => get().decide(STORY_KEY, on ? 'si' : 'no'),
    setSaveFailed: (saveFailed) => {
      if (get().saveFailed !== saveFailed) set({ saveFailed })
    },
    collectFragment: (id) => {
      const { fragments } = get().progress
      if (!Number.isInteger(id) || id < 1 || id > FRAGMENT_TOTAL || fragments.includes(id)) return false
      patch({ fragments: [...fragments, id].sort((a, b) => a - b) })
      get().notify(fill(lore.ui.gotFragment, { id, name: lore.fragments[id - 1]?.title ?? '' }))
      return true
    },
    addMamoncillos: (amount) => patch({ mamoncillos: Math.max(0, get().progress.mamoncillos + Math.trunc(amount)) }),
    changeItem: (id, amount) => {
      const { [id]: owned = 0, ...rest } = get().progress.inventory
      const next = owned + Math.trunc(amount)
      if (next < 0) return false
      patch({ inventory: next === 0 ? rest : { ...rest, [id]: next } })
      return true
    },
    decide: (key, value) => patch({ decisions: { ...get().progress.decisions, [key]: value } }),
    changeEnergy: (amount) => patch({ energy: clamp(get().progress.energy + amount, MAX_ENERGY) }),
    notify: (text) => set({ notice: { key: (get().notice?.key ?? 0) + 1, text } }),
    setClimate: (climate) => set({ climate }),
    setMission: (mission) => {
      const now = get().mission
      if (now?.seconds !== mission?.seconds || now?.found !== mission?.found) set({ mission })
    },
    collect: (key, loot) => {
      const flag = `hallazgo/${key}`
      if (flag in get().progress.decisions) return false
      get().decide(flag, 'si')
      if (loot.type === 'mamoncillo') {
        get().addMamoncillos(1)
        get().notify(lore.ui.gotMamoncillo)
      } else if (loot.type === 'item') {
        get().changeItem(loot.id, 1)
        get().notify(fill(lore.ui.gotItem, { name: lore.items[loot.id].name }))
      } else get().collectFragment(loot.id)
      return true
    },
    useItem: (id) => {
      const { progress } = get()
      if (!isUseful(id, progress.energy, MAX_ENERGY) || !get().changeItem(id, -1)) return false
      const { energy, buff } = ITEM_RULES[id]
      get().changeEnergy(energy)
      if (buff) {
        buffs.add(buff.id, buff.seconds)
        set({ activeBuffs: buffs.list() })
      }
      return true
    },
    tickBuffs: (dt) => {
      if (buffs.tick(dt)) set({ activeBuffs: buffs.list() })
    },
    applyEffects: (effects = []) => {
      const s = get()
      for (const effect of effects) {
        if (effect.type === 'decide') s.decide(effect.key, effect.value)
        else if (effect.type === 'item') s.changeItem(effect.id, effect.amount)
        else if (effect.type === 'energy') s.changeEnergy(effect.amount)
        else if (effect.type === 'mamoncillos') s.addMamoncillos(effect.amount)
        else s.collectFragment(effect.id)
      }
    },
    travel: (to, needs) => {
      const { state, transit, progress } = get()
      if (state !== 'EXPLORING' || transit || to === progress.biome) return false
      if (needs !== undefined && !(needs in progress.decisions)) {
        get().notify(lore.ui.sealed)
        return false
      }
      set({ transit: { from: progress.biome, to, arrived: false }, panel: null })
      return true
    },
    arrive: () => {
      const { transit, progress } = get()
      if (!transit || transit.arrived) return
      set({
        transit: { ...transit, arrived: true },
        showTitle: true,
        mission: null,
        progress: {
          ...progress, biome: transit.to, position: null,
          decisions: { ...progress.decisions, [`visita/${transit.from}`]: 'si', [`visita/${transit.to}`]: 'si' },
        },
      })
    },
    endTransit: () => set({ transit: null }),
    startPuzzle: (id) => {
      const puzzle = lore.puzzles[id]
      if (!puzzle) return false
      if (`acertijo/${id}` in get().progress.decisions) {
        get().notify(lore.ui.alreadySolved)
        return false
      }
      const needs = puzzle.needs ?? []
      const found = needs.filter((key) => key in get().progress.decisions).length
      if (found < needs.length) {
        get().notify(fill(lore.ui.cluesMissing, { found, total: needs.length }))
        return false
      }
      if (!get().transition('PUZZLE')) return false
      set({ puzzle: id })
      return true
    },
    solvePuzzle: () => {
      const id = get().puzzle
      if (!id) return
      get().decide(`acertijo/${id}`, 'resuelto')
      get().transition('EXPLORING')
      get().applyEffects(lore.puzzles[id]?.effects)
    },
    touchHeart: () => {
      const { fragments } = get().progress
      const missing = FRAGMENT_TOTAL - 1 - fragments.filter((id) => id < FRAGMENT_TOTAL).length
      if (fragments.length === FRAGMENT_TOTAL) get().startEnding()
      else if (missing > 0) get().notify(fill(lore.ui.lightsMissing, { count: missing }))
      else get().startDialogue('arbol')
    },
    startEnding: () => {
      if (get().progress.fragments.length < FRAGMENT_TOTAL || !get().transition('ENDING')) return false
      get().decide('final/visto', 'si')
      return true
    },
    startRhythm: (id) => {
      if (!get().transition('RHYTHM')) return false
      set({ rhythm: id })
      return true
    },
    finishRhythm: (passed) => {
      const id = get().rhythm
      if (!id || !get().transition('EXPLORING') || !passed) return
      get().decide(`ritmo/${id}`, 'superado')
      get().collectFragment(RHYTHM_FRAGMENT[id])
    },
    startCombat: (id, needs) => {
      if (needs !== undefined && !(needs in get().progress.decisions)) {
        get().notify(lore.ui.bossWaits)
        return false
      }
      if (!get().transition('COMBAT')) return false
      set({ combat: id })
      return true
    },
    winCombat: (used, mamoncillos) => {
      const id = get().combat
      if (!id || !get().transition('EXPLORING')) return
      for (const [item, amount] of Object.entries(used)) get().changeItem(item, -amount)
      get().addMamoncillos(-mamoncillos)
      get().decide(`jefe/${id}`, 'superado')
      get().applyEffects(BOSS_REWARD[id])
    },
    leaveCombat: () => {
      if (get().combat) get().transition('EXPLORING')
    },
    leavePuzzle: () => {
      if (get().puzzle) get().transition('EXPLORING')
    },
    startDialogue: (id) => {
      const dialogue = lore.dialogues[id]
      if (!dialogue || !get().transition('DIALOGUE')) return false
      enterNode(id, entryNode(dialogue, get().progress.decisions))
      return true
    },
    advanceDialogue: (choice) => {
      const current = get().dialogue
      const node = current && lore.dialogues[current.id]?.nodes[current.node]
      if (!current || !node) return
      const picked = node.choices?.[choice ?? -1]
      if (node.choices && !picked) return
      get().applyEffects(picked?.effects)
      const next = node.choices ? picked?.next : node.next
      if (next) enterNode(current.id, next)
      else get().transition('EXPLORING')
    },
  }
})

/** Dificultad vigente según la partida. */
export const tuning = (): Balance => balance(isStory(useGameStore.getState().progress))
