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
    <motion.section
      className="absolute inset-0 bg-night"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 1.2 }}
      aria-label={lore.letter.title}
    >
      <FinaleSky settled={stage !== 'sky'} onDone={onDone} />
      <AnimatePresence mode="wait">
        {stage === 'sky' && (
          <motion.div key="sky" exit={{ opacity: 0 }} className="absolute inset-0 flex items-end justify-center p-8">
            {arrived ? (
              <motion.button
                type="button"
                autoFocus
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
                className="game-button rounded-full border border-moon/40 px-8 py-3 text-xl shadow-[0_0_28px_rgba(244,198,106,0.45)]"
                onClick={open}
              >
                {lore.letter.open}
              </motion.button>
            ) : (
              <button
                type="button"
                className="ml-auto cursor-pointer rounded-md px-4 py-2 text-mist hover:text-moon focus-visible:outline-3 focus-visible:outline-moon"
                onClick={() => setStage('letter')}
              >
                {lore.ui.skip}
              </button>
            )}
          </motion.div>
        )}
        {stage === 'letter' && <Letter key="letter" onEnd={() => setStage('credits')} />}
        {stage === 'credits' && <Credits key="credits" onRead={open} />}
      </AnimatePresence>
    </motion.section>
  )
}

function WaxSeal() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="mx-auto mb-5 size-14 drop-shadow-[0_4px_10px_rgba(92,28,28,0.35)]">
      <circle cx="32" cy="32" r="28" fill="#8f2928" />
      <circle cx="32" cy="32" r="22" fill="#a83431" stroke="#e8c37c" strokeWidth="1.2" strokeOpacity="0.65" />
      <path
        d="M32 43 C22 36 18 30 18 24.5 C18 20.5 21.2 18 24.6 18 C27.4 18 29.9 19.6 32 22.3 C34.1 19.6 36.6 18 39.4 18 C42.8 18 46 20.5 46 24.5 C46 30 42 36 32 43 Z"
        fill="#f6d88d"
      />
      <circle cx="23" cy="21" r="2" fill="#fff3d2" opacity="0.5" />
    </svg>
  )
}

