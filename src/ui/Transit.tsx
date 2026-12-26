import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect } from 'react'
import { lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'
import type { BiomeId } from '../store/save'

const FADE = 0.45
const TITLE_SECONDS = 2.8

const CURTAIN_GLOW: Record<BiomeId, string> = {
  campus: 'radial-gradient(ellipse at 50% 48%, rgba(45,66,118,0.42), rgba(8,12,32,0.96) 72%)',
  fruteria: 'radial-gradient(ellipse at 50% 48%, rgba(126,74,38,0.42), rgba(22,12,18,0.96) 72%)',
  clima: 'radial-gradient(ellipse at 50% 48%, rgba(56,102,148,0.42), rgba(10,18,34,0.96) 72%)',
  cine: 'radial-gradient(ellipse at 50% 48%, rgba(104,44,78,0.44), rgba(13,8,25,0.96) 72%)',
  santuario: 'radial-gradient(ellipse at 50% 48%, rgba(68,94,142,0.46), rgba(6,10,30,0.97) 72%)',
}

/** Telón cinematográfico entre biomas y tarjeta de título del acto y la zona. */
export function Transit() {
  const transit = useGameStore((s) => s.transit)
  const biome = useGameStore((s) => s.progress.biome)
  const session = useGameStore((s) => s.session)
  const title = useGameStore((s) => s.showTitle)
  const reduced = useReducedMotion()

  // Temporizadores propios: el viaje termina aunque la animación se interrumpa.
  useEffect(() => {
    if (!transit) return
    const { arrive, endTransit } = useGameStore.getState()
    const timer = setTimeout(transit.arrived ? endTransit : arrive, (transit.arrived ? 0.24 : FADE + 0.06) * 1000)
    return () => clearTimeout(timer)
  }, [transit])

  useEffect(() => {
    if (!title || transit) return
    const timer = setTimeout(() => useGameStore.setState({ showTitle: false }), TITLE_SECONDS * 1000)
    return () => clearTimeout(timer)
  }, [title, transit])

  const entry = lore.biomes[biome]
  const curtainBiome = transit?.arrived ? transit.to : (transit?.from ?? biome)

  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
      <AnimatePresence>
        {transit && (
          <motion.div
            key="curtain"
            className="absolute inset-0 bg-[#080c20]"
            style={{ backgroundImage: CURTAIN_GLOW[curtainBiome] }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: FADE, ease: 'easeInOut' }}
          >
            {!reduced && (
              <motion.div
                className="absolute inset-x-[18%] top-1/2 h-px bg-gradient-to-r from-transparent via-gold/55 to-transparent"
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 0.9 }}
                exit={{ scaleX: 0.2, opacity: 0 }}
                transition={{ duration: FADE * 0.9, ease: 'easeOut' }}
              />
            )}
          </motion.div>
        )}

        {title && (!transit || transit.arrived) && (
          <motion.div
            key={`${session}-${biome}`}
            role="status"
            aria-live="polite"
            className="absolute inset-x-0 top-[16%] flex justify-center px-5 sm:top-[20%]"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -10, scale: 1.01 }}
            transition={{ duration: reduced ? 0.35 : 0.65, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="relative max-w-xl rounded-xl border border-gold/25 bg-[#080c20]/62 px-8 py-5 text-center shadow-[0_14px_48px_rgba(4,6,18,0.6)] backdrop-blur-[2px]">
              <div className="flex items-center justify-center gap-3">
                <motion.span
                  aria-hidden="true"
                  className="h-px w-10 origin-right bg-gradient-to-l from-gold/80 to-transparent"
                  initial={reduced ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.55, delay: 0.08 }}
                />
                <span className="text-xs font-medium tracking-[0.32em] text-gold/95 uppercase sm:text-sm">
                  {entry.act}
                </span>
                <motion.span
                  aria-hidden="true"
                  className="h-px w-10 origin-left bg-gradient-to-r from-gold/80 to-transparent"
                  initial={reduced ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.55, delay: 0.08 }}
                />
              </div>

              <p className="mt-2 font-story text-3xl text-balance text-moon text-shadow-hud sm:text-5xl">
                {entry.name}
              </p>

              <div className="my-2.5 flex items-center justify-center gap-2 text-gold/75" aria-hidden="true">
                <span className="h-px w-8 bg-gold/35" />
                <span className="text-[10px] leading-none">◆</span>
                <span className="h-px w-8 bg-gold/35" />
              </div>

              <p className="font-story text-base italic text-mist/95 sm:text-xl">
                {entry.subtitle}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
