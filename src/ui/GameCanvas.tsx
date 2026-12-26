import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { lore } from '../data/lore'
import { type AssetEntry, assets, DEFAULT_ASSETS, type LoadProgress } from '../engine/AssetLoader'
import { GameEngine } from '../engine/GameEngine'

export interface GameCanvasProps {
  /** Recursos externos a precargar; por defecto todo el arte y audio son procedurales. */
  manifest?: readonly AssetEntry[]
}

const READY: LoadProgress = { loaded: 0, failed: 0, total: 0, progress: 1, currentId: null, failedIds: [], done: true }

export function GameCanvas({ manifest = DEFAULT_ASSETS }: GameCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()
  const [load, setLoad] = useState<LoadProgress>(() =>
    manifest.length === 0
      ? READY
      : { loaded: 0, failed: 0, total: manifest.length, progress: 0, currentId: null, failedIds: [], done: false },
  )

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    let cancelled = false
    let engine: GameEngine | null = null

    void assets
      .preload(manifest, {
        onProgress: (state) => {
          if (!cancelled) setLoad(state)
        },
      })
      .then(() => {
        if (cancelled) return
        engine = new GameEngine(canvas)
        engine.start()
      })

    return () => {
      cancelled = true
      engine?.stop()
    }
  }, [manifest])

  const percent = Math.round(load.progress * 100)

  return (
    <>
      <canvas ref={ref} aria-label={lore.ui.canvasLabel} className="touch-guard block h-full w-full" />
      <AnimatePresence>
        {!load.done && (
          <motion.div
            key="loader"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.35 }}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-night px-8 text-moon"
          >
            <p className="font-story text-3xl text-balance sm:text-4xl">{lore.ui.title}</p>
            <div className="mt-6 w-full max-w-sm">
              <div
                role="progressbar"
                aria-label={lore.ui.loading}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percent}
                className="h-2 w-full overflow-hidden rounded-full bg-dusk"
              >
                <div
                  className="h-full bg-gold transition-[width] duration-150 motion-reduce:transition-none"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <div role="status" aria-live="polite" className="mt-3 flex items-center justify-between text-sm text-mist">
                <span>{lore.ui.loading}</span>
                <span className="tabular-nums">{percent} %</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
