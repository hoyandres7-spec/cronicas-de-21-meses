import { ArrowDown, ArrowUp, ChevronDown, ChevronUp } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { lore } from '../data/lore'
import { connect, move, press, sameOrder, shuffled } from '../puzzles/logic'
import type { Puzzle } from '../puzzles/schema'
import { useGameStore } from '../store/gameStore'

type Of<T extends Puzzle['type']> = Extract<Puzzle, { type: T }>
interface BoardProps<T extends Puzzle['type']> { puzzle: Of<T>; onChange: (solved: boolean) => void; locked: boolean }

export function PuzzleScreen() {
  const id = useGameStore((s) => s.puzzle)
  const puzzle = id ? lore.puzzles[id] : undefined
  return id && puzzle ? <Screen key={id} puzzle={puzzle} /> : null
}

function Screen({ puzzle }: { puzzle: Puzzle }) {
  const reduced = useReducedMotion()
  const [solved, setSolved] = useState(false)
  const [tried, setTried] = useState(false)
  const [done, setDone] = useState(false)
  const panel = useRef<HTMLElement>(null)
  useEffect(() => panel.current?.focus(), [])

  // Los interruptores se resuelven solos; los demás se comprueban a propósito.
  const change = (value: boolean) => {
    setSolved(value)
    setTried(false)
    if (value && puzzle.type === 'switches') setDone(true)
  }
  const check = () => (solved ? setDone(true) : setTried(true))

  return (
    <motion.section
      ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="puzzle-title"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}
      className="absolute inset-0 grid place-items-center overflow-y-auto bg-night/92 p-6 outline-none"
    >
      <div className="flex w-full max-w-3xl flex-col gap-6">
        <div>
          <h2 id="puzzle-title" className="font-story text-4xl">{puzzle.title}</h2>
          <p className="mt-2 text-lg text-mist">{puzzle.prompt}</p>
        </div>
        <motion.div animate={tried && !reduced ? { x: [0, -8, 8, -4, 0] } : { x: 0 }} transition={{ duration: 0.3 }}>
          {puzzle.type === 'lock' && <LockBoard puzzle={puzzle} onChange={change} locked={done} />}
          {puzzle.type === 'order' && <OrderBoard puzzle={puzzle} onChange={change} locked={done} />}
          {puzzle.type === 'deduction' && <DeductionBoard puzzle={puzzle} onChange={change} locked={done} />}
          {puzzle.type === 'switches' && <SwitchBoard puzzle={puzzle} onChange={change} locked={done} />}
        </motion.div>
        <p role="status" className={`min-h-7 text-lg ${done ? 'text-gold' : 'text-mist'}`}>{done ? puzzle.success : tried ? puzzle.hint : ''}</p>
        <div className="flex gap-3">
          {done ? (
            <button type="button" autoFocus className="game-button" onClick={() => useGameStore.getState().solvePuzzle()}>{lore.ui.resume}</button>
          ) : (
            <>
              {puzzle.type !== 'switches' && <button type="button" className="game-button" onClick={check}>{lore.ui.check}</button>}
              <button type="button" className="game-button-quiet" onClick={() => useGameStore.getState().leavePuzzle()}>{lore.ui.leave}</button>
            </>
          )}
        </div>
      </div>
    </motion.section>
  )
}

function LockBoard({ puzzle, onChange, locked }: BoardProps<'lock'>) {
  const [turns, setTurns] = useState(() => puzzle.wheels.map(() => 0))
  const turn = (wheel: number, by: number) => {
    const next = turns.map((t, i) => {
      const size = puzzle.wheels[i]?.length ?? 1
      return i === wheel ? (t + by + size) % size : t
    })
    setTurns(next)
    onChange(next.every((t, i) => puzzle.wheels[i]?.[t] === puzzle.solution[i]))
  }
  return (
    <div className="flex flex-wrap gap-3">
      {puzzle.wheels.map((wheel, i) => (
        <div key={i} className="flex min-w-20 flex-1 flex-col items-center rounded-lg bg-dusk">
          <button type="button" disabled={locked} aria-label={`${lore.ui.previous} ${i + 1}`} className="puzzle-arrow" onClick={() => turn(i, -1)}><ChevronUp aria-hidden="true" /></button>
          <output className="font-story text-3xl">{wheel[turns[i] ?? 0]}</output>
          <button type="button" disabled={locked} aria-label={`${lore.ui.next} ${i + 1}`} className="puzzle-arrow" onClick={() => turn(i, 1)}><ChevronDown aria-hidden="true" /></button>
        </div>
      ))}
    </div>
  )
}

