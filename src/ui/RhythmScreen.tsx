import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { audio } from '../audio/AudioManager'
import { fill, lore } from '../data/lore'
import { type RhythmId, SONGS } from '../rhythm/chart'
import { laneOf, type Rating } from '../rhythm/judge'
import { RhythmGame, type RhythmResult } from '../rhythm/RhythmGame'
import { tuning, useGameStore } from '../store/gameStore'

const FULL_COMBO = 30
const RATING_STYLE: Record<Rating, string> = {
  perfect: 'text-gold drop-shadow-[0_0_16px_rgba(244,198,106,0.7)]',
  good: 'text-leaf drop-shadow-[0_0_12px_rgba(169,200,106,0.55)]',
  miss: 'text-mist/85',
}

export function RhythmScreen({ id }: { id: RhythmId }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const game = useRef<RhythmGame | null>(null)
  const label = useRef<HTMLParagraphElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const combo = useRef<HTMLSpanElement>(null)
  const comboPulse = useRef<HTMLDivElement>(null)
  const paused = useGameStore((s) => s.paused)
  const audioOffsetMs = useGameStore((s) => s.audioOffsetMs)
  const [round, setRound] = useState(0)
  const [result, setResult] = useState<RhythmResult | null>(null)
  const passed = result !== null && result.accuracy >= tuning().rhythm.pass

  useEffect(() => {
    if (!canvas.current) return
    const current = new RhythmGame(canvas.current, SONGS[id], tuning().rhythm, () => useGameStore.getState().audioOffsetMs)
    game.current = current
    // Se escribe en el DOM directamente: esto ocurre en cada nota y en cada frame.
    current.onRating = (rating) => {
      const { combo: streak } = current.score
      audio.effect(rating)
      if (label.current) {
        label.current.textContent = lore.ui[rating]
        label.current.className = `font-story text-4xl sm:text-5xl ${RATING_STYLE[rating]}`
        label.current.animate(
          [
            { transform: rating === 'miss' ? 'translateY(0px) scale(0.95)' : 'translateY(6px) scale(1.28)', opacity: 1 },
            { transform: 'translateY(-10px) scale(1)', opacity: 0.92 },
          ],
          { duration: 220, easing: 'ease-out' },
        )
      }
      if (combo.current) {
        combo.current.textContent = String(streak)
        combo.current.className = streak >= 20 ? 'font-story text-4xl text-gold' : streak >= 10 ? 'font-story text-4xl text-moon' : 'font-story text-4xl text-mist'
      }
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, streak / FULL_COMBO)})`
    }
    current.onPulse = (pulse) => {
      if (!comboPulse.current) return
      const streak = current.score.combo
      const boost = streak > 0 ? 0.18 : 0.05
      comboPulse.current.style.transform = `scale(${1 + pulse * boost})`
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
          <div key={lane} className="h-full w-[min(125px,24vw)]" onPointerDown={() => game.current?.press(lane)} />
        ))}
      </div>
      <div className="pointer-events-none absolute top-4 left-4 w-64 rounded-xl border border-gold/25 bg-night/68 p-3.5 text-shadow-hud backdrop-blur-[2px] max-sm:w-36 max-sm:p-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="truncate font-story text-xl text-moon max-sm:text-base">{lore.rhythm[id].title}</h2>
          <span className="shrink-0 whitespace-nowrap font-mono text-[10px] tracking-wider text-gold/80 max-sm:hidden">{SONGS[id].bpm} BPM</span>
        </div>
        <div ref={comboPulse} className="mt-2 flex origin-left items-baseline gap-2">
          <span ref={combo} className="font-story text-4xl text-mist">0</span>
          <span className="text-xs tracking-[0.2em] text-mist/85 uppercase">{lore.ui.combo}</span>
        </div>
        <div className="mt-1.5 h-2.5 overflow-hidden rounded-full border border-mist/45 bg-night/80">
          <div
            ref={bar}
            style={{ transform: 'scaleX(0)' }}
            className="h-full origin-left bg-gradient-to-r from-leaf via-gold to-[#fff4c8] transition-transform duration-150"
          />
        </div>
        <p className="mt-2 text-xs text-mist/90 max-sm:hidden">{lore.ui.rhythmHelp}</p>
        {audioOffsetMs !== 0 && (
          <p className="mt-1 font-mono text-[10px] text-gold/80">
            {audioOffsetMs > 0 ? `+${audioOffsetMs}` : audioOffsetMs} ms
          </p>
        )}
      </div>
      <button type="button" className="game-button-quiet absolute top-4 right-4" onClick={() => useGameStore.getState().finishRhythm(false)}>{lore.ui.leave}</button>
      <div className="pointer-events-none absolute inset-x-0 top-[6%] text-center text-shadow-hud sm:top-[7%]"><p ref={label} /></div>
      {result && (
        <div className="absolute inset-0 grid place-items-center bg-night/85 p-6 backdrop-blur-[2px]">
          <div className="flex w-full max-w-lg flex-col gap-4 rounded-xl border border-gold/25 bg-[#0e1328]/92 p-7 shadow-[0_20px_60px_rgba(4,6,18,0.75)]">
            <h3 className="font-story text-4xl text-moon">{passed ? lore.ui.songPassed : lore.ui.songFailed}</h3>
            <p className="text-lg text-mist">{passed ? lore.rhythm[id].success : fill(lore.ui.songNeeds, { percent: Math.round(tuning().rhythm.pass * 100) })}</p>
            <dl className="grid grid-cols-[1fr_auto] gap-x-10 gap-y-1 border-y border-gold/20 py-3 text-lg">
              <dt>{lore.ui.accuracy}</dt><dd className="font-mono text-moon">{Math.round(result.accuracy * 100)} %</dd>
              <dt>{lore.ui.bestCombo}</dt><dd className="font-mono text-gold">{result.best}</dd>
              <dt className="text-gold">{lore.ui.perfect}</dt><dd className="font-mono">{result.perfect}</dd>
              <dt className="text-leaf">{lore.ui.good}</dt><dd className="font-mono">{result.good}</dd>
              <dt className="text-mist">{lore.ui.miss}</dt><dd className="font-mono">{result.miss}</dd>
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
