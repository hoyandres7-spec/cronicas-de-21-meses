import { motion, useReducedMotion } from 'motion/react'
import { lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'

export function MainMenu() {
  const transition = useGameStore((s) => s.transition)
  const reduced = useReducedMotion()
  return (
    <motion.main
      initial={{ opacity: reduced ? 1 : 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0 : 0.6 }}
      className="absolute inset-0 flex flex-col justify-end bg-linear-to-t from-night via-night/60 to-transparent p-8 sm:p-14"
    >
      <h1 className="max-w-3xl font-story text-5xl leading-none text-balance text-moon sm:text-7xl">{lore.ui.title}</h1>
      <p className="mt-5 max-w-md text-lg text-mist">{lore.ui.tagline}</p>
      <button type="button" autoFocus onClick={() => transition('EXPLORING')} className="game-button mt-8 self-start">
        {lore.ui.start}
      </button>
    </motion.main>
  )
}
