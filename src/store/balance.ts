/** Todos los números de dificultad del juego. */
export interface Balance {
  rhythm: { perfect: number; good: number; pass: number }
}

const NORMAL: Balance = {
  rhythm: { perfect: 0.05, good: 0.11, pass: 0.6 },
}

export const balance = (): Balance => NORMAL
