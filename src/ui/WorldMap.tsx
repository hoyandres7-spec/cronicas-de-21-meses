import { Check, Lock, Sparkles } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { BIOMES, biomeTally, visited } from '../biomes'
import { THEMES } from '../biomes/themes'
import { lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'
import type { BiomeId } from '../store/save'

const PLACES: Record<BiomeId, { x: number; y: number }> = {
  campus: { x: 86, y: 204 },
  fruteria: { x: 226, y: 112 },
  clima: { x: 375, y: 208 },
  cine: { x: 524, y: 110 },
  santuario: { x: 662, y: 196 },
}

const ROUTES: readonly { from: BiomeId; to: BiomeId; cx: number; cy: number }[] = [
  { from: 'campus', to: 'fruteria', cx: 152, cy: 132 },
  { from: 'fruteria', to: 'clima', cx: 304, cy: 124 },
  { from: 'clima', to: 'cine', cx: 448, cy: 202 },
  { from: 'cine', to: 'santuario', cx: 596, cy: 122 },
]

function Landmark({ id, x, y }: { id: BiomeId; x: number; y: number }) {
  const { palette } = THEMES[id]
  switch (id) {
    case 'campus':
      return (
        <g transform={`translate(${x}, ${y})`}>
          {/* Aula nocturna y torre pequeña con farol. */}
          <rect x="-18" y="-26" width="32" height="22" rx="2" fill="#2d385c" stroke="#18203c" strokeWidth="1.5" />
          <polygon points="-21,-26 -2,-38 17,-26" fill="#46354e" />
          <rect x="-12" y="-19" width="6" height="8" rx="1" fill="#ffd98a" opacity="0.9" />
          <rect x="2" y="-19" width="6" height="8" rx="1" fill="#ffd98a" opacity="0.7" />
          <rect x="24" y="-22" width="2.5" height="18" fill="#1e2438" />
          <circle cx="25.2" cy="-24" r="4" fill="#ffe296" />
          <circle cx="25.2" cy="-24" r="9" fill="#f4c66a" opacity="0.22" />
          <circle cx="-30" cy="-12" r="11" fill={palette.leaf[1]} />
          <circle cx="-25" cy="-18" r="7" fill={palette.leaf[2]} />
        </g>
      )
    case 'fruteria':
      return (
        <g transform={`translate(${x}, ${y})`}>
          {/* Toldo a rayas y canastas de mamoncillos. */}
          <rect x="-22" y="-24" width="44" height="20" rx="2" fill="#9d6c45" />
          <path d="M-26 -24 L-20 -34 L20 -34 L26 -24 Z" fill="#e8574f" />
          {[-14, -2, 10].map((sx) => (
            <rect key={sx} x={sx} y="-34" width="6" height="10" fill="#fff4d0" />
          ))}
          <circle cx="-12" cy="-8" r="4.5" fill="#a9c86a" />
          <circle cx="-4" cy="-10" r="4.5" fill="#f4a63c" />
          <circle cx="4" cy="-8" r="4.5" fill="#a9c86a" />
          <circle cx="12" cy="-10" r="4" fill="#e8574f" />
          <circle cx="28" cy="-14" r="10" fill={palette.leaf[1]} />
          <circle cx="32" cy="-20" r="6" fill={palette.leaf[2]} />
        </g>
      )
    case 'clima':
      return (
        <g transform={`translate(${x}, ${y})`}>
          {/* Mitad glacial fría y mitad solar cálida. */}
          <polygon points="-32,-2 -14,-36 4,-2" fill="#8fd3f7" />
          <polygon points="-21,-24 -14,-36 -7,-24" fill="#f0fbff" />
          <circle cx="22" cy="-26" r="11" fill="#ffad54" />
          <circle cx="22" cy="-26" r="17" fill="#ff9e42" opacity="0.22" />
          <path d="M8 -2 Q18 -20 30 -2 Z" fill="#d98b4e" />
          <line x1="2" y1="-34" x2="2" y2="-2" stroke="#ffffff" strokeWidth="1" strokeDasharray="2 3" opacity="0.45" />
        </g>
      )
    case 'cine':
      return (
        <g transform={`translate(${x}, ${y})`}>
          {/* Marquesina clásica con focos y haces de proyector. */}
          <polygon points="-28,-22 -48,-46 -18,-46" fill="#ffe6a8" opacity="0.14" />
          <polygon points="28,-22 48,-46 18,-46" fill="#ffe6a8" opacity="0.14" />
          <rect x="-26" y="-28" width="52" height="24" rx="2" fill="#46253b" stroke="#281422" strokeWidth="1.5" />
          <rect x="-30" y="-33" width="60" height="8" rx="2" fill="#d9a35f" />
          {[-22, -11, 0, 11, 22].map((bx) => (
            <circle key={bx} cx={bx} cy="-29" r="1.6" fill="#fff7d4" />
          ))}
          <rect x="-10" y="-16" width="20" height="12" rx="1" fill="#1b1428" />
          <rect x="-2" y="-16" width="4" height="12" fill="#f4c66a" opacity="0.45" />
        </g>
      )
    case 'santuario':
      return (
        <g transform={`translate(${x}, ${y})`}>
          {/* Árbol corazón del Santuario y halo luminoso. */}
          <circle cx="0" cy="-28" r="30" fill="#a9c86a" opacity="0.18" />
          <rect x="-5" y="-24" width="10" height="22" rx="2" fill="#4d3a34" />
          <circle cx="-15" cy="-28" r="13" fill="#6d9c6e" />
          <circle cx="15" cy="-28" r="13" fill="#6d9c6e" />
          <circle cx="0" cy="-36" r="16" fill="#a9c86a" />
          <circle cx="0" cy="-32" r="5" fill="#fff4c4" />
          <path d="M-28 -2 L-28 -18 A8 8 0 0 1 -16 -18 L-16 -2" fill="none" stroke="#c9bfdc" strokeWidth="2.5" />
        </g>
      )
  }
}

export function WorldMap() {
  const reduced = useReducedMotion() === true
  const progress = useGameStore((s) => s.progress)
  const [selected, setSelected] = useState<BiomeId>(progress.biome)
  const known = visited(selected, progress)
  const tally = biomeTally(selected, progress)
  const missingFrags = tally.fragments.total - tally.fragments.found
  const missingMam = tally.mamoncillos.total - tally.mamoncillos.found

  return (
    <div className="flex flex-col gap-3.5">
      <div className="relative mx-auto w-full max-w-[820px] overflow-hidden rounded-2xl border border-moon/15 bg-[#0a1024]" style={{ aspectRatio: '750 / 320' }}>
        <svg viewBox="0 0 750 320" aria-hidden="true" className="absolute inset-0 size-full">
          <defs>
            <radialGradient id="map-glow" cx="50%" cy="48%" r="58%">
              <stop offset="0%" stopColor="#1e2a54" stopOpacity="0.9" />
              <stop offset="70%" stopColor="#0d142c" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#070b1a" stopOpacity="1" />
            </radialGradient>
            <pattern id="map-grid" width="38" height="38" patternUnits="userSpaceOnUse">
              <path d="M38 0H0V38" fill="none" stroke="#b9c3e2" strokeOpacity="0.045" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="750" height="320" fill="url(#map-glow)" />
          <rect width="750" height="320" fill="url(#map-grid)" />

          {/* Estrellas y líneas topográficas sutiles de carta antigua. */}
          {[[60, 48], [168, 34], [344, 52], [442, 36], [620, 44], [704, 72], [116, 286], [516, 276]].map(([sx, sy], i) => (
            <circle key={i} cx={sx} cy={sy} r={i % 2 === 0 ? 1.6 : 1.1} fill="#f3f0ff" opacity="0.35" />
          ))}
          <path d="M24 268 Q180 238 355 274 T726 254" fill="none" stroke="#b9c3e2" strokeOpacity="0.06" strokeWidth="1.5" />
          <path d="M28 76 Q200 54 390 88 T720 62" fill="none" stroke="#b9c3e2" strokeOpacity="0.05" strokeWidth="1.5" />

          {/* Rosa de los vientos decorativa. */}
          <g transform="translate(52, 54)" opacity="0.45">
            <circle r="18" fill="none" stroke="#f4c66a" strokeOpacity="0.4" strokeWidth="1" />
            <polygon points="0,-16 3,-3 16,0 3,3 0,16 -3,3 -16,0 -3,-3" fill="#f4c66a" fillOpacity="0.45" />
            <text y="-22" textAnchor="middle" fill="#f4c66a" fontSize="8" fontFamily="serif">N</text>
          </g>

          {/* Rutas ilustradas que conectan las 5 zonas. */}
          {ROUTES.map((r) => {
            const from = PLACES[r.from]
            const to = PLACES[r.to]
            const open = visited(r.to, progress)
            const d = `M${from.x} ${from.y} Q${r.cx} ${r.cy} ${to.x} ${to.y}`
            return (
              <g key={`${r.from}-${r.to}`}>
                {open && (
                  <path d={d} fill="none" stroke="#f4c66a" strokeWidth="10" strokeOpacity="0.12" strokeLinecap="round" />
                )}
                <path
                  d={d}
                  fill="none"
                  stroke={open ? '#f4c66a' : '#4a5680'}
                  strokeWidth={open ? '3.5' : '2.5'}
                  strokeLinecap="round"
                  strokeDasharray={open ? '10 6' : '3 9'}
                  opacity={open ? 0.92 : 0.65}
                />
              </g>
            )
          })}

          {/* Islas y hitos arquitectónicos por bioma. */}
          {BIOMES.map((id) => {
            const { palette } = THEMES[id]
            const { x, y } = PLACES[id]
            const open = visited(id, progress)
            const isCurrent = id === progress.biome
            const isSelected = id === selected
            const zTally = biomeTally(id, progress)
            const zMissing = zTally.fragments.total - zTally.fragments.found
            return (
              <g key={id} opacity={open ? 1 : 0.42}>
                {isSelected && (
                  <ellipse
                    cx={x}
                    cy={y + 2}
                    rx="72"
                    ry="41"
                    fill="#f3f0ff"
                    fillOpacity="0.06"
                    stroke="#f3f0ff"
                    strokeWidth="2.4"
                  />
                )}
                {isCurrent && (
                  <motion.ellipse
                    cx={x}
                    cy={y + 2}
                    rx="66"
                    ry="37"
                    fill="none"
                    stroke="#f4c66a"
                    strokeWidth="2"
                    animate={reduced ? { opacity: 0.65 } : { opacity: [0.35, 0.85, 0.35] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  />
                )}
                <ellipse cx={x} cy={y + 16} rx="56" ry="28" fill={palette.edge} />
                <ellipse cx={x} cy={y + 8} rx="56" ry="28" fill={palette.grass} />
                <ellipse cx={x} cy={y + 10} rx="34" ry="12" fill={palette.path} opacity="0.72" />
                <Landmark id={id} x={x} y={y + 4} />

                {/* Etiqueta de progreso de fragmentos bajo cada isla (despejada del anillo). */}
                {open && (
                  <g transform={`translate(${x}, ${y + 56})`}>
                    <rect
                      x="-26"
                      y="-9"
                      width="52"
                      height="18"
                      rx="9"
                      fill={zMissing === 0 ? '#1b3525' : '#1b203f'}
                      stroke={zMissing === 0 ? '#a9c86a' : '#f4c66a'}
                      strokeWidth="1.2"
                    />
                    <text
                      y="4"
                      textAnchor="middle"
                      fill={zMissing === 0 ? '#a9c86a' : '#ffe399'}
                      fontSize="10.5"
                      fontWeight="600"
                      fontFamily="monospace"
                    >
                      {zMissing === 0 ? `✓ ${zTally.fragments.total}/${zTally.fragments.total}` : `${zTally.fragments.found}/${zTally.fragments.total}`}
                    </text>
                  </g>
                )}
              </g>
            )
          })}
        </svg>

        {/* Botones interactivos accesibles exactamente alineados al viewBox 750×320. */}
        {BIOMES.map((id) => {
          const open = visited(id, progress)
          const zTally = biomeTally(id, progress)
          const zMissing = zTally.fragments.total - zTally.fragments.found
          const ariaLabel = open
            ? `${lore.biomes[id].name}. ${lore.ui.missingFragments}: ${zMissing}`
            : lore.ui.unknownZone
          return (
            <button
              key={id}
              type="button"
              aria-pressed={id === selected}
              aria-label={ariaLabel}
              onClick={() => setSelected(id)}
              onFocus={() => setSelected(id)}
              style={{ left: `${(PLACES[id].x / 750) * 100}%`, top: `${(PLACES[id].y / 320) * 100}%` }}
              className="absolute grid h-[27%] w-[18%] -translate-1/2 cursor-pointer place-items-center rounded-full focus-visible:outline-3 focus-visible:outline-moon"
            >
              {!open ? (
                <span className="grid size-8 place-items-center rounded-full border border-moon/20 bg-night/85 text-mist">
                  <Lock aria-hidden="true" size={14} />
                </span>
              ) : id === progress.biome ? (
                <span className="absolute -top-2 right-2 grid size-6 place-items-center rounded-full border border-moon/80 bg-gold text-night shadow-md">
                  <Sparkles aria-hidden="true" size={12} />
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      {/* Tarjeta de detalle de la zona seleccionada con fragmentos faltantes claros. */}
      <div
        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-moon/12 bg-linear-to-r from-[#161e3e]/90 to-[#111733]/80 p-4"
        aria-live="polite"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold tracking-[0.18em] text-gold uppercase">
              {known ? lore.biomes[selected].act : '—'}
            </span>
            {known && missingFrags === 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-leaf/50 bg-leaf/15 px-2.5 py-0.5 font-medium text-leaf">
                <Check aria-hidden="true" size={12} />
                {lore.ui.zoneComplete}
              </span>
            )}
          </div>
          <h3 className="mt-1 font-story text-2xl text-moon sm:text-3xl">
            {known ? lore.biomes[selected].name : lore.ui.unknownZone}
          </h3>
          <p className="mt-1 text-base text-mist">
            {known ? lore.biomes[selected].subtitle : lore.ui.unknownHint}
          </p>

          {known && (
            <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
              <div className="flex items-center gap-2">
                <span aria-hidden="true" className="flex items-center gap-1">
                  {Array.from({ length: tally.fragments.total }, (_, i) => (
                    <span
                      key={i}
                      className={`size-2.5 rounded-full border ${
                        i < tally.fragments.found
                          ? 'border-[#fff2be] bg-gold shadow-[0_0_8px_rgba(244,198,106,0.55)]'
                          : 'border-mist/35 bg-transparent'
                      }`}
                    />
                  ))}
                </span>
                <span className="text-moon/90 tabular-nums">
                  {lore.ui.missingFragments}: <strong className={missingFrags === 0 ? 'text-leaf' : 'text-gold'}>{missingFrags}</strong>
                </span>
              </div>
              <span className="text-mist/85 tabular-nums">
                {lore.ui.missingMamoncillos}: <strong className="text-moon">{missingMam}</strong>
              </span>
            </div>
          )}
        </div>

        {known && selected !== progress.biome && (
          <button
            type="button"
            className="game-button shrink-0 rounded-xl"
            onClick={() => useGameStore.getState().travel(selected)}
          >
            {lore.ui.travel}
          </button>
        )}
      </div>
    </div>
  )
}
