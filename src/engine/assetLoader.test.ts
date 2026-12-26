import { describe, expect, it, vi } from 'vitest'
import { type AssetEntry, AssetLoader, type LoadProgress } from './AssetLoader'

const fakeImage = (tag: string) => ({ src: tag }) as HTMLImageElement

describe('AssetLoader', () => {
  it('completa inmediatamente con un manifiesto vacío', async () => {
    const loader = new AssetLoader()
    const updates: LoadProgress[] = []
    const result = await loader.preload([], { onProgress: (p) => updates.push(p) })
    expect(result).toEqual({
      loaded: 0,
      failed: 0,
      total: 0,
      progress: 1,
      currentId: null,
      failedIds: [],
      done: true,
    })
    expect(updates).toHaveLength(1)
  })

  it('precarga imágenes y audio, reporta progreso real y almacena en caché', async () => {
    const image = vi.fn(async (url: string) => fakeImage(url))
    const audio = vi.fn(async (_url: string, _signal: AbortSignal, onFraction: (f: number) => void) => {
      onFraction(0.5)
      onFraction(1)
      return new ArrayBuffer(8)
    })
    const loader = new AssetLoader({ image, audio })
    const manifest: AssetEntry[] = [
      { id: 'sprite/vanesa', url: '/sprites/vanesa.png', kind: 'image' },
      { id: 'audio/campus', url: '/audio/campus.ogg', kind: 'audio' },
    ]
    const progress: number[] = []
    const result = await loader.preload(manifest, { onProgress: (p) => progress.push(p.progress) })

    expect(result).toMatchObject({ loaded: 2, failed: 0, total: 2, progress: 1, done: true, failedIds: [] })
    expect(progress[0]).toBe(0)
    expect(progress).toContain(0.25)
    expect(progress.at(-1)).toBe(1)
    expect(loader.getImage('sprite/vanesa')).toEqual(fakeImage('/sprites/vanesa.png'))
    expect(loader.getAudio('audio/campus')).toBeInstanceOf(ArrayBuffer)
    expect(loader.getImage('audio/campus')).toBeNull()
    expect(loader.getAudio('sprite/vanesa')).toBeNull()

    // Segunda precarga reutiliza el caché sin volver a llamar a los loaders.
    const cached = await loader.preload(manifest)
    expect(cached).toMatchObject({ loaded: 2, failed: 0, total: 2, progress: 1, done: true })
    expect(image).toHaveBeenCalledTimes(1)
    expect(audio).toHaveBeenCalledTimes(1)
  })

  it('reutiliza la misma petición cuando hay precargas concurrentes o IDs duplicados', async () => {
    let release!: () => void
    const image = vi.fn(
      (url: string) =>
        new Promise<HTMLImageElement>((resolve) => {
          release = () => resolve(fakeImage(url))
        }),
    )
    const loader = new AssetLoader({ image })
    const entry: AssetEntry = { id: 'sprite/vanesa', url: '/v.png', kind: 'image' }

    const first = loader.preload([entry, entry])
    const second = loader.preload([entry])
    release()
    const [r1, r2] = await Promise.all([first, second])

    expect(image).toHaveBeenCalledTimes(1)
    expect(r1).toMatchObject({ loaded: 1, total: 1, done: true })
    expect(r2).toMatchObject({ loaded: 1, total: 1, done: true })
  })

  it('aplica fallback seguro si un recurso falla y permite reintentar explícitamente', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    let fail = true
    const image = vi.fn(async (url: string) => {
      if (url === '/roto.png' && fail) throw new Error('404')
      return fakeImage(url)
    })
    const loader = new AssetLoader({ image })
    const manifest: AssetEntry[] = [
      { id: 'sprite/roto', url: '/roto.png', kind: 'image' },
      { id: 'sprite/ok', url: '/ok.png', kind: 'image' },
    ]

    const first = await loader.preload(manifest)
    expect(first).toMatchObject({ loaded: 1, failed: 1, total: 2, progress: 1, done: true, failedIds: ['sprite/roto'] })
    expect(loader.isFailed('sprite/roto')).toBe(true)
    expect(loader.getImage('sprite/roto')).toBeNull()
    expect(loader.getImage('sprite/ok')).toEqual(fakeImage('/ok.png'))
    expect(warn).toHaveBeenCalledTimes(1)

    // Sin retryFailed no vuelve a pedir el recurso fallido.
    const repeat = await loader.preload(manifest)
    expect(repeat.failedIds).toEqual(['sprite/roto'])
    expect(image).toHaveBeenCalledTimes(2)

    // Con retryFailed lo reintenta y lo cachea.
    fail = false
    const retried = await loader.preload(manifest, { retryFailed: true })
    expect(retried).toMatchObject({ loaded: 2, failed: 0, total: 2, failedIds: [], done: true })
    expect(loader.isFailed('sprite/roto')).toBe(false)
    expect(loader.getImage('sprite/roto')).toEqual(fakeImage('/roto.png'))
    warn.mockRestore()
  })

  it('aborta recursos lentos al vencer el timeout y continúa con fallback', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const image = vi.fn(
      (_url: string, signal: AbortSignal) =>
        new Promise<HTMLImageElement>((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason), { once: true })
        }),
    )
    const loader = new AssetLoader({ image })

    const result = await loader.preload([{ id: 'sprite/lento', url: '/lento.png', kind: 'image' }], { timeoutMs: 20 })
    expect(result).toMatchObject({ loaded: 0, failed: 1, total: 1, progress: 1, done: true, failedIds: ['sprite/lento'] })
    expect(loader.getImage('sprite/lento')).toBeNull()
    warn.mockRestore()
  })

  it('limpia caché y fallos con clear()', async () => {
    const image = vi.fn(async (url: string) => fakeImage(url))
    const loader = new AssetLoader({ image })
    await loader.preload([{ id: 'sprite/vanesa', url: '/v.png', kind: 'image' }])
    expect(loader.has('sprite/vanesa')).toBe(true)

    loader.clear()
    expect(loader.has('sprite/vanesa')).toBe(false)
    expect(loader.getFailedIds()).toEqual([])
  })
})
