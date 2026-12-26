import { Check, Zap } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { audio } from '../audio/AudioManager'
import { fill, lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'
import { isUseful, ITEM_IDS, ITEM_RULES, type ItemId } from '../store/items'
import { MAX_ENERGY } from '../store/save'
import { ItemIcon } from './ItemIcon'

interface UseFeedback {
  key: number
  id: ItemId
  text: string
  effect: string
}

export function Inventory() {
  const reduced = useReducedMotion() === true
  const inventory = useGameStore((s) => s.progress.inventory)
  const mamoncillos = useGameStore((s) => s.progress.mamoncillos)
  const energy = useGameStore((s) => s.progress.energy)
  const [selected, setSelected] = useState<ItemId | null>(null)
  const [feedback, setFeedback] = useState<UseFeedback | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const owned = ITEM_IDS.filter((id) => (inventory[id] ?? 0) > 0)
  const current = selected && owned.includes(selected) ? selected : owned[0]
  const item = current && lore.items[current]
  const energyRatio = Math.max(0, Math.min(1, energy / MAX_ENERGY))

  useEffect(() => () => {
    if (timerRef.current !== null) clearTimeout(timerRef.current)
  }, [])

  const consume = (id: ItemId) => {
    if (!useGameStore.getState().useItem(id)) return
    audio.effect('item')
    if (timerRef.current !== null) clearTimeout(timerRef.current)
    setFeedback({
      key: Date.now(),
      id,
      text: fill(lore.ui.usedItem, { name: lore.items[id].name }),
      effect: lore.items[id].effect,
    })
    timerRef.current = setTimeout(() => {
      setFeedback(null)
      timerRef.current = null
    }, 2600)
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Barra superior compacta de energía y mamoncillos para feedback inmediato al usar objetos. */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-moon/12 bg-night/55 px-4 py-3">
        <div className="flex min-w-44 flex-1 items-center gap-3">
          <span className="shrink-0 text-xs font-medium tracking-wide text-mist uppercase">
            {lore.ui.energy}
          </span>
          <div
            role="meter"
            aria-label={lore.ui.energy}
            aria-valuemin={0}
            aria-valuemax={MAX_ENERGY}
            aria-valuenow={Math.round(energy)}
            className="h-2 flex-1 overflow-hidden rounded-full bg-moon/10"
          >
            <motion.div
              className="h-full origin-left rounded-full bg-linear-to-r from-ember via-[#efab6e] to-gold"
              initial={false}
              animate={{ scaleX: energyRatio }}
              transition={{ duration: reduced ? 0 : 0.35, ease: 'easeOut' }}
            />
          </div>
          <span className="shrink-0 font-mono text-xs text-moon tabular-nums">
            {Math.round(energy)}/{MAX_ENERGY}
          </span>
        </div>

        <p className="inline-flex items-center gap-2 rounded-full border border-leaf/35 bg-leaf/10 px-3 py-1 text-sm font-medium text-moon tabular-nums">
          <span aria-hidden="true" className="size-3 rounded-full border border-leaf-dark bg-leaf" />
          <span>{lore.ui.mamoncillos}: {mamoncillos}</span>
        </p>
      </div>

      {/* Confirmación visual clara tras usar cualquier objeto consumible. */}
      <AnimatePresence mode="wait">
        {feedback && (
          <motion.div
            key={feedback.key}
            role="status"
            aria-live="polite"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.22 }}
            className="flex items-center gap-3 rounded-xl border border-leaf/55 bg-leaf/15 px-4 py-2.5 text-moon shadow-[0_0_24px_rgba(169,200,106,0.2)]"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-leaf text-night">
              <Check aria-hidden="true" size={16} />
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold text-leaf">{feedback.text}</p>
              <p className="text-moon/90">{feedback.effect}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tarjetas de objetos con iconos grandes y botón de uso rápido. */}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
        {ITEM_IDS.map((id) => {
          const amount = inventory[id] ?? 0
          const rule = ITEM_RULES[id]
          const canUse = amount > 0 && isUseful(id, energy, MAX_ENERGY)
          const active = id === current
          return (
            <li key={id} className="flex flex-col">
              {amount > 0 ? (
                <div
                  className={`flex h-full flex-col overflow-hidden rounded-2xl border transition-all ${
                    active
                      ? 'border-gold bg-linear-to-b from-[#232b52] to-[#141936] shadow-[0_0_20px_rgba(244,198,106,0.22)]'
                      : 'border-moon/15 bg-dusk/55 hover:border-moon/35'
                  }`}
                >
                  <motion.button
                    type="button"
                    aria-pressed={active}
                    aria-label={`${lore.items[id].name}: ${amount}`}
                    whileTap={reduced ? undefined : { scale: 0.96 }}
                    onClick={() => setSelected(id)}
                    onFocus={() => setSelected(id)}
                    className="relative flex flex-1 cursor-pointer flex-col items-center gap-1.5 px-2.5 pt-3 pb-2.5 text-center focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-moon"
                  >
                    <span className="absolute top-2 right-2 rounded-full border border-moon/15 bg-night/75 px-2 py-0.5 font-mono text-[11px] font-semibold text-gold tabular-nums">
                      {rule.consumable ? `×${amount}` : '∞'}
                    </span>
                    <div className="mt-1 grid size-20 place-items-center rounded-xl bg-night/35">
                      <ItemIcon id={id} className="size-16 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)] sm:size-[4.5rem]" />
                    </div>
                    <span className="line-clamp-2 text-xs font-medium leading-tight text-moon/95">
                      {lore.items[id].name}
                    </span>
                  </motion.button>

                  {rule.consumable && (
                    <button
                      type="button"
                      disabled={!canUse}
                      onClick={() => consume(id)}
                      aria-label={`${lore.ui.quickUse}: ${lore.items[id].name}`}
                      className="flex min-h-9 cursor-pointer items-center justify-center gap-1 border-t border-moon/12 bg-gold/18 px-2 py-1.5 text-xs font-semibold text-gold transition-colors hover:bg-gold hover:text-night focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-moon disabled:cursor-not-allowed disabled:bg-night/35 disabled:text-mist/45"
                    >
                      <Zap aria-hidden="true" size={12} />
                      <span>{lore.ui.use}</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex h-full min-h-36 flex-col items-center justify-center rounded-2xl border border-dashed border-moon/15 bg-night/35 px-2 text-center text-[11px] text-mist/35">
                  <span className="size-12 rounded-xl border border-dashed border-moon/10" />
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {/* Ficha ampliada del objeto seleccionado. */}
      {current && item ? (
        <div className="flex flex-col gap-4 rounded-2xl border border-moon/12 bg-linear-to-r from-[#161e3e]/90 to-[#111733]/80 p-5 sm:flex-row sm:items-center">
          <div className="grid size-24 shrink-0 place-items-center rounded-2xl border border-gold/35 bg-night/55">
            <ItemIcon id={current} className="size-20 drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-story text-2xl text-gold sm:text-3xl">{item.name}</h3>
            <p className="mt-1 text-base text-mist sm:text-lg">{item.description}</p>
            <p className="mt-2 inline-block rounded-full border border-moon/15 bg-night/50 px-3 py-0.5 text-sm text-moon">
              {item.effect}
            </p>
          </div>
          {ITEM_RULES[current].consumable && (
            <button
              type="button"
              disabled={!isUseful(current, energy, MAX_ENERGY)}
              onClick={() => consume(current)}
              className="game-button shrink-0 rounded-xl disabled:cursor-not-allowed disabled:bg-dusk disabled:text-mist"
            >
              {lore.ui.use}
            </button>
          )}
        </div>
      ) : (
        <p className="rounded-2xl border border-dashed border-moon/15 bg-night/40 p-6 text-center text-lg text-mist">
          {lore.ui.inventoryEmpty}
        </p>
      )}
    </div>
  )
}
