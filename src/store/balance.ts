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
  world: { hurt: number; missionSeconds: number }
}

const NORMAL: Balance = {
  rhythm: { perfect: 0.05, good: 0.11, pass: 0.6 },
  combat: { calm: 100, damage: 14, pace: 1, good: 24, fair: 10, favorite: 28, memory: 10, shieldHits: 2, shieldCalm: 12, memoryCalm: 8 },
  world: { hurt: 1, missionSeconds: 32 },
}

export const balance = (): Balance => NORMAL
