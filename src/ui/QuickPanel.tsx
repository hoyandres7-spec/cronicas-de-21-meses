import { motion } from 'motion/react'
import { useEffect } from 'react'
import { lore } from '../data/lore'
import { type Panel, useGameStore } from '../store/gameStore'
import { Codex } from './Codex'
import { Inventory } from './Inventory'
import { WorldMap } from './WorldMap'

export function QuickPanel({ panel }: { panel: Panel }) {
  const { closePanel } = useGameStore.getState()

  useEffect(() => {
    const previous = document.activeElement
    return () => {
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [])

  return (
    <motion.section
      role="dialog" aria-modal="true" aria-labelledby="panel-title"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
      className="absolute inset-0 grid place-items-center bg-night/85 p-6"
    >
      <div className={`flex max-h-full w-full flex-col gap-6 overflow-y-auto p-1 ${panel === 'inventory' ? 'max-w-xl' : 'max-w-4xl'}`}>
        <h2 id="panel-title" className="font-story text-4xl">{lore.ui[panel]}</h2>
        {panel === 'inventory' && <Inventory />}
        {panel === 'codex' && <Codex />}
        {panel === 'map' && <WorldMap />}
        <button type="button" autoFocus onClick={closePanel} className="game-button-quiet self-start">{lore.ui.close}</button>
      </div>
    </motion.section>
  )
}
