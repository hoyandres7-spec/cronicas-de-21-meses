import { BookOpen, Backpack, Map, Snowflake, Sparkles, Sun } from 'lucide-react'
import { motion } from 'motion/react'
import { fill, lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'
import { SoundControl } from './SoundControl'
import { FRAGMENT_TOTAL, MAX_ENERGY } from '../store/save'

export function Hud() {
  const energy = useGameStore((s) => s.progress.energy)
  const fragments = useGameStore((s) => s.progress.fragments.length)
  const mamoncillos = useGameStore((s) => s.progress.mamoncillos)
  const activeBuffs = useGameStore((s) => s.activeBuffs)
  const climate = useGameStore((s) => s.climate)
  const mission = useGameStore((s) => s.mission)
  const saveFailed = useGameStore((s) => s.saveFailed)
  const { togglePanel } = useGameStore.getState()
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-4">
      <div className="flex flex-col gap-2 text-shadow-hud">
        <div
          role="meter" aria-label={lore.ui.energy} aria-valuemin={0} aria-valuemax={MAX_ENERGY} aria-valuenow={Math.round(energy)}
          className="h-3 w-44 overflow-hidden rounded-full border border-mist/60 bg-night/70"
        >
          <motion.div
            className="h-full origin-left bg-ember" initial={false}
            animate={{ scaleX: energy / MAX_ENERGY }} transition={{ duration: 0.25 }}
          />
        </div>
        <div className="flex gap-5 text-lg">
          <span className="flex items-center gap-1.5" title={lore.ui.fragments}>
            <Sparkles aria-hidden="true" size={18} className="text-gold" />
            <span className="sr-only">{lore.ui.fragments}</span>
            {fragments} / {FRAGMENT_TOTAL}
          </span>
          <span className="flex items-center gap-1.5" title={lore.ui.mamoncillos}>
            <span aria-hidden="true" className="size-4 rounded-full border-2 border-leaf-dark bg-leaf" />
            <span className="sr-only">{lore.ui.mamoncillos}</span>
            {mamoncillos}
          </span>
        </div>
        {activeBuffs.map((id) => <p key={id} className="text-sm text-gold">{lore.buffs[id]}</p>)}
        {climate && (
          <p className="flex items-center gap-2 text-lg">
            {climate === 'frio' ? <Snowflake aria-hidden="true" size={18} className="text-[#d6f1ff]" /> : <Sun aria-hidden="true" size={18} className="text-gold" />}
            {climate === 'frio' ? lore.ui.cold : lore.ui.hot}
            <kbd className="rounded bg-night/80 px-2 font-sans text-sm pointer-coarse:hidden">Q</kbd>
          </p>
        )}
        {mission && <p className="rounded-md bg-night/80 px-3 py-1 text-lg text-gold">{fill(lore.ui.mission, { ...mission })}</p>}
        {saveFailed && <p role="status" className="max-w-xs text-sm text-gold">{lore.ui.saveFailed}</p>}
      </div>
      <nav className="pointer-events-auto flex gap-2">
        <SoundControl />
        <button type="button" className="hud-button" title={`${lore.ui.inventory} (I)`} aria-label={lore.ui.inventory} onClick={() => togglePanel('inventory')}>
          <Backpack aria-hidden="true" size={20} />
        </button>
        <button type="button" className="hud-button" title={`${lore.ui.codex} (C)`} aria-label={lore.ui.codex} onClick={() => togglePanel('codex')}>
          <BookOpen aria-hidden="true" size={20} />
        </button>
        <button type="button" className="hud-button" title={`${lore.ui.map} (M)`} aria-label={lore.ui.map} onClick={() => togglePanel('map')}>
          <Map aria-hidden="true" size={20} />
        </button>
      </nav>
    </div>
  )
}
