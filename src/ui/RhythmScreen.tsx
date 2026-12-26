import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { audio } from '../audio/AudioManager'
import { fill, lore } from '../data/lore'
import { type RhythmId, SONGS } from '../rhythm/chart'
import { laneOf, type Rating } from '../rhythm/judge'
import { RhythmGame, type RhythmResult } from '../rhythm/RhythmGame'
import { tuning, useGameStore } from '../store/gameStore'

const FULL_COMBO = 30
const RATING_STYLE: Record<Rating, string> = { perfect: 'text-gold', good: 'text-leaf', miss: 'text-mist' }

export function RhythmScreen({ id }: { id: RhythmId }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const game = useRef<RhythmGame | null>(null)
  const label = useRef<HTMLParagraphElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const combo = useRef<HTMLSpanElement>(null)
  const paused = useGameStore((s) => s.paused)
  const [round, setRound] = useState(0)
  const [result, setResult] = useState<RhythmResult | null>(null)
  const passed = result !== null && result.accuracy >= tuning().rhythm.pass

  useEffect(() => {
    if (!canvas.current) return
    const current = new RhythmGame(canvas.current, SONGS[id], tuning().rhythm)
    game.current = current
    // Se escribe en el DOM directamente: esto ocurre en cada nota.
    current.onRating = (rating) => {
      const { combo: streak } = current.score
      audio.effect(rating)
      if (label.current) {
        label.current.textContent = lore.ui[rating]
        label.current.className = `font-story text-4xl ${RATING_STYLE[rating]}`
        label.current.animate([{ transform: 'scale(1.25)', opacity: 1 }, { transform: 'scale(1)', opacity: 1 }], { duration: 120 })
      }
      if (combo.current) combo.current.textContent = String(streak)
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, streak / FULL_COMBO)})`
    }
    current.onEnd = setResult
    const onKey = (event: KeyboardEvent) => {
      const lane = laneOf(event.code)
      if (lane < 0 || event.repeat || event.ctrlKey || event.metaKey || event.altKey || useGameStore.getState().paused) return
      event.preventDefault()
      current.press(lane)
    }
    const onHide = () => { if (document.hidden) useGameStore.getState().setPaused(true) }
    window.addEventListener('keydown', onKey)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('visibilitychange', onHide)
      current.dispose()
      game.current = null
    }
  }, [id, round])
  useEffect(() => game.current?.setPaused(paused), [paused])

  return (
    <motion.section className="absolute inset-0 bg-night" initial={{ opacity: 0 }} animate={{ opacity: 1 }} aria-label={lore.rhythm[id].title}>
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
      <div className="absolute inset-x-0 bottom-0 flex h-1/2 touch-none justify-center">
        {[0, 1, 2, 3].map((lane) => (
          <div key={lane} className="h-full w-[min(110px,22.7vw)]" onPointerDown={() => game.current?.press(lane)} />
        ))}
      </div>
      <div className="pointer-events-none absolute top-4 left-4 w-48 text-shadow-hud max-sm:w-28">
        <h2 className="font-story text-2xl max-sm:text-lg">{lore.rhythm[id].title}</h2>
        <p className="mt-2 text-lg">{lore.ui.combo}: <span ref={combo}>0</span></p>
        <div className="mt-1 h-3 overflow-hidden rounded-full border border-mist/60 bg-night/70">
          <div ref={bar} style={{ transform: 'scaleX(0)' }} className="h-full origin-left bg-gold transition-transform duration-150" />
        </div>
        <p className="mt-2 text-sm max-sm:hidden">{lore.ui.rhythmHelp}</p>
      </div>
      <button type="button" className="game-button-quiet absolute top-4 right-4" onClick={() => useGameStore.getState().finishRhythm(false)}>{lore.ui.leave}</button>
      <div className="pointer-events-none absolute inset-x-0 top-1/3 text-center text-shadow-hud"><p ref={label} /></div>
      {result && (
        <div className="absolute inset-0 grid place-items-center bg-night/85 p-6">
          <div className="flex max-w-lg flex-col gap-4">
            <h3 className="font-story text-4xl">{passed ? lore.ui.songPassed : lore.ui.songFailed}</h3>
            <p className="text-lg">{passed ? lore.rhythm[id].success : fill(lore.ui.songNeeds, { percent: Math.round(tuning().rhythm.pass * 100) })}</p>
            <dl className="grid grid-cols-[1fr_auto] gap-x-10 gap-y-1 text-lg">
              <dt>{lore.ui.accuracy}</dt><dd>{Math.round(result.accuracy * 100)} %</dd>
              <dt>{lore.ui.bestCombo}</dt><dd>{result.best}</dd>
              <dt className="text-gold">{lore.ui.perfect}</dt><dd>{result.perfect}</dd>
              <dt className="text-leaf">{lore.ui.good}</dt><dd>{result.good}</dd>
              <dt className="text-mist">{lore.ui.miss}</dt><dd>{result.miss}</dd>
            </dl>
            <div className="flex flex-wrap gap-3">
              {passed && <button type="button" autoFocus className="game-button" onClick={() => useGameStore.getState().finishRhythm(true)}>{lore.ui.resume}</button>}
              <button
                type="button" autoFocus={!passed} className={passed ? 'game-button-quiet' : 'game-button'}
                onClick={() => { setResult(null); setRound((r) => r + 1) }}
              >
                {lore.ui.again}
              </button>
              {!passed && <button type="button" className="game-button-quiet" onClick={() => useGameStore.getState().finishRhythm(false)}>{lore.ui.leave}</button>}
            </div>
          </div>
        </div>
      )}
    </motion.section>
  )
}
