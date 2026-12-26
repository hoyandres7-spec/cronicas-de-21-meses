import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { audio } from '../audio/AudioManager'
import { fill, lore } from '../data/lore'
import { isStory, useGameStore } from '../store/gameStore'
import { FRAGMENT_TOTAL } from '../store/save'
import { playTime } from './constellation'
import { FinaleSky } from './FinaleSky'

type Stage = 'sky' | 'letter' | 'credits'

export function EndingScreen() {
  const [stage, setStage] = useState<Stage>('sky')
  const [arrived, setArrived] = useState(false)
  const onDone = useCallback(() => setArrived(true), [])
  const open = useCallback(() => {
    audio.effect('page')
    setStage('letter')
  }, [])
  return (
    <motion.section className="absolute inset-0 bg-night" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.2 }} aria-label={lore.letter.title}>
      <FinaleSky settled={stage !== 'sky'} onDone={onDone} />
      <AnimatePresence mode="wait">
        {stage === 'sky' && (
          <motion.div key="sky" exit={{ opacity: 0 }} className="absolute inset-0 flex items-end justify-center p-8">
            {arrived ? (
              <motion.button type="button" autoFocus initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="game-button text-xl" onClick={open}>
                {lore.letter.open}
              </motion.button>
            ) : (
              <button type="button" className="ml-auto cursor-pointer rounded-md px-4 py-2 text-mist hover:text-moon focus-visible:outline-3 focus-visible:outline-moon" onClick={() => setStage('letter')}>{lore.ui.skip}</button>
            )}
          </motion.div>
        )}
        {stage === 'letter' && <Letter key="letter" onEnd={() => setStage('credits')} />}
        {stage === 'credits' && <Credits key="credits" onRead={open} />}
      </AnimatePresence>
    </motion.section>
  )
}

function Letter({ onEnd }: { onEnd: () => void }) {
  const reduced = useReducedMotion() === true
  const { letter } = lore
  // Portada, índice de recuerdos y, al final, la dedicatoria (FINAL_SECRET_MESSAGE).
  const total = 2 + letter.FINAL_SECRET_MESSAGE.length
  const [[page, direction], setPage] = useState<readonly [number, 1 | -1]>([0, 1])
  const start = useRef<number | null>(null)
  const turn = useCallback((step: 1 | -1) => {
    const next = page + step
    if (next < 0) return
    audio.effect('page')
    if (next >= total) onEnd()
    else setPage([next, step])
  }, [page, total, onEnd])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || useGameStore.getState().paused) return
      if (event.code === 'ArrowRight' || event.code === 'KeyD' || event.code === 'KeyE') turn(1)
      else if (event.code === 'ArrowLeft' || event.code === 'KeyA') turn(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [turn])

  return (
    <motion.div exit={{ opacity: 0 }} className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-4" style={{ perspective: 1600 }}>
      <AnimatePresence mode="wait" initial={false} custom={direction}>
        <motion.article
          key={page} custom={direction} aria-live="polite"
          initial={reduced ? { opacity: 0 } : { opacity: 0, rotateY: direction * 70 }}
          animate={{ opacity: 1, rotateY: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, rotateY: direction * -70 }}
          transition={{ duration: reduced ? 0.1 : 0.35, ease: 'easeInOut' }}
          style={{ transformOrigin: 'left center' }}
          onPointerDown={(e) => { start.current = e.clientX }}
          onPointerUp={(e) => {
            const moved = e.clientX - (start.current ?? e.clientX)
            start.current = null
            if (Math.abs(moved) > 50) turn(moved < 0 ? 1 : -1)
          }}
          className="flex h-[min(34rem,76vh)] w-full max-w-2xl touch-pan-y flex-col overflow-y-auto rounded-sm bg-[#f7ecd2] p-8 font-story text-[#3a2622] shadow-[0_18px_50px_rgba(4,6,20,.6)] sm:p-12"
        >
          {page === 0 && (
            <div className="my-auto">
              <h2 className="text-5xl text-balance">{letter.title}</h2>
              <p className="mt-6 text-xl leading-relaxed">{letter.cover}</p>
            </div>
          )}
          {page === 1 && (
            <>
              <h2 className="text-3xl">{letter.index}</h2>
              <ol className="mt-5 list-inside list-decimal gap-x-8 text-lg leading-relaxed sm:columns-2">
                {lore.fragments.map((fragment) => <li key={fragment.title}>{fragment.title}</li>)}
              </ol>
            </>
          )}
          {page >= 2 && <p className="my-auto text-xl leading-loose whitespace-pre-line">{letter.FINAL_SECRET_MESSAGE[page - 2]}</p>}
        </motion.article>
      </AnimatePresence>
      <nav className="flex items-center gap-4">
        <button type="button" className="game-button-quiet disabled:opacity-40" disabled={page === 0} onClick={() => turn(-1)}>{lore.ui.pageBack}</button>
        <span className="min-w-16 text-center">{page + 1} / {total}</span>
        <button type="button" autoFocus className="game-button" onClick={() => turn(1)}>{page === total - 1 ? letter.close : lore.ui.pageNext}</button>
      </nav>
    </motion.div>
  )
}

function Credits({ onRead }: { onRead: () => void }) {
  const { fragments, mamoncillos, playSeconds, decisions } = useGameStore((s) => s.progress)
  const story = useGameStore((s) => isStory(s.progress))
  const bosses = Object.keys(decisions).filter((key) => key.startsWith('jefe/')).length
  const { transition } = useGameStore.getState()
  const stats = [
    [lore.ui.time, fill(lore.ui.timeValue, playTime(playSeconds))],
    [lore.ui.fragments, `${fragments.length} / ${FRAGMENT_TOTAL}`],
    [lore.ui.mamoncillos, mamoncillos],
    [lore.credits.bosses, bosses],
    ...(story ? [[lore.ui.storyMode, lore.credits.on]] : []),
  ] as const
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }} className="absolute inset-0 overflow-y-auto bg-night/65 p-6">
      <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center gap-8">
        <header>
          <h2 className="font-story text-5xl text-balance sm:text-6xl">{lore.ui.title}</h2>
          <p className="mt-4 text-xl text-gold">{lore.credits.made}</p>
        </header>
        <dl className="grid grid-cols-2 gap-x-10 gap-y-5 sm:grid-cols-4">
          {stats.map(([name, value]) => (
            <div key={name}><dt className="text-mist">{name}</dt><dd className="font-story text-3xl">{value}</dd></div>
          ))}
        </dl>
        <ul className="flex flex-col gap-1 text-lg text-mist">
          {lore.credits.lines.map((line) => <li key={line}>{line}</li>)}
        </ul>
        <div className="flex flex-wrap gap-3">
          <button type="button" autoFocus className="game-button" onClick={() => transition('EXPLORING')}>{lore.credits.back}</button>
          <button type="button" className="game-button-quiet" onClick={onRead}>{lore.credits.read}</button>
          <button type="button" className="game-button-quiet" onClick={() => transition('MENU')}>{lore.ui.quit}</button>
        </div>
      </div>
    </motion.div>
  )
}
