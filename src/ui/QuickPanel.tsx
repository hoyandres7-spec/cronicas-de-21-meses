import { motion } from 'motion/react'
import { useEffect } from 'react'
import { lore } from '../data/lore'
import { type Panel, useGameStore } from '../store/gameStore'
import { Inventory } from './Inventory'
import { FRAGMENT_TOTAL } from '../store/save'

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
      <div className="flex w-full max-w-lg flex-col gap-6">
        <h2 id="panel-title" className="font-story text-4xl">{panel === 'inventory' ? lore.ui.inventory : lore.ui.codex}</h2>
        {panel === 'inventory' ? <Inventory /> : <Fragments />}
        <button type="button" autoFocus onClick={closePanel} className="game-button-quiet self-start">{lore.ui.close}</button>
      </div>
    </motion.section>
  )
}

function Fragments() {
  const found = useGameStore((s) => s.progress.fragments)
  return (
    <ol className="grid grid-cols-7 gap-3">
      {Array.from({ length: FRAGMENT_TOTAL }, (_, i) => i + 1).map((id) => (
        <li
          key={id} aria-label={`${id}: ${found.includes(id) ? lore.ui.found : lore.ui.locked}`}
          className={`grid aspect-square place-items-center rounded-full border text-lg ${found.includes(id) ? 'border-gold bg-gold text-night' : 'border-mist/40 text-mist'}`}
        >
          {id}
        </li>
      ))}
    </ol>
  )
}
