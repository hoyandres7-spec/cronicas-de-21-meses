import { X } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect } from 'react'
import { lore } from '../data/lore'
import { type Panel, useGameStore } from '../store/gameStore'
import { Codex } from './Codex'
import { Inventory } from './Inventory'
import { WorldMap } from './WorldMap'

export function QuickPanel({ panel }: { panel: Panel }) {
  const { closePanel } = useGameStore.getState()
  const reduced = useReducedMotion() === true

  useEffect(() => {
    const previous = document.activeElement
    return () => {
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [])

  return (
    <motion.section
      role="dialog"
      aria-modal="true"
      aria-labelledby="panel-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0 : 0.16 }}
      className="absolute inset-0 grid place-items-center bg-[#060917]/78 p-4 backdrop-blur-xs sm:p-6"
    >
      <motion.div
        initial={reduced ? false : { opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduced ? undefined : { opacity: 0, y: 8, scale: 0.99 }}
        transition={{ duration: reduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
        className={`flex max-h-full w-full flex-col gap-3.5 overflow-y-auto rounded-2xl border border-moon/15 bg-[#0d132b]/92 p-4 shadow-[0_24px_72px_rgba(4,6,20,0.72)] backdrop-blur-xl sm:p-5 ${
          panel === 'inventory' ? 'max-w-3xl' : 'max-w-5xl'
        }`}
      >
        <div className="flex items-center justify-between gap-4 border-b border-moon/10 pb-2.5">
          <h2 id="panel-title" className="font-story text-3xl text-moon sm:text-4xl">
            {lore.ui[panel]}
          </h2>
          <button
            type="button"
            autoFocus
            onClick={closePanel}
            aria-label={lore.ui.close}
            title={lore.ui.close}
            className="grid size-10 cursor-pointer place-items-center rounded-xl border border-moon/15 bg-night/55 text-mist transition-colors hover:border-gold/45 hover:bg-dusk hover:text-moon focus-visible:outline-3 focus-visible:outline-moon"
          >
            <X aria-hidden="true" size={18} />
          </button>
        </div>

        {panel === 'inventory' && <Inventory />}
        {panel === 'codex' && <Codex />}
        {panel === 'map' && <WorldMap />}

        <button
          type="button"
          onClick={closePanel}
          className="game-button-quiet self-start rounded-xl border border-moon/12 bg-dusk/75"
        >
          {lore.ui.close}
        </button>
      </motion.div>
    </motion.section>
  )
}
