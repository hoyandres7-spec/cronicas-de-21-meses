export type AssetKind = 'image' | 'audio'

export interface AssetEntry {
  /** Identificador único en caché (por ejemplo, `sprite/vanesa` o `audio/campus`). */
  readonly id: string
  /** Ruta o URL del recurso. Usa `import.meta.env.BASE_URL` para rutas locales si configuras `base`. */
  readonly url: string
  readonly kind: AssetKind
}

export type LoadedAsset =
  | { readonly kind: 'image'; readonly data: HTMLImageElement }
  | { readonly kind: 'audio'; readonly data: ArrayBuffer }

export interface LoadProgress {
  readonly loaded: number
  readonly failed: number
  readonly total: number
  /** Avance real normalizado de 0 a 1. */
  readonly progress: number
  readonly currentId: string | null
  readonly failedIds: readonly string[]
  readonly done: boolean
}

export type ProgressListener = (state: LoadProgress) => void

export interface AssetLoaders {
  readonly image: (url: string, signal: AbortSignal) => Promise<HTMLImageElement>
  readonly audio: (url: string, signal: AbortSignal, onFraction: (fraction: number) => void) => Promise<ArrayBuffer>
}

export interface PreloadOptions {
  readonly onProgress?: ProgressListener
  /** Si es true, reintenta recursos que hayan fallado en una precarga anterior. */
  readonly retryFailed?: boolean
  /** Tiempo máximo por recurso en milisegundos antes de pasar a fallback procedural. */
  readonly timeoutMs?: number
}

const DEFAULT_TIMEOUT_MS = 8000

/**
 * Manifiesto de recursos externos a precargar antes de `engine.start()`.
 * Permanece vacío mientras el arte y el audio sean 100 % procedurales.
 */
export const DEFAULT_ASSETS: readonly AssetEntry[] = []

function abortReason(signal: AbortSignal): Error {
  return signal.reason instanceof Error ? signal.reason : new Error('Carga cancelada')
}

function defaultImageLoader(url: string, signal: AbortSignal): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortReason(signal))
      return
    }
    const img = new Image()
    let settled = false

    const cleanup = () => {
      img.removeEventListener('load', onLoad)
      img.removeEventListener('error', onError)
      signal.removeEventListener('abort', onAbort)
    }

    const fail = (err: Error) => {
      if (settled) return
      settled = true
      cleanup()
      reject(err)
    }

    const onAbort = () => {
      img.src = ''
      fail(abortReason(signal))
    }

    const onError = () => {
      fail(new Error(`No se pudo cargar la imagen: ${url}`))
    }

    const onLoad = () => {
      if (settled) return
      const finish = () => {
        if (settled) return
        settled = true
        cleanup()
        resolve(img)
      }
      if (typeof img.decode === 'function') {
        img.decode().then(finish, () => fail(new Error(`No se pudo decodificar la imagen: ${url}`)))
      } else {
        finish()
      }
    }

    img.addEventListener('load', onLoad)
    img.addEventListener('error', onError)
    signal.addEventListener('abort', onAbort, { once: true })
    img.src = url
  })
}

async function defaultAudioLoader(
  url: string,
  signal: AbortSignal,
  onFraction: (fraction: number) => void,
): Promise<ArrayBuffer> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`No se pudo cargar el audio (${response.status}): ${url}`)

  const header = response.headers.get('content-length')
  const total = header ? Number.parseInt(header, 10) : 0
  if (!response.body || !Number.isFinite(total) || total <= 0) {
    const buffer = await response.arrayBuffer()
    onFraction(1)
    return buffer
  }

  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let received = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    received += value.byteLength
    onFraction(Math.min(1, received / total))
  }

  const merged = new Uint8Array(received)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  onFraction(1)
  return merged.buffer
}

function dedupe(entries: readonly AssetEntry[]): AssetEntry[] {
  const seen = new Set<string>()
  const unique: AssetEntry[] = []
  for (const entry of entries) {
    if (seen.has(entry.id)) continue
    seen.add(entry.id)
    unique.push(entry)
  }
  return unique
}

const DEFAULT_LOADERS: AssetLoaders = {
  image: defaultImageLoader,
  audio: defaultAudioLoader,
}

const EMPTY_PROGRESS: LoadProgress = {
  loaded: 0,
  failed: 0,
  total: 0,
  progress: 1,
  currentId: null,
  failedIds: [],
  done: true,
}

/**
 * Precarga asíncrona con caché en memoria, progreso real y degradación segura
 * al renderizado procedural si un recurso falla o excede el tiempo límite.
 */
export class AssetLoader {
  private readonly cache = new Map<string, LoadedAsset>()
  private readonly failed = new Set<string>()
  private readonly inflight = new Map<string, Promise<LoadedAsset | null>>()
  private readonly loaders: AssetLoaders
  private lastProgress: LoadProgress = EMPTY_PROGRESS

