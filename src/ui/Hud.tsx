import { BookOpen, Backpack, Map, Snowflake, Sparkles, Sun } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { fill, lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'
import { FRAGMENT_TOTAL, MAX_ENERGY } from '../store/save'
import { SoundControl } from './SoundControl'

export function Hud() {
  const reduced = useReducedMotion() === true
  const energy = useGameStore((s) => s.progress.energy)
  const fragments = useGameStore((s) => s.progress.fragments.length)
  const mamoncillos = useGameStore((s) => s.progress.mamoncillos)
  const activeBuffs = useGameStore((s) => s.activeBuffs)
  const climate = useGameStore((s) => s.climate)
  const mission = useGameStore((s) => s.mission)
  const saveFailed = useGameStore((s) => s.saveFailed)
  const { togglePanel } = useGameStore.getState()
  const ratio = Math.max(0, Math.min(1, energy / MAX_ENERGY))
  const lowEnergy = ratio < 0.3

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-3 pl-[max(0.75rem,env(safe-area-inset-left))] sm:pt-[max(1rem,env(safe-area-inset-top))] sm:pr-[max(1rem,env(safe-area-inset-right))] sm:pb-4 sm:pl-[max(1rem,env(safe-area-inset-left))]">
      <div className="flex flex-col items-start gap-1.5">
        <div className="flex flex-col gap-1.5 rounded-2xl border border-moon/12 bg-night/42 px-3 py-2 backdrop-blur-md">
          <div
            role="meter"
            aria-label={lore.ui.energy}
            aria-valuemin={0}
            aria-valuemax={MAX_ENERGY}
            aria-valuenow={Math.round(energy)}
            className="h-1.5 w-28 overflow-hidden rounded-full bg-moon/12 sm:w-32"
          >
            <motion.div
              className={`h-full origin-left rounded-full ${
                lowEnergy
                  ? 'bg-ember'
                  : 'bg-linear-to-r from-ember via-[#efab6e] to-gold'
              }`}
              initial={false}
              animate={{ scaleX: ratio }}
              transition={{ duration: reduced ? 0 : 0.25 }}
            />
          </div>

          <div className="flex items-center gap-3.5 text-xs font-medium tracking-wide text-moon/95 tabular-nums sm:text-sm">
            <span className="flex items-center gap-1.5" title={lore.ui.fragments}>
              <Sparkles aria-hidden="true" size={14} className="text-gold" />
              <span className="sr-only">{lore.ui.fragments}</span>
              <span>
                {fragments}
                <span className="text-mist/80"> / {FRAGMENT_TOTAL}</span>
              </span>
            </span>
            <span aria-hidden="true" className="h-3 w-px bg-moon/15" />
            <span className="flex items-center gap-1.5" title={lore.ui.mamoncillos}>
              <span aria-hidden="true" className="size-2.5 rounded-full border border-leaf-dark bg-leaf" />
              <span className="sr-only">{lore.ui.mamoncillos}</span>
              <span>{mamoncillos}</span>
            </span>
          </div>
        </div>

        {(activeBuffs.length > 0 || climate || mission) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {climate && (
              <p className="inline-flex items-center gap-1.5 rounded-full border border-moon/12 bg-night/45 px-2.5 py-1 text-xs font-medium text-moon/95 backdrop-blur-md">
                {climate === 'frio' ? (
                  <Snowflake aria-hidden="true" size={13} className="text-[#a8e6ff]" />
                ) : (
                  <Sun aria-hidden="true" size={13} className="text-gold" />
                )}
                <span>{climate === 'frio' ? lore.ui.cold : lore.ui.hot}</span>
                <kbd className="rounded bg-moon/12 px-1.5 py-px font-sans text-[10px] text-mist pointer-coarse:hidden">
                  Q
                </kbd>
              </p>
            )}
            {activeBuffs.map((id) => (
              <p
                key={id}
                className="rounded-full border border-gold/30 bg-night/45 px-2.5 py-1 text-xs font-medium text-gold backdrop-blur-md"
              >
                {lore.buffs[id]}
              </p>
            ))}
            {mission && (
              <p className="rounded-full border border-gold/45 bg-night/58 px-2.5 py-1 text-xs font-medium text-gold tabular-nums backdrop-blur-md">
                {fill(lore.ui.mission, { ...mission })}
              </p>
            )}
          </div>
        )}

        {saveFailed && (
          <p
            role="status"
            className="max-w-xs rounded-xl border border-gold/35 bg-night/65 px-2.5 py-1 text-xs text-gold backdrop-blur-md"
          >
            {lore.ui.saveFailed}
          </p>
        )}
      </div>

      <nav className="pointer-events-auto flex items-start gap-1.5">
        <SoundControl />
        <button
          type="button"
          className="hud-button"
          title={`${lore.ui.inventory} (I)`}
          aria-label={lore.ui.inventory}
          onClick={() => togglePanel('inventory')}
        >
          <Backpack aria-hidden="true" size={18} />
        </button>
        <button
          type="button"
          className="hud-button"
          title={`${lore.ui.codex} (C)`}
          aria-label={lore.ui.codex}
          onClick={() => togglePanel('codex')}
        >
          <BookOpen aria-hidden="true" size={18} />
        </button>
        <button
          type="button"
          className="hud-button"
          title={`${lore.ui.map} (M)`}
          aria-label={lore.ui.map}
          onClick={() => togglePanel('map')}
        >
          <Map aria-hidden="true" size={18} />
        </button>
      </nav>
    </div>
  )
}
