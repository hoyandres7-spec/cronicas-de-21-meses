import { create } from 'zustand'
import type { GameState } from '../types/game'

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

interface GameStore {
  state: GameState
  paused: boolean
  shakeIntensity: number
  /** Cambia de estado si la transición es válida; devuelve si se aplicó. */
  transition: (to: GameState) => boolean
  setPaused: (paused: boolean) => void
  setShakeIntensity: (value: number) => void
}

export const useGameStore = create<GameStore>()((set, get) => ({
  state: 'MENU',
  paused: false,
  shakeIntensity: 1,
  transition: (to) => {
    if (!canTransition(get().state, to)) return false
    set({ state: to, paused: false })
    return true
  },
  setPaused: (paused) => {
    if (get().state !== 'MENU' && get().paused !== paused) set({ paused })
  },
  setShakeIntensity: (value) => set({ shakeIntensity: Math.min(1, Math.max(0, value)) }),
}))
