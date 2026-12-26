import { ArrowDown, ArrowUp, Check, ChevronDown, ChevronUp, Sparkles } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { audio } from '../audio/AudioManager'
import { fill, lore } from '../data/lore'
import {
  connect,
  deductionHint,
  type HintTier,
  hintTierFor,
  lockHint,
  move,
  orderHint,
  press,
  sameOrder,
  shuffled,
  switchHint,
} from '../puzzles/logic'
import type { Puzzle } from '../puzzles/schema'
import { useGameStore } from '../store/gameStore'

type Of<T extends Puzzle['type']> = Extract<Puzzle, { type: T }>
interface BoardProps<T extends Puzzle['type']> {
  puzzle: Of<T>
  onChange: (solved: boolean) => void
  onAttempt?: () => void
  locked: boolean
  hintTier: HintTier
  reduced: boolean
}

const SPARKS = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2
  const dist = 120 + (i % 3) * 44
  return {
    id: i,
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist * 0.65,
    color: i % 3 === 0 ? '#f4c66a' : i % 3 === 1 ? '#fff4d0' : '#a9c86a',
    size: i % 2 === 0 ? 8 : 5,
  }
})

export function PuzzleScreen() {
  const id = useGameStore((s) => s.puzzle)
  const puzzle = id ? lore.puzzles[id] : undefined
  return id && puzzle ? <Screen key={id} puzzle={puzzle} /> : null
}

