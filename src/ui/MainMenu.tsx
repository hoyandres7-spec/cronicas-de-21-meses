import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { fill, lore } from '../data/lore'
import { hash } from '../engine/random'
import { useGameStore } from '../store/gameStore'
import { FRAGMENT_TOTAL, readSave } from '../store/save'

function loadSave() {
  try {
    return readSave(window.localStorage)
  } catch {
    // Algunos navegadores lanzan un error con solo acceder a localStorage.
    return null
  }
}

const STAR_COUNT = 135
const MOTE_COUNT = 26

const STARS = Array.from({ length: STAR_COUNT }, (_, i) => ({
  x: hash(i, 11),
  y: hash(i, 23) * 0.72,
  r: 0.55 + hash(i, 37) * 1.45,
  phase: hash(i, 41) * Math.PI * 2,
  speed: 0.55 + hash(i, 53) * 1.4,
  hue: i % 5 === 0 ? '#ffe7b3' : i % 7 === 0 ? '#cfe8ff' : '#f3f0ff',
}))

const MOTES = Array.from({ length: MOTE_COUNT }, (_, i) => ({
  x: 0.08 + hash(i, 71) * 0.88,
  y: hash(i, 83),
  speed: 0.012 + hash(i, 97) * 0.022,
  drift: 8 + hash(i, 103) * 18,
  phase: hash(i, 109) * Math.PI * 2,
  r: 0.9 + hash(i, 127) * 1.6,
  gold: i % 3 !== 0,
}))

function drawSanctuaryBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  litCount: number,
  reduced: boolean,
): void {
  // Cielo nocturno con ligero resplandor ámbar en el horizonte del Santuario.
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#050814')
  sky.addColorStop(0.45, '#0c1430')
  sky.addColorStop(0.76, '#1a2448')
  sky.addColorStop(1, '#10152b')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)

  const portrait = h > w * 1.05
  const cx = w * (portrait ? 0.58 : 0.71)
  const crestY = h * (portrait ? 0.57 : 0.73)
  const horizonGlow = ctx.createRadialGradient(cx, crestY - h * 0.05, 10, cx, crestY, Math.max(w, h) * 0.52)
  horizonGlow.addColorStop(0, 'rgba(244, 198, 106, 0.2)')
  horizonGlow.addColorStop(0.35, 'rgba(130, 152, 214, 0.1)')
  horizonGlow.addColorStop(1, 'rgba(16, 21, 43, 0)')
  ctx.fillStyle = horizonGlow
  ctx.fillRect(0, 0, w, h)

  // Luna suave en el cuadrante superior derecho.
  const moonX = w * (portrait ? 0.76 : 0.8)
  const moonY = h * (portrait ? 0.17 : 0.2)
  const moonR = Math.max(16, Math.min(w, h) * 0.042)
  const moonHalo = ctx.createRadialGradient(moonX, moonY, moonR * 0.5, moonX, moonY, moonR * 5.2)
  moonHalo.addColorStop(0, 'rgba(243, 240, 255, 0.28)')
  moonHalo.addColorStop(0.4, 'rgba(185, 195, 226, 0.09)')
  moonHalo.addColorStop(1, 'rgba(185, 195, 226, 0)')
  ctx.fillStyle = moonHalo
  ctx.beginPath()
  ctx.arc(moonX, moonY, moonR * 5.2, 0, Math.PI * 2)
  ctx.fill()

  ctx.save()
  ctx.translate(moonX, moonY)
  ctx.rotate(-0.42)
  ctx.fillStyle = '#f5f2ff'
  ctx.beginPath()
  ctx.arc(0, 0, moonR, -Math.PI * 0.5, Math.PI * 0.5, false)
  ctx.quadraticCurveTo(moonR * 0.68, 0, 0, -moonR)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  // Campo de estrellas parpadeantes.
  for (const s of STARS) {
    const twinkle = reduced ? 0.72 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase))
    ctx.globalAlpha = twinkle * 0.9
    ctx.fillStyle = s.hue
    ctx.beginPath()
    ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1

  // Estrella fugaz ocasional.
  if (!reduced) {
    const cycle = t % 9.5
    if (cycle < 1.3) {
      const p = cycle / 1.3
      const sx = w * (0.68 - p * 0.42)
      const sy = h * (0.08 + p * 0.22)
      const tail = ctx.createLinearGradient(sx, sy, sx + 95, sy - 46)
      tail.addColorStop(0, `rgba(255, 244, 214, ${Math.sin(p * Math.PI) * 0.85})`)
      tail.addColorStop(1, 'rgba(255, 244, 214, 0)')
      ctx.strokeStyle = tail
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(sx + 95, sy - 46)
      ctx.stroke()
    }
  }

  // Cordilleras lejanas para dar profundidad atmosférica.
  ctx.fillStyle = '#111936'
  ctx.beginPath()
  ctx.moveTo(0, h)
  for (let i = 0; i <= 12; i++) {
    const x = (i / 12) * w
    const ridge = h * 0.68 - Math.sin(i * 0.72 + 0.8) * h * 0.065 - Math.cos(i * 1.45) * h * 0.025
    ctx.lineTo(x, ridge)
  }
  ctx.lineTo(w, h)
  ctx.closePath()
  ctx.fill()

  // Bruma baja que flota entre los cerros y el santuario.
  const mistShift = reduced ? 0 : Math.sin(t * 0.16) * 28
  const mist = ctx.createLinearGradient(0, crestY - h * 0.14, 0, h)
  mist.addColorStop(0, 'rgba(185, 195, 226, 0)')
  mist.addColorStop(0.52, 'rgba(155, 175, 224, 0.08)')
  mist.addColorStop(1, 'rgba(16, 21, 43, 0.4)')
  ctx.fillStyle = mist
  ctx.fillRect(mistShift - 40, crestY - h * 0.14, w + 80, h)

  // Colina principal del Santuario.
  const hillRx = Math.max(w * 0.62, 420)
  ctx.fillStyle = '#090e20'
  ctx.beginPath()
  ctx.ellipse(cx, crestY + h * 0.34, hillRx, h * 0.36, 0, Math.PI, Math.PI * 2)
  ctx.lineTo(w, h)
  ctx.lineTo(0, h)
  ctx.closePath()
  ctx.fill()

  // Piedras del pórtico del Santuario en silueta.
  const treeScale = Math.max(0.68, Math.min(1.25, Math.min(w, h) / 680))
  const gateX = cx - 96 * treeScale
  ctx.fillStyle = '#070b1a'
  ctx.fillRect(gateX - 18 * treeScale, crestY - 34 * treeScale, 7 * treeScale, 42 * treeScale)
  ctx.fillRect(gateX + 12 * treeScale, crestY - 34 * treeScale, 7 * treeScale, 42 * treeScale)
  ctx.beginPath()
  ctx.arc(gateX + 0.5 * treeScale, crestY - 34 * treeScale, 18.5 * treeScale, Math.PI, 0)
  ctx.lineWidth = 6 * treeScale
  ctx.strokeStyle = '#070b1a'
  ctx.stroke()

  // Silueta del árbol corazón del Santuario con ramas que se mecen suavemente.
  const sway = reduced ? 0 : Math.sin(t * 0.65) * 4 * treeScale
  const trunkTop = crestY - 122 * treeScale
  const canopyGlow = ctx.createRadialGradient(
    cx + sway * 0.5,
    trunkTop + 8 * treeScale,
    12 * treeScale,
    cx,
    trunkTop + 12 * treeScale,
    138 * treeScale,
  )
  const glowBoost = litCount >= FRAGMENT_TOTAL ? 0.3 : 0.12 + (litCount / FRAGMENT_TOTAL) * 0.14
  canopyGlow.addColorStop(0, `rgba(244, 198, 106, ${glowBoost})`)
  canopyGlow.addColorStop(0.55, `rgba(169, 200, 106, ${glowBoost * 0.45})`)
  canopyGlow.addColorStop(1, 'rgba(16, 21, 43, 0)')
  ctx.fillStyle = canopyGlow
  ctx.beginPath()
  ctx.arc(cx, trunkTop + 12 * treeScale, 138 * treeScale, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#060a18'
  ctx.beginPath()
  ctx.moveTo(cx - 22 * treeScale, crestY + 18 * treeScale)
  ctx.quadraticCurveTo(cx - 9 * treeScale, crestY - 46 * treeScale, cx - 12 * treeScale + sway * 0.3, trunkTop)
  ctx.lineTo(cx + 12 * treeScale + sway * 0.3, trunkTop)
  ctx.quadraticCurveTo(cx + 10 * treeScale, crestY - 46 * treeScale, cx + 26 * treeScale, crestY + 18 * treeScale)
  ctx.closePath()
  ctx.fill()

  // Copa orgánica redondeada.
  const canopyClusters = [
    [-58, -12, 42], [-22, -46, 52], [28, -42, 50], [64, -8, 40], [0, -18, 60], [-36, 10, 34], [38, 10, 34],
  ] as const
  for (const [ox, oy, rad] of canopyClusters) {
    ctx.beginPath()
    ctx.arc(cx + ox * treeScale + sway * 0.7, trunkTop + oy * treeScale, rad * treeScale, 0, Math.PI * 2)
    ctx.fill()
  }

  // Ramas colgantes sutiles.
  ctx.strokeStyle = '#060a18'
  ctx.lineWidth = 2.2 * treeScale
  for (let i = -3; i <= 3; i++) {
    const bx = cx + i * 24 * treeScale + sway * 0.75
    const by = trunkTop + (Math.abs(i) % 2 === 0 ? 18 : 8) * treeScale
    const len = (30 + (Math.abs(i) % 3) * 14) * treeScale
    const tipSway = reduced ? 0 : Math.sin(t * 0.9 + i * 1.1) * 5 * treeScale
    ctx.beginPath()
    ctx.moveTo(bx, by)
    ctx.quadraticCurveTo(bx + tipSway * 0.4, by + len * 0.55, bx + tipSway, by + len)
    ctx.stroke()
  }

  // 21 pequeñas luces de pedestal sobre la loma (encendidas según fragmentos guardados).
  const activeLights = litCount > 0 ? litCount : 3
  for (let i = 0; i < FRAGMENT_TOTAL; i++) {
    const angle = Math.PI + 0.34 + (i / (FRAGMENT_TOTAL - 1)) * (Math.PI - 0.68)
    const lx = cx + Math.cos(angle) * Math.min(w * 0.28, 220 * treeScale)
    const ly = crestY + 14 * treeScale + Math.sin(angle) * 26 * treeScale
    const lit = i < activeLights
    const pulse = reduced ? 0.85 : 0.65 + 0.35 * Math.sin(t * 1.6 + i * 0.7)

    if (lit) {
      const r = (litCount > 0 ? 11 : 7) * treeScale
      const halo = ctx.createRadialGradient(lx, ly, 0, lx, ly, r)
      halo.addColorStop(0, `rgba(255, 228, 150, ${pulse * (litCount > 0 ? 0.9 : 0.48)})`)
      halo.addColorStop(1, 'rgba(244, 198, 106, 0)')
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(lx, ly, r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = lit ? '#fff2be' : 'rgba(143, 160, 200, 0.32)'
    ctx.beginPath()
    ctx.arc(lx, ly, (lit ? 2.1 : 1.35) * treeScale, 0, Math.PI * 2)
    ctx.fill()
  }

  // Partículas/luciérnagas doradas flotando por la noche.
  for (const m of MOTES) {
    const progress = reduced ? m.y : ((m.y - t * m.speed) % 1 + 1) % 1
    const mx = m.x * w + (reduced ? 0 : Math.sin(t * 0.65 + m.phase) * m.drift)
    const my = progress * h
    const alpha = Math.sin(progress * Math.PI) * (reduced ? 0.45 : 0.35 + 0.4 * Math.sin(t * 1.9 + m.phase))
    if (alpha <= 0.02) continue
    ctx.globalAlpha = alpha
    ctx.fillStyle = m.gold ? '#f4c66a' : '#dce6ff'
    ctx.beginPath()
    ctx.arc(mx, my, m.r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

function MenuBackdrop({ litCount, reduced }: { litCount: number; reduced: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    let frame = 0
    const start = performance.now()
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      const w = window.innerWidth
      const h = window.innerHeight
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      drawSanctuaryBackdrop(ctx, w, h, (performance.now() - start) / 1000, litCount, reduced)
    }

    const loop = (now: number) => {
      drawSanctuaryBackdrop(ctx, window.innerWidth, window.innerHeight, (now - start) / 1000, litCount, false)
      frame = requestAnimationFrame(loop)
    }

    resize()
    window.addEventListener('resize', resize)
    if (!reduced) frame = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [litCount, reduced])

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />
}

export function MainMenu() {
  const { begin } = useGameStore.getState()
  const reduced = useReducedMotion() === true
  const [saved] = useState(loadSave)
  const [confirming, setConfirming] = useState(false)
  const savedSummary = saved
    ? fill(lore.ui.continueSummary, {
        biome: lore.biomes[saved.biome].name,
        count: saved.fragments.length,
        total: FRAGMENT_TOTAL,
      })
    : null

  return (
    <motion.main
      initial={{ opacity: reduced ? 1 : 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0 : 0.65 }}
      className="absolute inset-0 flex flex-col justify-end overflow-hidden bg-[#060917] p-8 sm:p-14 lg:p-20"
    >
      <MenuBackdrop litCount={saved?.fragments.length ?? 0} reduced={reduced} />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-linear-to-r from-[#060917]/82 via-[#060917]/38 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-linear-to-t from-[#060917]/88 via-[#060917]/30 to-transparent"
      />

      <motion.div
        initial={reduced ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 max-w-2xl"
      >
        <p className="text-xs font-medium tracking-[0.28em] text-gold/90 uppercase">
          {lore.ui.menuKicker}
        </p>

        <h1 className="mt-3 font-story text-5xl leading-[0.98] tracking-tight text-balance text-moon text-shadow-hud sm:text-7xl">
          {lore.ui.title}
        </h1>

        <div aria-hidden="true" className="mt-5 flex items-center gap-3 text-gold/75">
          <span className="h-px w-14 bg-linear-to-r from-gold/80 to-gold/15" />
          <span className="text-xs leading-none">✦</span>
          <span className="h-px w-6 bg-gold/25" />
        </div>

        <p className="mt-4 max-w-md font-story text-lg leading-relaxed text-mist/95 sm:text-xl">
          {confirming ? lore.ui.overwrite : lore.ui.tagline}
        </p>

        <div className="mt-8 flex flex-wrap items-stretch gap-3">
          {saved && !confirming && (
            <button
              type="button"
              autoFocus
              onClick={() => begin(saved)}
              className="group min-h-13 cursor-pointer rounded-xl border border-gold/90 bg-gold px-6 py-2.5 text-left text-night shadow-[0_0_28px_rgba(244,198,106,0.28)] transition-all hover:bg-moon hover:shadow-[0_0_32px_rgba(243,240,255,0.34)] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-moon"
            >
              <span className="block text-lg font-semibold leading-tight">{lore.ui.resume}</span>
              {savedSummary && (
                <span className="mt-0.5 block text-xs font-medium text-night/75">{savedSummary}</span>
              )}
            </button>
          )}

          {confirming && (
            <button type="button" autoFocus onClick={() => setConfirming(false)} className="game-button rounded-xl">
              {lore.ui.keep}
            </button>
          )}

          <button
            type="button"
            autoFocus={!saved}
            onClick={() => (saved && !confirming ? setConfirming(true) : begin())}
            className={
              saved
                ? 'min-h-13 cursor-pointer rounded-xl border border-moon/20 bg-night/55 px-6 py-2.5 text-lg text-moon/95 backdrop-blur-md transition-colors hover:border-gold/45 hover:bg-dusk/75 hover:text-moon focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-moon'
                : 'min-h-13 cursor-pointer rounded-xl border border-gold/90 bg-gold px-7 py-2.5 text-lg font-semibold text-night shadow-[0_0_28px_rgba(244,198,106,0.28)] transition-all hover:bg-moon focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-moon'
            }
          >
            {confirming ? lore.ui.confirmNew : lore.ui.newGame}
          </button>
        </div>
      </motion.div>
    </motion.main>
  )
}
