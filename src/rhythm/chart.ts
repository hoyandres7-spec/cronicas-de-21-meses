export const RHYTHM_IDS = ['clic', 'latido'] as const
export type RhythmId = (typeof RHYTHM_IDS)[number]

export interface Note { time: number; lane: number; pitch: number }

export interface Song {
  bpm: number
  /** Raíz y calidad del acorde de cada compás, en ciclo. */
  chords: readonly { root: number; minor: boolean }[]
  /** Un compás por texto: ocho corcheas; 1 a 4 es el carril y punto es silencio. */
  bars: readonly string[]
}

const LOOP = [{ root: 220, minor: true }, { root: 174.61, minor: false }, { root: 261.63, minor: false }, { root: 196, minor: false }]

/** Dos piezas originales, escritas para este juego. */
export const SONGS: Record<RhythmId, Song> = {
  clic: {
    bpm: 104, chords: LOOP,
    bars: [
      '1...3...', '2...4...', '1.2.3...', '4.3.2...',
      '1.3.2.4.', '1.3.2.4.', '1.2.3.4.', '4..2..1.',
      '12..34..', '1.2.4.3.', '1..3..2.', '4.3.2.1.',
      '1.3.12..', '2.4.34..', '1.234...', '4.321...',
      '1.2.3.42', '3.1.2.43', '12.3.4.2', '3.2.4...',
      '1.3.2.4.', '12..43..', '1234....', '1.......',
    ],
  },
  latido: {
    bpm: 92, chords: LOOP,
    bars: ['1...4...', '2...3...', '1.2.3.4.', '4..3..2.', '12..34..', '1.3.2.4.', '1.234...', '4.......'],
  },
}

export const barSeconds = (song: Song): number => 240 / song.bpm
export const songSeconds = (song: Song): number => song.bars.length * barSeconds(song)

/** Convierte los compases en notas con tiempo, carril y altura. */
export function notesOf(song: Song): Note[] {
  const eighth = barSeconds(song) / 8
  return song.bars.flatMap((bar, b) => {
    const chord = song.chords[b % song.chords.length]
    if (!chord) return []
    const steps = [0, chord.minor ? 3 : 4, 7, 12]
    return [...bar].flatMap((mark, i) => {
      if (mark === '.') return []
      const lane = Number(mark) - 1
      return [{ time: (b * 8 + i) * eighth, lane, pitch: chord.root * 2 * 2 ** ((steps[lane] ?? 0) / 12) }]
    })
  })
}
