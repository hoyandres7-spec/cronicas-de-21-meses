import { motion } from 'motion/react'
import { lore } from '../data/lore'
import { SoundControl } from './SoundControl'
import { isStory, useGameStore } from '../store/gameStore'

export function PauseMenu() {
  const { setPaused, transition, setShakeIntensity, setStory } = useGameStore.getState()
  const story = useGameStore((s) => isStory(s.progress))
  const shake = useGameStore((s) => s.shakeIntensity)
  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="absolute inset-0 grid place-items-center bg-night/80 p-6"
    >
      <div className="flex w-full max-w-xs flex-col gap-4">
        <h2 id="pause-title" className="font-story text-4xl text-moon">{lore.ui.paused}</h2>
        <SoundControl wide />
        <label className="flex flex-col gap-2 text-mist">
          {lore.ui.shake}
          <input
            type="range" min="0" max="1" step="0.1" value={shake}
            onChange={(e) => setShakeIntensity(Number(e.target.value))}
            className="h-11 accent-gold"
          />
        </label>
        <label className="flex cursor-pointer items-start gap-3 text-mist">
          <input type="checkbox" checked={story} onChange={(e) => setStory(e.target.checked)} className="mt-1 size-5 shrink-0 accent-gold" />
          <span>{lore.ui.storyMode}<span className="block text-sm">{lore.ui.storyHint}</span></span>
        </label>
        <button type="button" autoFocus onClick={() => setPaused(false)} className="game-button">{lore.ui.resume}</button>
        <button type="button" onClick={() => transition('MENU')} className="game-button-quiet">{lore.ui.quit}</button>
      </div>
    </motion.div>
  )
}
