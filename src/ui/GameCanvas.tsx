import { useEffect, useRef } from 'react'
import { lore } from '../data/lore'
import { GameEngine } from '../engine/GameEngine'

export function GameCanvas() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!ref.current) return
    const engine = new GameEngine(ref.current)
    engine.start()
    return () => engine.stop()
  }, [])

  return <canvas ref={ref} aria-label={lore.ui.canvasLabel} className="block h-full w-full" />
}
