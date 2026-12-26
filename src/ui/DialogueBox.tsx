import { motion, useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { audio } from '../audio/AudioManager'
import { lore } from '../data/lore'
import { revealTimes, visibleCount } from '../dialogue/runner'
import type { DialogueNode } from '../dialogue/schema'
import { useGameStore } from '../store/gameStore'
import { Portrait } from './Portrait'

export function DialogueBox() {
  const current = useGameStore((s) => s.dialogue)
  const paused = useGameStore((s) => s.paused)
  const node = current && lore.dialogues[current.id]?.nodes[current.node]
  if (!current || !node) return null
  return <Line key={`${current.id}/${current.node}`} node={node} paused={paused} />
}

const TEXT_SIZES = {
  normal: { body: 'text-lg leading-relaxed sm:text-xl', speaker: 'text-xl', choice: 'text-lg' },
  large: { body: 'text-xl leading-relaxed sm:text-2xl', speaker: 'text-2xl', choice: 'text-lg sm:text-xl' },
  xlarge: { body: 'text-2xl leading-relaxed sm:text-[1.65rem]', speaker: 'text-2xl sm:text-[1.65rem]', choice: 'text-xl' },
} as const

function Line({ node, paused }: { node: DialogueNode; paused: boolean }) {
  const reduced = useReducedMotion() === true
  const dialogueTextSize = useGameStore((s) => s.dialogueTextSize)
  const sizeClass = TEXT_SIZES[dialogueTextSize]
  const speaker = lore.speakers[node.speaker]
  const times = useMemo(() => revealTimes(node.text, node.speed), [node])
  const elapsed = useRef(0)
  const [shown, setShown] = useState(reduced ? node.text.length : 1)
  const [selected, setSelected] = useState(0)
  const done = shown >= node.text.length
  const choices = node.choices

  useEffect(() => {
    if (done || paused) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      elapsed.current += Math.min((now - last) / 1000, 0.05)
      last = now
      const count = visibleCount(times, elapsed.current)
      setShown((before) => {
        const code = node.text.charCodeAt(count - 1)
        if (count > before && /[\p{L}\p{N}]/u.test(String.fromCharCode(code))) audio.letter(speaker?.pitch ?? 300, code, node.speaker)
        return Math.max(before, count)
      })
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [done, paused, node, speaker, times])

  const advance = useCallback((choice?: number) => {
    if (!done) setShown(node.text.length)
    else useGameStore.getState().advanceDialogue(choice)
  }, [done, node])

  useEffect(() => {
    if (paused) return
    const onKey = (event: KeyboardEvent) => {
      const count = choices?.length ?? 0
      const step = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1 }[event.code]
      if (step && done && count) {
        event.preventDefault()
        setSelected((i) => (i + step + count) % count)
      } else if (['KeyE', 'Enter', 'Space'].includes(event.code)) {
        event.preventDefault()
        if (!event.repeat) advance(count ? selected : undefined)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [advance, choices, done, paused, selected])

  return (
    <motion.section
      aria-label={speaker?.name}
      initial={{ y: reduced ? 0 : 12, opacity: 0.6 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.15 }}
      onClick={() => !choices && advance()}
      className="absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] mx-auto flex max-w-4xl cursor-pointer items-start gap-4 rounded-xl border-2 border-dusk bg-night/95 p-4 sm:gap-5 sm:p-5"
    >
      <Portrait speaker={node.speaker} mood={node.mood} talking={!done && !paused} />
      <div className="flex min-h-32 flex-1 flex-col">
        <h2 className={`font-story text-gold ${sizeClass.speaker}`}>{speaker?.name}</h2>
        <p className="sr-only" aria-live="polite">{node.text}</p>
        <p aria-hidden="true" className={`mt-1 ${sizeClass.body}`}>
          {node.text.slice(0, shown)}<span className="invisible">{node.text.slice(shown)}</span>
        </p>
        {done && choices && (
          <ul className="mt-3 flex flex-col gap-1">
            {choices.map((choice, i) => (
              <li key={choice.text}>
                <button
                  type="button" onMouseEnter={() => setSelected(i)} onClick={() => advance(i)}
                  className={`min-h-11 w-full cursor-pointer rounded-md px-4 py-2 text-left ${sizeClass.choice} ${i === selected ? 'bg-gold text-night' : 'bg-dusk'}`}
                >
                  {choice.text}
                </button>
              </li>
            ))}
          </ul>
        )}
        {!choices && <p className={`mt-auto self-end text-sm text-mist ${done ? '' : 'invisible'}`}>{lore.ui.continueHint}</p>}
      </div>
    </motion.section>
  )
}
