import type { Note } from './chart'

export type Rating = 'perfect' | 'good' | 'miss'
export interface Windows { perfect: number; good: number }

export const LANE_KEYS = [['KeyD', 'ArrowLeft'], ['KeyF', 'ArrowDown'], ['KeyJ', 'ArrowUp'], ['KeyK', 'ArrowRight']] as const

export const laneOf = (code: string): number => LANE_KEYS.findIndex((keys) => (keys as readonly string[]).includes(code))

const EPSILON = 1e-9

/** Valora la distancia entre pulsación y nota; null si queda fuera de alcance. */
export function rate(offset: number, windows: Windows): Exclude<Rating, 'miss'> | null {
  const distance = Math.abs(offset) - EPSILON
  if (distance <= windows.perfect) return 'perfect'
  return distance <= windows.good ? 'good' : null
}

/** Marcador de una canción: qué notas quedan, combo y precisión. */
export class Score {
  readonly ratings: (Rating | null)[]
  combo = 0
  best = 0
  private readonly notes: readonly Note[]
  private readonly windows: Windows

  constructor(notes: readonly Note[], windows: Windows) {
    this.notes = notes
    this.windows = windows
    this.ratings = notes.map(() => null)
  }

  /** Consume la nota pendiente más cercana del carril. */
  press(lane: number, time: number): Exclude<Rating, 'miss'> | null {
    let index = -1
    let distance = Infinity
    this.notes.forEach((note, i) => {
      const d = Math.abs(note.time - time)
      if (note.lane === lane && this.ratings[i] === null && d < distance) {
        index = i
        distance = d
      }
    })
    const note = this.notes[index]
    const rating = note ? rate(time - note.time, this.windows) : null
    if (!rating) return null
    this.ratings[index] = rating
    this.combo++
    this.best = Math.max(this.best, this.combo)
    return rating
  }

  /** Marca como falladas las notas que ya pasaron; devuelve sus carriles. */
  expire(time: number): number[] {
    const lost: number[] = []
    this.notes.forEach((note, i) => {
      if (this.ratings[i] !== null || time - note.time <= this.windows.good + EPSILON) return
      this.ratings[i] = 'miss'
      this.combo = 0
      lost.push(note.lane)
    })
    return lost
  }

  count(rating: Rating): number {
    return this.ratings.filter((r) => r === rating).length
  }

  get accuracy(): number {
    return this.notes.length === 0 ? 0 : (this.count('perfect') + this.count('good') * 0.6) / this.notes.length
  }
}
