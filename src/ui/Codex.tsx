import { Clock, Compass, Lock, Sparkles } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { BIOMES, FRAGMENT_RANGE, visited } from '../biomes'
import { fill, lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'
import { type BiomeId, FRAGMENT_TOTAL } from '../store/save'
import { playTime, wordGlow, wordShape } from './constellation'
import { FragmentIcon } from './FragmentIcon'

type Tab = 'gallery' | 'words'
const TABS: readonly Tab[] = ['gallery', 'words']

const zoneForFragment = (id: number): BiomeId =>
  BIOMES.find((b) => {
    const [first, last] = FRAGMENT_RANGE[b]
    return id >= first && id <= last
  }) ?? 'campus'

export function Codex() {
  const [tab, setTab] = useState<Tab>('gallery')
  const progress = useGameStore((s) => s.progress)
  const reduced = useReducedMotion() === true
  const foundCount = progress.fragments.length
  const pct = Math.round((foundCount / FRAGMENT_TOTAL) * 100)
  const visitedCount = BIOMES.filter((b) => visited(b, progress)).length
  const label = { gallery: lore.ui.gallery, words: lore.ui.constellation }

  const stats = [
    { key: 'fragments', name: lore.ui.fragments, value: `${foundCount} / ${FRAGMENT_TOTAL}`, icon: <Sparkles aria-hidden="true" size={14} className="text-gold" /> },
    { key: 'zones', name: lore.ui.zonesVisited, value: `${visitedCount} / ${BIOMES.length}`, icon: <Compass aria-hidden="true" size={14} className="text-[#9fd8c8]" /> },
    { key: 'mamoncillos', name: lore.ui.mamoncillos, value: String(progress.mamoncillos), icon: <span aria-hidden="true" className="size-3 rounded-full border border-leaf-dark bg-leaf" /> },
    { key: 'time', name: lore.ui.time, value: fill(lore.ui.timeValue, playTime(progress.playSeconds)), icon: <Clock aria-hidden="true" size={14} className="text-mist" /> },
  ] as const

  return (
    <div className="flex flex-col gap-3.5">
      {/* Resumen superior de estadísticas y progreso visual de los 21 recuerdos. */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-moon/12 bg-night/55 p-3">
        <div className="flex items-center justify-between gap-3 text-xs font-medium tracking-wide text-mist">
          <span className="uppercase">{lore.ui.gallery}</span>
          <span className="font-mono text-gold tabular-nums">{pct}%</span>
        </div>
        <div
          role="progressbar"
          aria-label={lore.ui.fragments}
          aria-valuemin={0}
          aria-valuemax={FRAGMENT_TOTAL}
          aria-valuenow={foundCount}
          className="h-2 w-full overflow-hidden rounded-full bg-moon/10"
        >
          <motion.div
            className="h-full origin-left rounded-full bg-linear-to-r from-ember via-[#efab6e] to-gold"
            initial={false}
            animate={{ scaleX: foundCount / FRAGMENT_TOTAL }}
            transition={{ duration: reduced ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.map((stat) => (
            <div
              key={stat.key}
              className="flex flex-col gap-1 rounded-xl border border-moon/10 bg-[#141c3c]/75 px-3 py-1.5"
            >
              <dt className="flex items-center gap-1.5 text-[11px] font-medium text-mist/90">
                {stat.icon}
                <span className="truncate">{stat.name}</span>
              </dt>
              <dd className="font-story text-lg leading-none text-moon tabular-nums sm:text-xl">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div role="tablist" className="flex gap-6 border-b border-moon/12">
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls="codex-body"
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
              const next = tab === 'gallery' ? 'words' : 'gallery'
              setTab(next)
              document.getElementById(`tab-${next}`)?.focus()
            }}
            className={`min-h-10 cursor-pointer border-b-3 px-1 text-base font-medium transition-colors focus-visible:outline-3 focus-visible:outline-moon sm:text-lg ${
              tab === id ? 'border-gold text-moon' : 'border-transparent text-mist hover:text-moon'
            }`}
          >
            {label[id]}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="codex-body" aria-labelledby={`tab-${tab}`}>
        {tab === 'gallery' ? <Gallery reduced={reduced} /> : <Words reduced={reduced} />}
      </div>
    </div>
  )
}

function Gallery({ reduced }: { reduced: boolean }) {
  const progress = useGameStore((s) => s.progress)
  const found = progress.fragments
  const [selected, setSelected] = useState(found.at(-1) ?? 1)
  const fragment = lore.fragments[selected - 1]
  const open = found.includes(selected)
  const zone = zoneForFragment(selected)
  const zoneKnown = visited(zone, progress)

  return (
    <div className="flex flex-col gap-3.5">
      <ol className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-7">
        {lore.fragments.map((entry, i) => {
          const id = i + 1
          const has = found.includes(id)
          const active = selected === id
          return (
            <li key={id}>
              <motion.button
                type="button"
                aria-pressed={active}
                aria-label={has ? `${id}: ${entry.title}` : `${id}: ${lore.ui.locked}`}
                whileHover={reduced ? undefined : { y: -2 }}
                whileTap={reduced ? undefined : { scale: 0.96 }}
                onClick={() => setSelected(id)}
                onFocus={() => setSelected(id)}
                className={`relative flex h-20 w-full cursor-pointer flex-col items-center justify-between overflow-hidden rounded-xl border p-1.5 text-center transition-colors focus-visible:outline-3 focus-visible:outline-moon ${
                  has
                    ? active
                      ? 'border-moon bg-linear-to-b from-[#2b3158] to-[#1a1f3d] shadow-[0_0_20px_rgba(244,198,106,0.28)]'
                      : 'border-gold/45 bg-linear-to-b from-[#22284a] to-[#141933] hover:border-gold/80'
                    : active
                      ? 'border-mist/70 bg-dusk/65'
                      : 'border-dashed border-moon/18 bg-night/45 hover:border-moon/35'
                }`}
              >
                <span className={`self-start font-mono text-[10px] leading-none ${has ? 'text-gold/90' : 'text-mist/65'}`}>
                  {String(id).padStart(2, '0')}
                </span>
                {has ? (
                  <span className="grid size-8 place-items-center rounded-full bg-gold text-night shadow-[0_0_12px_rgba(244,198,106,0.4)]">
                    <FragmentIcon name={entry.icon} size={16} />
                  </span>
                ) : (
                  <span className="grid size-8 place-items-center rounded-full border border-moon/15 bg-dusk/45 text-mist/65">
                    <Lock aria-hidden="true" size={13} />
                  </span>
                )}
                <span className={`line-clamp-1 w-full text-[10px] leading-tight ${has ? 'text-moon/92' : 'text-mist/60'}`}>
                  {has ? entry.title : lore.ui.locked}
                </span>
              </motion.button>
            </li>
          )
        })}
      </ol>

      <div
        className="min-h-28 rounded-2xl border border-moon/12 bg-linear-to-r from-[#161e3e]/90 to-[#111733]/80 p-4"
        aria-live="polite"
      >
        <AnimatePresence mode="wait">
          {open && fragment ? (
            <motion.div
              key={selected}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.22 }}
              className="flex flex-col gap-4 sm:flex-row sm:items-start"
            >
              <div className="grid size-16 shrink-0 place-items-center rounded-2xl border border-gold/60 bg-gold text-night shadow-[0_0_24px_rgba(244,198,106,0.32)]">
                <FragmentIcon name={fragment.icon} size={30} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full border border-gold/40 bg-gold/12 px-2.5 py-0.5 font-mono text-gold">
                    #{String(selected).padStart(2, '0')}
                  </span>
                  <span className="rounded-full border border-moon/15 bg-night/50 px-2.5 py-0.5 text-mist">
                    {lore.biomes[zone].name}
                  </span>
                  <span className="text-mist/80">{fragment.date}</span>
                </div>
                <h3 className="mt-2 font-story text-2xl text-gold sm:text-3xl">{fragment.title}</h3>
                <p className="mt-2 text-base leading-relaxed text-moon/92 sm:text-lg">{fragment.dedication}</p>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={`locked-${selected}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.18 }}
              className="flex items-start gap-3.5 text-mist"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-dashed border-moon/20 bg-dusk/35 text-mist/70">
                <Lock aria-hidden="true" size={20} />
              </span>
              <div>
                <p className="font-mono text-xs text-mist/70">
                  #{String(selected).padStart(2, '0')} · {zoneKnown ? lore.biomes[zone].name : lore.ui.unknownZone}
                </p>
                <p className="mt-1 text-base text-moon/85 sm:text-lg">
                  {fill(lore.ui.lockedFragment, { id: selected })}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

const WORDS = lore.constellation.map((word) => ({ word, shape: wordShape(word) }))

function Words({ reduced }: { reduced: boolean }) {
  const { fragments } = useGameStore((s) => s.progress)
  const glow = wordGlow(fragments.length, WORDS.length, FRAGMENT_TOTAL)

  return (
    <svg
      viewBox="0 0 720 270"
      role="img"
      aria-label={lore.constellation.join(', ')}
      className="w-full rounded-2xl border border-moon/12 bg-[#0a0f22]"
    >
      <defs>
        <radialGradient id="codex-nebula" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#26336a" stopOpacity="0.48" />
          <stop offset="60%" stopColor="#141c3c" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#0a0f22" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="720" height="270" fill="url(#codex-nebula)" />
      {WORDS.map(({ word, shape }, i) => {
        const light = glow[i] ?? 0
        const x = [60, 400, 205][i] ?? 60
        const y = [35, 60, 165][i] ?? 35
        const at = (p: { x: number; y: number }) => ({ x: x + p.x * 11, y: y + p.y * 11 + ((p.x * 7) % 5) })
        return (
          <motion.g
            key={word}
            initial={{ opacity: reduced ? 1 : 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reduced ? 0 : i * 0.16, duration: 0.45 }}
          >
            {shape.lines.map((line, n) => (
              <polyline
                key={n}
                fill="none"
                stroke="#f4c66a"
                strokeWidth={1.1 + light * 1.1}
                strokeOpacity={0.14 + light * 0.78}
                points={line.map((p) => `${at(p).x},${at(p).y}`).join(' ')}
              />
            ))}
            {shape.stars.map((star, n) => {
              const p = at(star)
              const lit = n < Math.round(light * shape.stars.length)
              return (
                <g key={n}>
                  {lit && <circle cx={p.x} cy={p.y} r="9" fill="#f4c66a" opacity="0.22" />}
                  <circle cx={p.x} cy={p.y} r={lit ? 3.5 : 1.8} fill={lit ? '#fff4d0' : '#7d88b3'} />
                </g>
              )
            })}
          </motion.g>
        )
      })}
    </svg>
  )
}
