import { AnimatePresence, MotionConfig } from 'motion/react'
import { useEffect } from 'react'
import { lore } from './data/lore'
import { useGameStore, worldActive } from './store/gameStore'
import { audio } from './audio/AudioManager'
import { attachCues } from './audio/cues'
import { CombatScreen } from './ui/CombatScreen'
import { DialogueBox } from './ui/DialogueBox'
import { EndingScreen } from './ui/EndingScreen'
import { GameCanvas } from './ui/GameCanvas'
import { Hud } from './ui/Hud'
import { MainMenu } from './ui/MainMenu'
import { Notice } from './ui/Notice'
import { PauseMenu } from './ui/PauseMenu'
import { PuzzleScreen } from './ui/PuzzleScreen'
import { QuickPanel } from './ui/QuickPanel'
import { RhythmScreen } from './ui/RhythmScreen'
import { TouchControls } from './ui/TouchControls'
import { Transit } from './ui/Transit'

function onKey(event: KeyboardEvent): void {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
  const store = useGameStore.getState()
  if (event.code === 'Escape') {
    if (store.panel) store.closePanel()
    else if (store.puzzle && !store.paused) store.leavePuzzle()
    else store.setPaused(!store.paused)
  } else if (event.code === 'KeyI') store.togglePanel('inventory')
  else if (event.code === 'KeyC') store.togglePanel('codex')
  else if (event.code === 'KeyM') store.togglePanel('map')
}

export default function App() {
  const state = useGameStore((s) => s.state)
  const paused = useGameStore((s) => s.paused)
  const panel = useGameStore((s) => s.panel)
  const combat = useGameStore((s) => s.combat)
  const rhythm = useGameStore((s) => s.rhythm)
  const reducedMotion = useGameStore((s) => s.reducedMotion)
  const active = useGameStore(worldActive)

  useEffect(() => {
    const unlock = () => void audio.unlock()
    const recover = () => {
      if (document.visibilityState === 'visible') void audio.resume()
    }
    const onShow = () => void audio.resume()
    window.addEventListener('keydown', onKey)
    window.addEventListener('keydown', unlock)
    window.addEventListener('pointerdown', unlock, { passive: true })
    window.addEventListener('touchend', unlock, { passive: true })
    window.addEventListener('click', unlock, { passive: true })
    window.addEventListener('pageshow', onShow)
    window.addEventListener('focus', onShow)
    document.addEventListener('visibilitychange', recover)
    const silence = attachCues()
    return () => {
      silence()
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keydown', unlock)
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('touchend', unlock)
      window.removeEventListener('click', unlock)
      window.removeEventListener('pageshow', onShow)
      window.removeEventListener('focus', onShow)
      document.removeEventListener('visibilitychange', recover)
    }
  }, [])

  return (
    <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
      <div className="relative h-dvh overflow-hidden bg-night text-moon">
        <GameCanvas />
        {state === 'EXPLORING' && <Hud />}
        {state !== 'MENU' && <Transit />}
        {state !== 'MENU' && <Notice />}
        {state === 'ENDING' && <EndingScreen />}
        {state === 'COMBAT' && combat && <CombatScreen key={combat} id={combat} />}
        {state === 'RHYTHM' && rhythm && <RhythmScreen key={rhythm} id={rhythm} />}
        {state === 'PUZZLE' && <PuzzleScreen />}
        {state === 'DIALOGUE' && <DialogueBox />}
        {active && (
          <>
            <p className="absolute right-4 bottom-4 text-sm whitespace-pre text-shadow-hud pointer-coarse:hidden">{lore.ui.controls}</p>
            <TouchControls />
          </>
        )}
        <AnimatePresence>
          {state === 'MENU' && <MainMenu key="menu" />}
          {panel && <QuickPanel key="panel" panel={panel} />}
          {paused && <PauseMenu key="pause" />}
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}
