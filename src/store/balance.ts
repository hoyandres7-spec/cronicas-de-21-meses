/** Todos los números de dificultad del juego. */
export interface Balance {
  rhythm: { perfect: number; good: number; pass: number }
  combat: {
    calm: number
    damage: number
    /** Velocidad de los ataques; 1 es normal. */
    pace: number
    good: number
    fair: number
    favorite: number
    memory: number
    shieldHits: number
    shieldCalm: number
    memoryCalm: number
  }
  world: {
    /** Multiplica toda pérdida de energía por golpes o clima. */
    hurt: number
    /** Energía que se recupera sola al descansar. */
    rest: number
    missionSeconds: number
    noteSeconds: number
    obstaclePace: number
  }
}

const NORMAL: Balance = {
  rhythm: { perfect: 0.05, good: 0.11, pass: 0.6 },
  combat: { calm: 100, damage: 14, pace: 1, good: 24, fair: 10, favorite: 28, memory: 10, shieldHits: 2, shieldCalm: 12, memoryCalm: 8 },
  world: { hurt: 1, rest: 30, missionSeconds: 32, noteSeconds: 4.5, obstaclePace: 1 },
}

/** Modo Historia: la misma historia, con más aire. */
const STORY: Balance = {
  rhythm: { perfect: 0.08, good: 0.16, pass: 0.4 },
  combat: { calm: 160, damage: 10, pace: 0.7, good: 30, fair: 16, favorite: 34, memory: 18, shieldHits: 3, shieldCalm: 20, memoryCalm: 14 },
  world: { hurt: 0.45, rest: 70, missionSeconds: 55, noteSeconds: 8, obstaclePace: 0.65 },
}

export const STORY_KEY = 'modo/historia'

export const balance = (story: boolean): Balance => (story ? STORY : NORMAL)
