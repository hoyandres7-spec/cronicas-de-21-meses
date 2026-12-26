import { create } from 'zustand'
import type { GameState } from '../types/game'
import { FRAGMENT_TOTAL, MAX_ENERGY, newProgress, type Progress } from './save'

const TRANSITIONS: Record<GameState, readonly GameState[]> = {
  MENU: ['EXPLORING'],
  EXPLORING: ['MENU', 'DIALOGUE', 'PUZZLE', 'COMBAT', 'RHYTHM', 'ENDING'],
  DIALOGUE: ['MENU', 'EXPLORING', 'PUZZLE', 'COMBAT', 'RHYTHM', 'ENDING'],
  PUZZLE: ['MENU', 'EXPLORING', 'DIALOGUE'],
  COMBAT: ['MENU', 'EXPLORING', 'DIALOGUE'],
  RHYTHM: ['MENU', 'EXPLORING', 'DIALOGUE'],
  ENDING: ['MENU'],
}

export function canTransition(from: GameState, to: GameState): boolean {
  return TRANSITIONS[from].includes(to)
}

export type Panel = 'inventory' | 'codex'

interface GameStore {
  state: GameState
  paused: boolean
  panel: Panel | null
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
  setSaveFailed: (failed: boolean) => void
  /** Devuelve false si el fragmento ya se tenía o no existe. */
  collectFragment: (id: number) => boolean
  addMamoncillos: (amount: number) => void
  /** Suma o resta objetos; devuelve false si no hay suficientes. */
  changeItem: (id: string, amount: number) => boolean
  decide: (key: string, value: string) => void
  changeEnergy: (amount: number) => void
}

const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value))

/** El mundo solo avanza al explorar, sin pausa ni paneles abiertos. */
export const worldActive = (s: Pick<GameStore, 'state' | 'paused' | 'panel'>): boolean =>
  s.state === 'EXPLORING' && !s.paused && s.panel === null

export const useGameStore = create<GameStore>()((set, get) => {
  const patch = (change: Partial<Progress>) => set({ progress: { ...get().progress, ...change } })
  return {
    state: 'MENU',
    paused: false,
    panel: null,
    shakeIntensity: 1,
    saveFailed: false,
    progress: newProgress(),
    session: 0,
    transition: (to) => {
      if (!canTransition(get().state, to)) return false
      set({ state: to, paused: false, panel: null })
      return true
    },
    begin: (progress = newProgress()) => {
      if (get().state === 'MENU') {
        set({ state: 'EXPLORING', paused: false, panel: null, progress, session: get().session + 1 })
      }
    },
    setPaused: (paused) => {
      if (get().state !== 'MENU' && get().paused !== paused) set({ paused, panel: null })
    },
    togglePanel: (panel) => {
      if (get().state !== 'EXPLORING' || get().paused) return
      set({ panel: get().panel === panel ? null : panel })
    },
    closePanel: () => set({ panel: null }),
    setShakeIntensity: (value) => set({ shakeIntensity: clamp(value, 1) }),
    setSaveFailed: (saveFailed) => {
      if (get().saveFailed !== saveFailed) set({ saveFailed })
    },
    collectFragment: (id) => {
      const { fragments } = get().progress
      if (!Number.isInteger(id) || id < 1 || id > FRAGMENT_TOTAL || fragments.includes(id)) return false
      patch({ fragments: [...fragments, id].sort((a, b) => a - b) })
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
  }
})
