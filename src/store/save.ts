import { z } from 'zod'

export const FRAGMENT_TOTAL = 21
export const MAX_ENERGY = 100
export const SAVE_KEY = 'cronicas-21-meses/partida'
export const CORRUPT_KEY = `${SAVE_KEY}/danada`

export const BIOMES = ['campus', 'fruteria', 'clima', 'cine', 'santuario'] as const
export type BiomeId = (typeof BIOMES)[number]

const count = z.number().int().nonnegative()

export const progressSchema = z.strictObject({
  biome: z.enum(BIOMES),
  /** Pies del personaje en píxeles; null usa la aparición del mapa. */
  position: z.strictObject({ x: z.number().nonnegative(), y: z.number().nonnegative() }).nullable(),
  fragments: z.array(z.number().int().min(1).max(FRAGMENT_TOTAL)).max(FRAGMENT_TOTAL)
    .refine((ids) => new Set(ids).size === ids.length, 'Fragmentos repetidos'),
  mamoncillos: count,
  inventory: z.record(z.string().min(1), count),
  decisions: z.record(z.string().min(1), z.string()),
  energy: z.number().min(0).max(MAX_ENERGY),
  playSeconds: z.number().nonnegative(),
})
export type Progress = z.infer<typeof progressSchema>

const saveSchema = z.strictObject({ version: z.literal(1), progress: progressSchema })

export const newProgress = (): Progress => ({
  biome: 'campus', position: null, fragments: [], mamoncillos: 0,
  inventory: {}, decisions: {}, energy: MAX_ENERGY, playSeconds: 0,
})

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Lee la partida. Si está dañada la aparta en otra clave en vez de borrarla. */
export function readSave(storage: Store): Progress | null {
  let text: string | null = null
  try {
    text = storage.getItem(SAVE_KEY)
    if (text === null) return null
    return saveSchema.parse(JSON.parse(text)).progress
  } catch {
    try {
      if (text !== null) {
        storage.setItem(CORRUPT_KEY, text)
        storage.removeItem(SAVE_KEY)
      }
    } catch {
      // Sin acceso a localStorage el juego continúa sin partida previa.
    }
    return null
  }
}

/** Devuelve false si el navegador no permite guardar. */
export function writeSave(storage: Store, progress: Progress): boolean {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify({ version: 1, progress }))
    return true
  } catch {
    return false
  }
}

const SAVE_CODE_PREFIX = 'C21M-'
const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder('utf-8', { fatal: true })

export type SaveImportError = 'format' | 'checksum' | 'invalid'
export type SaveImportResult =
  | { ok: true; progress: Progress }
  | { ok: false; error: SaveImportError }

function fnv1a32Hex(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function base64UrlToBytes(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9\-_]+$/.test(input)) return null
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4)
  try {
    const binary = atob(padded)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    return bytes
  } catch {
    return null
  }
}

/** Genera un código portable UTF-8 seguro para copiar entre celular y PC. */
export function exportSaveCode(progress: Progress): string {
  const valid = progressSchema.parse(progress)
  const payload = JSON.stringify({ version: 1, progress: valid })
  const encoded = bytesToBase64Url(textEncoder.encode(payload))
  return `${SAVE_CODE_PREFIX}${encoded}.${fnv1a32Hex(encoded)}`
}

/** Valida e importa un código generado por `exportSaveCode`, tolerando saltos de línea o espacios. */
export function importSaveCode(rawCode: string): SaveImportResult {
  const compact = rawCode.replace(/\s+/g, '')
  if (!compact.startsWith(SAVE_CODE_PREFIX)) return { ok: false, error: 'format' }
  const body = compact.slice(SAVE_CODE_PREFIX.length)
  const dot = body.lastIndexOf('.')
  if (dot <= 0 || dot >= body.length - 1) return { ok: false, error: 'format' }
  const encoded = body.slice(0, dot)
  const checksum = body.slice(dot + 1).toLowerCase()
  if (!/^[0-9a-f]{8}$/.test(checksum)) return { ok: false, error: 'format' }
  if (fnv1a32Hex(encoded) !== checksum) return { ok: false, error: 'checksum' }
  const bytes = base64UrlToBytes(encoded)
  if (!bytes) return { ok: false, error: 'format' }
  try {
    const json = textDecoder.decode(bytes)
    const parsed = saveSchema.parse(JSON.parse(json))
    return { ok: true, progress: parsed.progress }
  } catch {
    return { ok: false, error: 'invalid' }
  }
}

