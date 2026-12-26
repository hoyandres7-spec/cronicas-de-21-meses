import { AnimatePresence } from 'motion/react'
import { useEffect } from 'react'
import { lore } from './data/lore'
import { useGameStore } from './store/gameStore'
import { GameCanvas } from './ui/GameCanvas'
import { MainMenu } from './ui/MainMenu'
import { PauseMenu } from './ui/PauseMenu'
import { TouchControls } from './ui/TouchControls'

export default function App() {
  const state = useGameStore((s) => s.state)
  const paused = useGameStore((s) => s.paused)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== 'Escape' || event.repeat) return
      const store = useGameStore.getState()
      store.setPaused(!store.paused)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="relative h-dvh overflow-hidden bg-night text-moon">
      <GameCanvas />
      {state !== 'MENU' && !paused && (
        <p className="absolute right-4 bottom-4 text-sm text-mist pointer-coarse:hidden">{lore.ui.controls}</p>
      )}
      {state === 'EXPLORING' && !paused && <TouchControls />}
      <AnimatePresence>
        {state === 'MENU' && <MainMenu key="menu" />}
        {paused && <PauseMenu key="pause" />}
      </AnimatePresence>
    </div>
  )
}
