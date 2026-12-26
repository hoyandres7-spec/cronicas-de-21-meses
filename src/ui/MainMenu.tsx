import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'
import { readSave } from '../store/save'

function loadSave() {
  try {
    return readSave(window.localStorage)
  } catch {
    // Algunos navegadores lanzan un error con solo acceder a localStorage.
    return null
  }
}

export function MainMenu() {
  const { begin } = useGameStore.getState()
  const reduced = useReducedMotion()
  const [saved] = useState(loadSave)
  const [confirming, setConfirming] = useState(false)
  return (
    <motion.main
      initial={{ opacity: reduced ? 1 : 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0 : 0.6 }}
      className="absolute inset-0 flex flex-col justify-end bg-linear-to-t from-night via-night/60 to-transparent p-8 sm:p-14"
    >
      <h1 className="max-w-3xl font-story text-5xl leading-none text-balance text-moon sm:text-7xl">{lore.ui.title}</h1>
      <p className="mt-5 max-w-md text-lg text-mist">{confirming ? lore.ui.overwrite : lore.ui.tagline}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        {saved && !confirming && (
          <button type="button" autoFocus onClick={() => begin(saved)} className="game-button">{lore.ui.resume}</button>
        )}
        {confirming && (
          <button type="button" autoFocus onClick={() => setConfirming(false)} className="game-button">{lore.ui.keep}</button>
        )}
        <button
          type="button" autoFocus={!saved}
          onClick={() => (saved && !confirming ? setConfirming(true) : begin())}
          className={saved ? 'game-button-quiet' : 'game-button'}
        >
          {confirming ? lore.ui.confirmNew : saved ? lore.ui.newGame : lore.ui.start}
        </button>
      </div>
    </motion.main>
  )
}
