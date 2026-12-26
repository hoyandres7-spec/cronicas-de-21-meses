import { Lock, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { BIOMES, biomeTally, visited } from '../biomes'
import { THEMES } from '../biomes/themes'
import { lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'
import type { BiomeId } from '../store/save'

const PLACES: Record<BiomeId, { x: number; y: number }> = {
  campus: { x: 90, y: 210 }, fruteria: { x: 235, y: 100 }, clima: { x: 385, y: 200 }, cine: { x: 530, y: 90 }, santuario: { x: 660, y: 190 },
}

export function WorldMap() {
  const progress = useGameStore((s) => s.progress)
  const [selected, setSelected] = useState<BiomeId>(progress.biome)
  const known = visited(selected, progress)
  const tally = biomeTally(selected, progress)
  const left = (t: { found: number; total: number }) => t.total - t.found
  return (
    <div className="flex flex-col gap-5">
      <div className="relative w-full overflow-hidden rounded-lg bg-[#0b1024]" style={{ aspectRatio: '750 / 300' }}>
        <svg viewBox="0 0 750 300" aria-hidden="true" className="absolute inset-0 size-full">
          {BIOMES.slice(1).map((id, i) => {
            const from = PLACES[BIOMES[i] ?? 'campus']
            const to = PLACES[id]
            const open = visited(id, progress)
            return (
              <path
                key={id} fill="none" stroke={open ? '#f4c66a' : '#4a5680'} strokeWidth="4" strokeLinecap="round" strokeDasharray={open ? undefined : '2 12'}
                d={`M${from.x} ${from.y}Q${(from.x + to.x) / 2} ${from.y} ${to.x} ${to.y}`}
              />
            )
          })}
          {BIOMES.map((id) => {
            const { palette } = THEMES[id]
            const { x, y } = PLACES[id]
            return (
              <g key={id} opacity={visited(id, progress) ? 1 : 0.35}>
                <ellipse cx={x} cy={y + 12} rx="56" ry="30" fill={palette.edge} />
                <ellipse cx={x} cy={y + 4} rx="56" ry="30" fill={palette.grass} />
                <ellipse cx={x + 12} cy={y + 8} rx="26" ry="10" fill={palette.path} />
                <circle cx={x - 26} cy={y - 8} r="14" fill={palette.leaf[1]} />
                <circle cx={x - 20} cy={y - 14} r="9" fill={palette.leaf[2]} />
              </g>
            )
          })}
        </svg>
        {BIOMES.map((id) => {
          const open = visited(id, progress)
          return (
            <button
              key={id} type="button" aria-pressed={id === selected} aria-label={open ? lore.biomes[id].name : lore.ui.unknownZone}
              onClick={() => setSelected(id)} onFocus={() => setSelected(id)}
              style={{ left: `${(PLACES[id].x / 750) * 100}%`, top: `${(PLACES[id].y / 300) * 100}%` }}
              className={`absolute grid h-[28%] w-[17%] -translate-1/2 cursor-pointer place-items-center rounded-full border-3 ${id === selected ? 'border-moon' : 'border-transparent'}`}
            >
              {!open ? <Lock aria-hidden="true" /> : id === progress.biome && <Sparkles aria-hidden="true" className="text-gold drop-shadow-[0_1px_3px_#080c20]" />}
            </button>
          )
        })}
      </div>
      <div className="flex min-h-28 flex-wrap items-start justify-between gap-4" aria-live="polite">
        <div>
          <h3 className="font-story text-2xl">{known ? lore.biomes[selected].name : lore.ui.unknownZone}</h3>
          <p className="mt-1 text-mist">{known ? lore.biomes[selected].subtitle : lore.ui.unknownHint}</p>
          {known && (
            <p className="mt-2">
              {lore.ui.missingFragments}: {left(tally.fragments)}<span className="mx-3" />{lore.ui.missingMamoncillos}: {left(tally.mamoncillos)}
            </p>
          )}
        </div>
        {known && selected !== progress.biome && (
          <button type="button" className="game-button" onClick={() => useGameStore.getState().travel(selected)}>{lore.ui.travel}</button>
        )}
      </div>
    </div>
  )
}