function LetterCorners() {
  const corner = 'pointer-events-none absolute size-5 border-[#a87e45]/55'
  return (
    <>
      <span aria-hidden="true" className={`${corner} top-3 left-3 border-t border-l`} />
      <span aria-hidden="true" className={`${corner} top-3 right-3 border-t border-r`} />
      <span aria-hidden="true" className={`${corner} bottom-3 left-3 border-b border-l`} />
      <span aria-hidden="true" className={`${corner} bottom-3 right-3 border-b border-r`} />
    </>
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

  const progress = ((page + 1) / total) * 100
  const pageVariants = {
    enter: (dir: 1 | -1) => (reduced ? { opacity: 0 } : { opacity: 0, rotateY: dir * 68, scale: 0.985 }),
    center: { opacity: 1, rotateY: 0, scale: 1 },
    exit: (dir: 1 | -1) => (reduced ? { opacity: 0 } : { opacity: 0, rotateY: dir * -68, scale: 0.985 }),
  }

  return (
    <motion.div
      exit={{ opacity: 0 }}
      className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-4"
      style={{ perspective: 1800 }}
    >
      <div className="relative flex w-full max-w-2xl flex-col items-center">
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.article
            key={page}
            custom={direction}
            variants={pageVariants}
            initial="enter"
            animate="center"
            exit="exit"
            aria-live="polite"
            transition={{ duration: reduced ? 0.12 : 0.45, ease: [0.22, 1, 0.36, 1] }}
            style={{
              transformOrigin: direction > 0 ? 'left center' : 'right center',
              backgroundImage:
                'radial-gradient(ellipse at 50% 42%, #fcf6e6 0%, #f5e7c8 62%, #ead5ac 100%), linear-gradient(90deg, rgba(112,74,34,0.16) 0%, rgba(112,74,34,0.03) 3.5%, rgba(255,255,255,0) 10%, rgba(255,255,255,0) 94%, rgba(112,74,34,0.09) 100%)',
            }}
            onPointerDown={(e) => { start.current = e.clientX }}
            onPointerUp={(e) => {
              const moved = e.clientX - (start.current ?? e.clientX)
              start.current = null
              if (Math.abs(moved) > 50) turn(moved < 0 ? 1 : -1)
            }}
            className="relative flex h-[min(35rem,75vh)] w-full touch-pan-y flex-col overflow-y-auto rounded-[6px] border border-[#b9955d]/55 p-8 font-story text-[#3a2622] shadow-[inset_0_0_46px_rgba(128,88,42,0.18),0_24px_64px_rgba(4,6,20,0.72)] sm:p-12"
          >
            <LetterCorners />
            <div className="pointer-events-none absolute inset-4 rounded-[3px] border border-[#b9955d]/22" aria-hidden="true" />

            {page === 0 && (
              <div className="my-auto text-center">
                <WaxSeal />
                <h2 className="text-4xl text-balance text-[#2d1c19] sm:text-5xl">{letter.title}</h2>
                <div className="my-5 flex items-center justify-center gap-3 text-[#9e743c]/80" aria-hidden="true">
                  <span className="h-px w-12 bg-[#b9955d]/45" />
                  <span className="text-xs leading-none">◆</span>
                  <span className="h-px w-12 bg-[#b9955d]/45" />
                </div>
                <p className="mx-auto max-w-md text-xl leading-relaxed italic text-[#523830]">{letter.cover}</p>
              </div>
            )}

            {page === 1 && (
              <div className="flex flex-col">
                <h2 className="border-b border-[#b9955d]/40 pb-3 text-center text-3xl text-[#2d1c19]">
                  {letter.index}
                </h2>
                <ol className="mt-5 list-inside list-decimal gap-x-8 space-y-1 text-base leading-relaxed text-[#432d27] marker:text-[#9c7240] sm:columns-2 sm:text-lg">
                  {lore.fragments.map((fragment) => <li key={fragment.title}>{fragment.title}</li>)}
                </ol>
              </div>
            )}

            {page >= 2 && (
              <div className="my-auto flex flex-col items-center gap-5">
                <span aria-hidden="true" className="text-xs tracking-[0.4em] text-[#a87e45]/75">✦ ✦ ✦</span>
                <p className="w-full text-xl leading-loose whitespace-pre-line text-[#36221e]">
                  {letter.FINAL_SECRET_MESSAGE[page - 2]}
                </p>
                <span aria-hidden="true" className="h-px w-20 bg-[#b9955d]/45" />
              </div>
            )}
          </motion.article>
        </AnimatePresence>

        {/* Indicador fino de lectura bajo el papel */}
        <div aria-hidden="true" className="mt-2 h-0.5 w-[92%] overflow-hidden rounded-full bg-moon/15">
          <motion.div
            className="h-full bg-gold/80"
            animate={{ width: `${progress}%` }}
            transition={{ duration: reduced ? 0.1 : 0.35, ease: 'easeOut' }}
          />
        </div>
      </div>

      <nav className="flex items-center gap-3 rounded-full border border-gold/25 bg-night/65 px-3 py-1.5 backdrop-blur-[2px]">
        <button
          type="button"
          className="game-button-quiet rounded-full px-5 py-1.5 text-base disabled:opacity-40"
          disabled={page === 0}
          onClick={() => turn(-1)}
        >
          {lore.ui.pageBack}
        </button>
        <span className="min-w-16 text-center text-sm tracking-widest text-mist">{page + 1} / {total}</span>
        <button
          type="button"
          autoFocus
          className="game-button rounded-full px-6 py-1.5 text-base"
          onClick={() => turn(1)}
        >
          {page === total - 1 ? letter.close : lore.ui.pageNext}
        </button>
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
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.8 }}
      className="absolute inset-0 overflow-y-auto bg-night/52 p-6 backdrop-blur-[2px]"
    >
      <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center gap-8">
        <header>
          <h2 className="font-story text-5xl text-balance text-moon text-shadow-hud sm:text-6xl">{lore.ui.title}</h2>
          <p className="mt-4 text-xl text-gold">{lore.credits.made}</p>
        </header>
        <dl className="grid grid-cols-2 gap-x-10 gap-y-5 border-y border-gold/25 py-6 sm:grid-cols-4">
          {stats.map(([name, value]) => (
            <div key={name}><dt className="text-mist">{name}</dt><dd className="font-story text-3xl text-moon">{value}</dd></div>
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