  constructor(loaders?: Partial<AssetLoaders>) {
    this.loaders = {
      image: loaders?.image ?? DEFAULT_LOADERS.image,
      audio: loaders?.audio ?? DEFAULT_LOADERS.audio,
    }
  }

  get(id: string): LoadedAsset | null {
    return this.cache.get(id) ?? null
  }

  /** Devuelve la imagen precargada, o `null` para usar el sprite procedural. */
  getImage(id: string): HTMLImageElement | null {
    const asset = this.cache.get(id)
    return asset?.kind === 'image' ? asset.data : null
  }

  /** Devuelve el audio sin decodificar (compatible con el gesto previo en Safari iOS). */
  getAudio(id: string): ArrayBuffer | null {
    const asset = this.cache.get(id)
    return asset?.kind === 'audio' ? asset.data : null
  }

  has(id: string): boolean {
    return this.cache.has(id)
  }

  isFailed(id: string): boolean {
    return this.failed.has(id)
  }

  getFailedIds(): string[] {
    return [...this.failed]
  }

  getProgress(): LoadProgress {
    return this.lastProgress
  }

  clear(): void {
    this.cache.clear()
    this.failed.clear()
    this.inflight.clear()
    this.lastProgress = EMPTY_PROGRESS
  }

  async preload(entries: readonly AssetEntry[], options: PreloadOptions = {}): Promise<LoadProgress> {
    const list = dedupe(entries)
    const { onProgress, retryFailed = false, timeoutMs = DEFAULT_TIMEOUT_MS } = options
    const total = list.length

    if (total === 0) {
      this.lastProgress = EMPTY_PROGRESS
      onProgress?.(EMPTY_PROGRESS)
      return EMPTY_PROGRESS
    }

    const fractions = new Map<string, number>()
    let loaded = 0
    let failed = 0
    const failedIds: string[] = []
    let currentId: string | null = null

    const snapshot = (done: boolean): LoadProgress => {
      let sum = 0
      for (const value of fractions.values()) sum += value
      const state: LoadProgress = {
        loaded,
        failed,
        total,
        progress: done ? 1 : Math.min(1, sum / total),
        currentId,
        failedIds: [...failedIds],
        done,
      }
      this.lastProgress = state
      return state
    }

    const emit = (done = false) => {
      onProgress?.(snapshot(done))
    }

    emit(false)

    await Promise.all(list.map(async (entry) => {
      const { id } = entry

      if (this.cache.has(id)) {
        loaded += 1
        fractions.set(id, 1)
        emit(false)
        return
      }

      if (this.failed.has(id) && !retryFailed) {
        failed += 1
        failedIds.push(id)
        fractions.set(id, 1)
        emit(false)
        return
      }

      if (retryFailed) this.failed.delete(id)
      currentId = id
      emit(false)

      const result = await this.fetchWithCache(entry, timeoutMs, (fraction) => {
        const clamped = Math.max(0, Math.min(1, fraction))
        const prev = fractions.get(id) ?? 0
        if (clamped > prev) {
          fractions.set(id, clamped)
          emit(false)
        }
      })

      if (result) {
        loaded += 1
      } else {
        failed += 1
        failedIds.push(id)
      }
      fractions.set(id, 1)
      emit(false)
    }))

    currentId = null
    const finalState = snapshot(true)
    onProgress?.(finalState)
    return finalState
  }

  private fetchWithCache(
    entry: AssetEntry,
    timeoutMs: number,
    onFraction: (fraction: number) => void,
  ): Promise<LoadedAsset | null> {
    const existing = this.inflight.get(entry.id)
    if (existing) return existing

    const task = this.runLoader(entry, timeoutMs, onFraction)
    this.inflight.set(entry.id, task)
    return task
  }

  private async runLoader(
    entry: AssetEntry,
    timeoutMs: number,
    onFraction: (fraction: number) => void,
  ): Promise<LoadedAsset | null> {
    const controller = new AbortController()
    const timer = timeoutMs > 0
      ? setTimeout(() => controller.abort(new Error(`Tiempo agotado al cargar: ${entry.id}`)), timeoutMs)
      : null

    try {
      const asset: LoadedAsset = entry.kind === 'image'
        ? { kind: 'image', data: await this.loaders.image(entry.url, controller.signal) }
        : { kind: 'audio', data: await this.loaders.audio(entry.url, controller.signal, onFraction) }
      this.cache.set(entry.id, asset)
      this.failed.delete(entry.id)
      return asset
    } catch (error) {
      this.failed.add(entry.id)
      const reason = error instanceof Error ? error.message : String(error)
      console.warn(`[AssetLoader] Fallback procedural para "${entry.id}": ${reason}`)
      return null
    } finally {
      if (timer !== null) clearTimeout(timer)
      this.inflight.delete(entry.id)
    }
  }
}

/** Instancia compartida entre el motor, los renderizadores y `GameCanvas`. */
export const assets = new AssetLoader()
