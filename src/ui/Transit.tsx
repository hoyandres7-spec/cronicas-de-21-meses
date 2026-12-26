import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'

const FADE = 0.45
const TITLE_SECONDS = 2.4

/** Telón entre zonas y título cinematográfico al llegar. */
export function Transit() {
  const transit = useGameStore((s) => s.transit)
  const biome = useGameStore((s) => s.progress.biome)
  const session = useGameStore((s) => s.session)
  const title = useGameStore((s) => s.showTitle)

  // Temporizadores propios: el viaje termina aunque la animación se interrumpa.
  useEffect(() => {
    if (!transit) return
    const { arrive, endTransit } = useGameStore.getState()
    const timer = setTimeout(transit.arrived ? endTransit : arrive, (transit.arrived ? 0.2 : FADE + 0.05) * 1000)
    return () => clearTimeout(timer)
  }, [transit])
  useEffect(() => {
    if (!title || transit) return
    const timer = setTimeout(() => useGameStore.setState({ showTitle: false }), TITLE_SECONDS * 1000)
    return () => clearTimeout(timer)
  }, [title, transit])

  return (
    <div className="pointer-events-none absolute inset-0">
      <AnimatePresence>
        {transit && (
          <motion.div
            key="curtain" className="absolute inset-0 bg-[#080c20]"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: FADE }}
          />
        )}
        {title && (!transit || transit.arrived) && (
          <motion.div
            key={`${session}-${biome}`} className="absolute inset-x-0 top-1/4 px-6 text-center text-shadow-hud"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}
          >
            <p className="font-story text-4xl text-balance sm:text-6xl">{lore.biomes[biome].name}</p>
            <p className="mt-3 text-lg">{lore.biomes[biome].subtitle}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