function OrderBoard({ puzzle, onChange, locked }: BoardProps<'order'>) {
  const [items, setItems] = useState(() => shuffled(puzzle.items))
  const shift = (from: number, by: -1 | 1) => {
    const next = move(items, from, by)
    setItems(next)
    onChange(sameOrder(next, puzzle.items))
  }
  return (
    <ol className="flex flex-col gap-2">
      {items.map((item, i) => (
        <motion.li layout key={item} transition={{ duration: 0.18 }} className="flex items-center gap-3 rounded-lg bg-dusk py-1 pr-1 pl-4 text-lg">
          <span className="flex-1">{item}</span>
          <button type="button" disabled={locked || i === 0} aria-label={`${lore.ui.moveUp}: ${item}`} className="puzzle-arrow" onClick={() => shift(i, -1)}><ArrowUp aria-hidden="true" size={20} /></button>
          <button type="button" disabled={locked || i === items.length - 1} aria-label={`${lore.ui.moveDown}: ${item}`} className="puzzle-arrow" onClick={() => shift(i, 1)}><ArrowDown aria-hidden="true" size={20} /></button>
        </motion.li>
      ))}
    </ol>
  )
}

function DeductionBoard({ puzzle, onChange, locked }: BoardProps<'deduction'>) {
  const [links, setLinks] = useState<Record<string, string>>({})
  const [active, setActive] = useState<string | null>(puzzle.pairs[0]?.clue ?? null)
  const meanings = useState(() => shuffled(puzzle.pairs.map((p) => p.meaning)))[0]
  const row = (i: number) => ((i + 0.5) / puzzle.pairs.length) * 100
  const pick = (meaning: string) => {
    if (!active) return
    const next = connect(links, active, meaning)
    setLinks(next)
    setActive(puzzle.pairs.find((p) => !(p.clue in next))?.clue ?? active)
    onChange(puzzle.pairs.every((p) => next[p.clue] === p.meaning))
  }
  return (
    <div>
      <p className="mb-3 text-mist">{lore.ui.chooseClue}</p>
      <div className="grid grid-cols-[2fr_1fr_3fr]">
        <ul className="grid auto-rows-fr gap-2">
          {puzzle.pairs.map(({ clue }) => (
            <li key={clue}>
              <button
                type="button" disabled={locked} aria-pressed={active === clue} onClick={() => setActive(clue)}
                className={`size-full min-h-16 cursor-pointer rounded-md px-3 text-left ${active === clue ? 'bg-gold text-night' : 'bg-[#e8d2ac] text-night/90'}`}
              >
                {clue}
              </button>
            </li>
          ))}
        </ul>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="size-full">
          {puzzle.pairs.map(({ clue }, i) => {
            const target = meanings.indexOf(links[clue] ?? '')
            return target < 0 ? null : (
              <motion.path
                key={`${clue}-${target}`} d={`M0 ${row(i)}C50 ${row(i)} 50 ${row(target)} 100 ${row(target)}`}
                fill="none" stroke={active === clue ? '#f4c66a' : '#e27a66'} strokeWidth="3" vectorEffect="non-scaling-stroke"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.25 }}
              />
            )
          })}
        </svg>
        <ul className="grid auto-rows-fr gap-2">
          {meanings.map((meaning) => (
            <li key={meaning}>
              <button
                type="button" disabled={locked} onClick={() => pick(meaning)}
                className={`size-full min-h-16 cursor-pointer rounded-md border-2 bg-dusk px-3 text-left hover:border-mist ${Object.values(links).includes(meaning) ? 'border-ember' : 'border-transparent'}`}
              >
                {meaning}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function SwitchBoard({ puzzle, onChange, locked }: BoardProps<'switches'>) {
  const [state, setState] = useState(puzzle.start)
  return (
    <div className="flex flex-wrap gap-4">
      {state.map((on, i) => (
        <button
          key={i} type="button" disabled={locked} aria-pressed={on} aria-label={`${lore.ui.lamp} ${i + 1}`}
          onClick={() => {
            const next = press(state, puzzle.links, i)
            setState(next)
            onChange(next.every(Boolean))
          }}
          className={`grid size-20 cursor-pointer place-items-center rounded-full border-4 font-story text-2xl transition-colors focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-moon ${on ? 'border-moon bg-gold text-night' : 'border-dusk bg-night text-mist'}`}
        >
          {i + 1}
        </button>
      ))}
    </div>
  )
}
