import { Lock } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { fill, lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'
import { FRAGMENT_TOTAL } from '../store/save'
import { playTime, wordGlow, wordShape } from './constellation'
import { FragmentIcon } from './FragmentIcon'

type Tab = 'gallery' | 'words'
const TABS: readonly Tab[] = ['gallery', 'words']

export function Codex() {
  const [tab, setTab] = useState<Tab>('gallery')
  const label = { gallery: lore.ui.gallery, words: lore.ui.constellation }
  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" className="flex gap-6 border-b border-dusk">
        {TABS.map((id) => (
          <button
            key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls="codex-body" tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
              const next = tab === 'gallery' ? 'words' : 'gallery'
              setTab(next)
              document.getElementById(`tab-${next}`)?.focus()
            }}
            className={`min-h-11 cursor-pointer border-b-3 text-lg focus-visible:outline-3 focus-visible:outline-moon ${tab === id ? 'border-gold text-moon' : 'border-transparent text-mist'}`}
          >
            {label[id]}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="codex-body" aria-labelledby={`tab-${tab}`}>{tab === 'gallery' ? <Gallery /> : <Words />}</div>
    </div>
  )
}

function Gallery() {
  const found = useGameStore((s) => s.progress.fragments)
  const [selected, setSelected] = useState(found.at(-1) ?? 1)
  const fragment = lore.fragments[selected - 1]
  const open = found.includes(selected)
  return (
    <div className="grid gap-6 md:grid-cols-[3fr_2fr]">
      <ol className="grid grid-cols-7 gap-2">
        {lore.fragments.map((entry, i) => {
          const id = i + 1
          const has = found.includes(id)
          return (
            <li key={id}>
              <button
                type="button" aria-pressed={selected === id} aria-label={has ? `${id}: ${entry.title}` : `${id}: ${lore.ui.locked}`}
                onClick={() => setSelected(id)} onFocus={() => setSelected(id)}
                className={`relative grid aspect-square w-full cursor-pointer place-items-center rounded-full border-2 ${has ? 'bg-gold text-night' : 'bg-dusk/60 text-mist'} ${selected === id ? 'border-moon' : 'border-transparent'}`}
              >
                {has ? <FragmentIcon name={entry.icon} size={24} /> : <span>{id}</span>}
              </button>
            </li>
          )
        })}
      </ol>
      <div className="min-h-44" aria-live="polite">
        {open && fragment ? (
          <motion.div key={selected} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
            <h3 className="font-story text-2xl text-gold">{fragment.title}</h3>
            <p className="text-mist">{fragment.date}</p>
            <p className="mt-3 text-lg leading-relaxed">{fragment.dedication}</p>
          </motion.div>
        ) : (
          <div className="flex items-start gap-3 text-mist">
            <Lock aria-hidden="true" size={22} className="mt-1 shrink-0" />
            <p className="text-lg">{fill(lore.ui.lockedFragment, { id: selected })}</p>
          </div>
        )}
      </div>
    </div>
  )
}

const WORDS = lore.constellation.map((word) => ({ word, shape: wordShape(word) }))

function Words() {
  const { fragments, mamoncillos, playSeconds, energy } = useGameStore((s) => s.progress)
  const reduced = useReducedMotion()
  const glow = wordGlow(fragments.length, WORDS.length, FRAGMENT_TOTAL)
  const stats = [
    [lore.ui.fragments, `${fragments.length} / ${FRAGMENT_TOTAL}`],
    [lore.ui.mamoncillos, mamoncillos],
    [lore.ui.time, fill(lore.ui.timeValue, playTime(playSeconds))],
    [lore.ui.energy, Math.round(energy)],
  ] as const
  return (
    <div className="flex flex-col gap-5">
      <svg viewBox="0 0 720 270" role="img" aria-label={lore.constellation.join(', ')} className="w-full rounded-lg bg-[#0b1024]">
        {WORDS.map(({ word, shape }, i) => {
          const light = glow[i] ?? 0
          const x = [60, 400, 205][i] ?? 60
          const y = [35, 60, 165][i] ?? 35
          const at = (p: { x: number; y: number }) => ({ x: x + p.x * 11, y: y + p.y * 11 + ((p.x * 7) % 5) })
          return (
            <motion.g key={word} initial={{ opacity: reduced ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : i * 0.2, duration: 0.5 }}>
              {shape.lines.map((line, n) => (
                <polyline
                  key={n} fill="none" stroke="#f4c66a" strokeWidth={1 + light} strokeOpacity={0.12 + light * 0.75}
                  points={line.map((p) => `${at(p).x},${at(p).y}`).join(' ')}
                />
              ))}
              {shape.stars.map((star, n) => {
                const p = at(star)
                const lit = n < Math.round(light * shape.stars.length)
                return (
                  <g key={n}>
                    {lit && <circle cx={p.x} cy={p.y} r="8" fill="#f4c66a" opacity="0.2" />}
                    <circle cx={p.x} cy={p.y} r={lit ? 3.4 : 1.8} fill={lit ? '#fff4d0' : '#7d88b3'} />
                  </g>
                )
              })}
            </motion.g>
          )
        })}
      </svg>
      <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
        {stats.map(([name, value]) => (
          <div key={name}>
            <dt className="text-sm text-mist">{name}</dt>
            <dd className="font-story text-2xl">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
