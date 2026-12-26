import { hash } from '../engine/random'
import type { BiomeId } from '../store/save'

export type TrackId = BiomeId | 'combate' | 'final'

export interface Track {
  bpm: number
  /** Corcheas por compás. */
  steps: number
  /** Acordes en notas MIDI, uno por compás, en ciclo. */
  chords: readonly (readonly number[])[]
  /** Escala de la melodía, en notas MIDI. */
  scale: readonly number[]
  /** Probabilidad de nota en cada corchea. */
  density: number
  wave: 'sine' | 'triangle' | 'square'
  /** Caída de la melodía, en segundos. */
  decay: number
  /** Volumen de la melodía y del colchón, en decibelios. */
  lead: number
  pad: number
  bass: boolean
  beat: boolean
  seed: number
}

/** Piezas originales: cada zona es una receta, no una grabación. */
export const TRACKS: Record<TrackId, Track> = {
  campus: {
    bpm: 72, steps: 8, chords: [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]], scale: [69, 72, 74, 76, 79, 81],
    density: 0.42, wave: 'sine', decay: 1.6, lead: -20, pad: -30, bass: false, beat: false, seed: 3,
  },
  fruteria: {
    bpm: 112, steps: 8, chords: [[50, 54, 57], [55, 59, 62], [57, 61, 64], [50, 54, 57]], scale: [74, 76, 78, 81, 83, 86],
    density: 0.68, wave: 'triangle', decay: 0.28, lead: -19, pad: -34, bass: true, beat: true, seed: 11,
  },
  clima: {
    bpm: 84, steps: 8, chords: [[52, 55, 59], [48, 52, 55], [54, 57, 61], [47, 50, 54]], scale: [76, 78, 79, 83, 85, 88],
    density: 0.5, wave: 'triangle', decay: 1.1, lead: -23, pad: -29, bass: true, beat: false, seed: 23,
  },
  cine: {
    bpm: 96, steps: 6, chords: [[53, 57, 60, 64], [50, 53, 57, 60], [55, 58, 62, 65], [48, 52, 55, 58]], scale: [72, 74, 77, 79, 81, 84],
    density: 0.55, wave: 'sine', decay: 0.8, lead: -20, pad: -29, bass: true, beat: true, seed: 31,
  },
  santuario: {
    bpm: 64, steps: 8, chords: [[53, 57, 60, 64], [55, 59, 62, 65], [52, 55, 59, 62], [57, 60, 64, 67]], scale: [72, 76, 77, 79, 83, 84],
    density: 0.5, wave: 'sine', decay: 2.4, lead: -20, pad: -27, bass: false, beat: false, seed: 47,
  },
  combate: {
    bpm: 132, steps: 8, chords: [[45, 48, 52], [43, 47, 50], [41, 45, 48], [40, 44, 47]], scale: [69, 71, 72, 76, 77, 80],
    density: 0.6, wave: 'square', decay: 0.18, lead: -30, pad: -32, bass: true, beat: true, seed: 59,
  },
  final: {
    bpm: 60, steps: 8, chords: [[48, 55, 60, 64], [43, 50, 59, 62], [45, 52, 60, 64], [41, 48, 57, 60]], scale: [72, 74, 76, 79, 81, 84],
    density: 0.6, wave: 'sine', decay: 2.8, lead: -18, pad: -25, bass: true, beat: false, seed: 21,
  },
}

export interface StepSound { chord: readonly number[] | null; bass: number | null; lead: number | null; kick: boolean; hat: boolean }

/** Lo que suena en una corchea. La frase de cuatro compases se repite con variación. */
export function soundsAt(track: Track, step: number): StepSound {
  const { steps, chords, scale, seed } = track
  const inBar = step % steps
  const bar = Math.floor(step / steps)
  const chord = chords[bar % chords.length] ?? []
  // Compases 1 y 3 comparten dibujo: así la melodía se recuerda.
  const phrase = bar % 4 === 2 ? 0 : bar % 4
  const variation = Math.floor(bar / 8) % 2
  const strong = inBar % 2 === 0
  const plays = hash(inBar + phrase * 16 + variation * 64, seed) < track.density * (strong ? 1.25 : 0.65)
  const degree = Math.floor(hash(inBar + phrase * 16, seed + 5) * scale.length)
  const root = chord[0] ?? 48
  return {
    chord: inBar === 0 ? chord : null,
    bass: track.bass && (inBar === 0 || inBar === steps / 2 + (steps === 6 ? 1 : 0)) ? root - 12 : null,
    lead: plays ? scale[degree] ?? null : null,
    kick: track.beat && inBar === 0,
    hat: track.beat && inBar % 2 === (steps === 6 ? 0 : 1) && inBar !== 0,
  }
}