function CelebrationBurst({ active, reduced }: { active: boolean; reduced: boolean }) {
  if (!active || reduced) return null
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
      <motion.div
        className="size-40 rounded-full border-2 border-gold/80"
        initial={{ scale: 0.35, opacity: 0.9 }}
        animate={{ scale: 2.6, opacity: 0 }}
        transition={{ duration: 0.75, ease: 'easeOut' }}
      />
      {SPARKS.map((s) => (
        <motion.span
          key={s.id}
          className="absolute rounded-full"
          style={{ width: s.size, height: s.size, backgroundColor: s.color }}
          initial={{ x: 0, y: 0, scale: 1.2, opacity: 1 }}
          animate={{ x: s.x, y: s.y, scale: 0.1, opacity: 0 }}
          transition={{ duration: 0.72, delay: s.id * 0.015, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
    </div>
  )
}

function Screen({ puzzle }: { puzzle: Puzzle }) {
  const reduced = useReducedMotion() === true
  const [solved, setSolved] = useState(false)
  const [tried, setTried] = useState(false)
  const [failures, setFailures] = useState(0)
  const [done, setDone] = useState(false)
  const [shakeCount, setShakeCount] = useState(0)
  const panel = useRef<HTMLElement>(null)
  useEffect(() => panel.current?.focus(), [])

  const hintTier = hintTierFor(failures)

  const celebrate = () => {
    setDone(true)
    audio.effect('solve')
  }

  // Los interruptores se resuelven solos; los demás se comprueban a propósito.
  const change = (value: boolean) => {
    setSolved(value)
    setTried(false)
    if (value && puzzle.type === 'switches') celebrate()
  }

  const switchAttempt = () => {
    setFailures((f) => f + 1)
  }

  const check = () => {
    if (solved) {
      celebrate()
    } else {
      setTried(true)
      setFailures((f) => f + 1)
      setShakeCount((c) => c + 1)
      audio.effect('miss')
    }
  }

  return (
    <motion.section
      ref={panel}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="puzzle-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.22 }}
      className="absolute inset-0 grid place-items-center overflow-y-auto bg-night/92 p-6 outline-none"
    >
      <motion.div
        animate={done && !reduced ? { scale: [1, 1.02, 1], boxShadow: ['0 0 0 rgba(244,198,106,0)', '0 0 42px rgba(244,198,106,0.38)', '0 0 18px rgba(244,198,106,0.18)'] } : {}}
        transition={{ duration: 0.65, ease: 'easeOut' }}
        className={`relative flex w-full max-w-3xl flex-col gap-6 rounded-2xl border p-6 transition-colors duration-300 sm:p-8 ${
          done ? 'border-gold/65 bg-[#121936]/95' : 'border-mist/20 bg-night/75'
        }`}
      >
        <CelebrationBurst active={done} reduced={reduced} />

        <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="puzzle-title" className="font-story text-4xl text-moon">{puzzle.title}</h2>
            <p className="mt-2 text-lg text-mist">{puzzle.prompt}</p>
          </div>
          {!done && failures > 0 && (
            <div className="flex flex-col items-end gap-1.5 text-xs">
              <span className="rounded-full border border-mist/25 bg-dusk/75 px-3 py-1 font-mono text-mist">
                {fill(lore.ui.puzzleAttempts, { count: failures })}
              </span>
              {hintTier > 0 && (
                <motion.span
                  initial={reduced ? false : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-gold/55 bg-gold/15 px-3 py-1 font-semibold text-gold"
                >
                  <Sparkles aria-hidden="true" size={12} />
                  {lore.ui.puzzleHintActive}
                </motion.span>
              )}
            </div>
          )}
        </div>

        <motion.div
          key={shakeCount}
          animate={shakeCount > 0 && !done && !reduced ? { x: [0, -9, 9, -5, 3, 0] } : { x: 0 }}
          transition={{ duration: 0.34 }}
          className="relative z-10"
        >
          {puzzle.type === 'lock' && <LockBoard puzzle={puzzle} onChange={change} locked={done} hintTier={hintTier} reduced={reduced} />}
          {puzzle.type === 'order' && <OrderBoard puzzle={puzzle} onChange={change} locked={done} hintTier={hintTier} reduced={reduced} />}
          {puzzle.type === 'deduction' && <DeductionBoard puzzle={puzzle} onChange={change} locked={done} hintTier={hintTier} reduced={reduced} />}
          {puzzle.type === 'switches' && <SwitchBoard puzzle={puzzle} onChange={change} onAttempt={switchAttempt} locked={done} hintTier={hintTier} reduced={reduced} />}
        </motion.div>

        <AnimatePresence mode="wait">
          <motion.div
            key={done ? 'solved' : tried ? `hint-${hintTier}` : 'idle'}
            role="status"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className={`relative z-10 min-h-8 text-lg ${done ? 'text-gold' : 'text-mist'}`}
          >
            {done ? (
              <div className="flex items-start gap-2.5">
                <Check aria-hidden="true" className="mt-1 shrink-0 text-leaf" size={20} />
                <div>
                  <p className="font-semibold tracking-wide text-gold">{lore.ui.puzzleSolved}</p>
                  <p className="text-moon/95">{puzzle.success}</p>
                </div>
              </div>
            ) : (tried || hintTier > 0) ? (
              <p>{puzzle.hint}</p>
            ) : null}
          </motion.div>
        </AnimatePresence>

        <div className="relative z-10 flex gap-3">
          {done ? (
            <button type="button" autoFocus className="game-button" onClick={() => useGameStore.getState().solvePuzzle()}>
              {lore.ui.resume}
            </button>
          ) : (
            <>
              {puzzle.type !== 'switches' && (
                <button type="button" className="game-button" onClick={check}>
                  {lore.ui.check}
                </button>
              )}
              <button type="button" className="game-button-quiet" onClick={() => useGameStore.getState().leavePuzzle()}>
                {lore.ui.leave}
              </button>
            </>
          )}
        </div>
      </motion.div>
    </motion.section>
  )
}

function LockBoard({ puzzle, onChange, locked, hintTier, reduced }: BoardProps<'lock'>) {
  const [turns, setTurns] = useState(() => puzzle.wheels.map(() => 0))
  const [dirs, setDirs] = useState<number[]>(() => puzzle.wheels.map(() => 1))
  const hint = lockHint(puzzle.wheels, turns, puzzle.solution, hintTier)

  const turn = (wheel: number, by: number) => {
    const next = turns.map((t, i) => {
      const size = puzzle.wheels[i]?.length ?? 1
      return i === wheel ? (t + by + size) % size : t
    })
    setDirs((prev) => prev.map((d, i) => (i === wheel ? by : d)))
    setTurns(next)
    audio.effect('step')
    onChange(next.every((t, i) => puzzle.wheels[i]?.[t] === puzzle.solution[i]))
  }

  return (
    <div className="flex flex-wrap gap-3">
      {puzzle.wheels.map((wheel, i) => {
        const value = wheel[turns[i] ?? 0] ?? ''
        const aligned = locked || (hintTier > 0 && hint.correct[i])
        const nudge = locked ? 0 : (hint.nudge[i] ?? 0)
        return (
          <motion.div
            key={i}
            animate={locked && !reduced ? { y: [0, -6, 0] } : { y: 0 }}
            transition={{ duration: 0.35, delay: i * 0.06 }}
            className={`relative flex min-w-24 flex-1 flex-col items-center rounded-xl border-2 p-1 transition-colors duration-300 ${
              aligned ? 'border-leaf/80 bg-[#1a2c38]' : 'border-mist/20 bg-dusk'
            }`}
          >
            <button
              type="button"
              disabled={locked}
              aria-label={`${lore.ui.previous} ${i + 1}`}
              className={`puzzle-arrow ${nudge === -1 ? 'ring-2 ring-gold/80 animate-pulse text-gold' : ''}`}
              onClick={() => turn(i, -1)}
            >
              <ChevronUp aria-hidden="true" />
            </button>
            <div className="relative flex h-12 w-full items-center justify-center overflow-hidden rounded-md border border-night/50 bg-gradient-to-b from-night/60 via-[#222949] to-night/60">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.output
                  key={`${i}-${turns[i]}`}
                  initial={reduced ? { opacity: 0 } : { y: (dirs[i] ?? 1) * 22, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={reduced ? { opacity: 0 } : { y: (dirs[i] ?? 1) * -22, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 28 }}
                  className={`font-story text-3xl ${aligned ? 'text-gold' : 'text-moon'}`}
                >
                  {value}
                </motion.output>
              </AnimatePresence>
            </div>
            <button
              type="button"
              disabled={locked}
              aria-label={`${lore.ui.next} ${i + 1}`}
              className={`puzzle-arrow ${nudge === 1 ? 'ring-2 ring-gold/80 animate-pulse text-gold' : ''}`}
              onClick={() => turn(i, 1)}
            >
              <ChevronDown aria-hidden="true" />
            </button>
            <span
              aria-hidden="true"
              className={`mb-1 h-1.5 w-6 rounded-full transition-colors ${aligned ? 'bg-leaf' : 'bg-mist/25'}`}
            />
          </motion.div>
        )
      })}
    </div>
  )
}

function OrderBoard({ puzzle, onChange, locked, hintTier, reduced }: BoardProps<'order'>) {
  const [items, setItems] = useState(() => shuffled(puzzle.items))
  const hint = orderHint(items, puzzle.items, hintTier)

  const shift = (from: number, by: -1 | 1) => {
    const next = move(items, from, by)
    setItems(next)
    audio.effect('step')
    onChange(sameOrder(next, puzzle.items))
  }

  return (
    <ol className="flex flex-col gap-2.5">
      {items.map((item, i) => {
        const aligned = locked || (hintTier > 0 && hint.correct[i])
        const nudge = locked ? 0 : (hint.nudge[i] ?? 0)
        return (
          <motion.li
            layout={!reduced}
            key={item}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className={`flex items-center gap-3 rounded-xl border-2 py-1.5 pr-1.5 pl-3 text-lg transition-colors duration-300 ${
              aligned ? 'border-leaf/75 bg-[#1b2e3a]' : 'border-transparent bg-dusk'
            }`}
          >
            <span
              aria-hidden="true"
              className={`grid size-7 shrink-0 place-items-center rounded-md font-mono text-xs ${
                aligned ? 'bg-leaf/25 text-leaf' : 'bg-night/45 text-mist'
              }`}
            >
              {aligned ? <Check size={14} /> : i + 1}
            </span>
            <span className="flex-1 text-moon">{item}</span>
            <button
              type="button"
              disabled={locked || i === 0}
              aria-label={`${lore.ui.moveUp}: ${item}`}
              className={`puzzle-arrow ${nudge === -1 ? 'ring-2 ring-gold/80 animate-pulse text-gold' : ''}`}
              onClick={() => shift(i, -1)}
            >
              <ArrowUp aria-hidden="true" size={20} />
            </button>
            <button
              type="button"
              disabled={locked || i === items.length - 1}
              aria-label={`${lore.ui.moveDown}: ${item}`}
              className={`puzzle-arrow ${nudge === 1 ? 'ring-2 ring-gold/80 animate-pulse text-gold' : ''}`}
              onClick={() => shift(i, 1)}
            >
              <ArrowDown aria-hidden="true" size={20} />
            </button>
          </motion.li>
        )
      })}
    </ol>
  )
}

function DeductionBoard({ puzzle, onChange, locked, hintTier, reduced }: BoardProps<'deduction'>) {
  const [links, setLinks] = useState<Record<string, string>>({})
  const [active, setActive] = useState<string | null>(puzzle.pairs[0]?.clue ?? null)
  const meanings = useState(() => shuffled(puzzle.pairs.map((p) => p.meaning)))[0]
  const row = (i: number) => ((i + 0.5) / puzzle.pairs.length) * 100
  const hint = deductionHint(puzzle.pairs, links, hintTier)
  const suggestedMeaning = active ? hint.targetFor[active] : undefined

  const pick = (meaning: string) => {
    if (!active) return
    const next = connect(links, active, meaning)
    setLinks(next)
    audio.effect('step')
    setActive(puzzle.pairs.find((p) => !(p.clue in next))?.clue ?? active)
    onChange(puzzle.pairs.every((p) => next[p.clue] === p.meaning))
  }

  return (
    <div>
      <p className="mb-3 text-mist">{lore.ui.chooseClue}</p>
      <div className="grid grid-cols-[2fr_1fr_3fr]">
        <ul className="grid auto-rows-fr gap-2">
          {puzzle.pairs.map(({ clue }) => {
            const isCorrect = locked || hint.correctClues.includes(clue)
            const isWrong = !locked && hint.wrongClues.includes(clue)
            return (
              <li key={clue}>
                <motion.button
                  type="button"
                  disabled={locked}
                  aria-pressed={active === clue}
                  whileTap={reduced ? undefined : { scale: 0.97 }}
                  animate={active === clue && !reduced ? { scale: 1.02 } : { scale: 1 }}
                  onClick={() => setActive(clue)}
                  className={`size-full min-h-16 cursor-pointer rounded-md border-2 px-3 text-left transition-colors ${
                    active === clue
                      ? 'border-moon bg-gold text-night'
                      : isCorrect
                        ? 'border-leaf/80 bg-[#e8f2c8] text-night'
                        : isWrong
                          ? 'border-ember bg-[#f2d0c2] text-night'
                          : 'border-transparent bg-[#e8d2ac] text-night/90'
                  }`}
                >
                  {clue}
                </motion.button>
              </li>
            )
          })}
        </ul>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="size-full overflow-visible">
          {puzzle.pairs.map(({ clue }, i) => {
            const target = meanings.indexOf(links[clue] ?? '')
            if (target < 0) return null
            const isCorrect = locked || hint.correctClues.includes(clue)
            const isWrong = !locked && hint.wrongClues.includes(clue)
            const color = isCorrect ? '#a9c86a' : isWrong ? '#e27a66' : active === clue ? '#f4c66a' : '#d8b482'
            return (
              <g key={`${clue}-${target}`}>
                <motion.path
                  d={`M0 ${row(i)}C50 ${row(i)} 50 ${row(target)} 100 ${row(target)}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={active === clue || isCorrect ? '3.4' : '2.8'}
                  strokeDasharray={isWrong ? '6 5' : undefined}
                  vectorEffect="non-scaling-stroke"
                  initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: reduced ? 0 : 0.28, ease: 'easeOut' }}
                />
                <circle cx="0" cy={row(i)} r="2.2" fill={color} />
                <circle cx="100" cy={row(target)} r="2.2" fill={color} />
              </g>
            )
          })}
        </svg>
        <ul className="grid auto-rows-fr gap-2">
          {meanings.map((meaning) => {
            const isSuggested = !locked && suggestedMeaning === meaning
            const linked = Object.values(links).includes(meaning)
            return (
              <li key={meaning}>
                <motion.button
                  type="button"
                  disabled={locked}
                  whileTap={reduced ? undefined : { scale: 0.98 }}
                  onClick={() => pick(meaning)}
                  className={`size-full min-h-16 cursor-pointer rounded-md border-2 bg-dusk px-3 text-left transition-colors hover:border-mist ${
                    isSuggested
                      ? 'animate-pulse border-gold bg-gold/15 text-moon'
                      : locked
                        ? 'border-leaf/70 bg-[#1a2c38] text-moon'
                        : linked
                          ? 'border-ember text-moon'
                          : 'border-transparent text-mist'
                  }`}
                >
                  {meaning}
                </motion.button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

function SwitchBoard({ puzzle, onChange, onAttempt, locked, hintTier, reduced }: BoardProps<'switches'>) {
  const [state, setState] = useState(puzzle.start)
  const [rippleSet, setRippleSet] = useState<readonly number[]>([])
  const [pulseKey, setPulseKey] = useState(0)
  const recommended = locked ? null : switchHint(state, puzzle.links, hintTier)

  return (
    <div className="flex flex-wrap justify-center gap-5 py-2 sm:justify-start">
      {state.map((on, i) => {
        const isHint = recommended === i
        const rippling = rippleSet.includes(i)
        return (
          <div key={i} className="relative grid place-items-center">
            {isHint && !reduced && (
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute -inset-2 rounded-full border-2 border-gold/80"
                animate={{ scale: [0.96, 1.12, 0.96], opacity: [0.9, 0.35, 0.9] }}
                transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
              />
            )}
            {rippling && !reduced && (
              <motion.span
                key={`${i}-${pulseKey}`}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full border-2 border-moon/80"
                initial={{ scale: 0.9, opacity: 0.85 }}
                animate={{ scale: 1.45, opacity: 0 }}
                transition={{ duration: 0.42, ease: 'easeOut' }}
              />
            )}
            <motion.button
              type="button"
              disabled={locked}
              aria-pressed={on}
              aria-label={`${lore.ui.lamp} ${i + 1}`}
              whileTap={reduced ? undefined : { scale: 0.88 }}
              animate={
                locked && !reduced
                  ? { scale: [1, 1.12, 1] }
                  : { scale: on ? 1.04 : 0.97 }
              }
              transition={
                locked
                  ? { duration: 0.45, delay: i * 0.06 }
                  : { type: 'spring', stiffness: 420, damping: 24 }
              }
              onClick={() => {
                const next = press(state, puzzle.links, i)
                setState(next)
                setRippleSet([i, ...(puzzle.links[i] ?? [])])
                setPulseKey((k) => k + 1)
                audio.effect('step')
                const isSolved = next.every(Boolean)
                if (!isSolved) onAttempt?.()
                onChange(isSolved)
              }}
              className={`relative grid size-20 cursor-pointer place-items-center rounded-full border-4 font-story text-2xl transition-colors focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-moon ${
                on
                  ? 'border-moon bg-gradient-to-b from-[#fff2b8] via-gold to-[#cf9330] text-night shadow-[0_0_26px_rgba(244,198,106,0.55)]'
                  : isHint
                    ? 'border-gold/75 bg-night text-gold'
                    : 'border-dusk bg-night text-mist'
              }`}
            >
              {i + 1}
              {isHint && hintTier >= 2 && (
                <Sparkles
                  aria-hidden="true"
                  size={14}
                  className="absolute -top-1 -right-1 rounded-full bg-night p-0.5 text-gold"
                />
              )}
            </motion.button>
          </div>
        )
      })}
    </div>
  )
}
