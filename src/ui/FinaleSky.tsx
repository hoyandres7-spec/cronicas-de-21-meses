import { useEffect, useRef } from 'react'
import { lore } from '../data/lore'
import { ellipse } from '../engine/canvas'
import { FixedStep } from '../engine/FixedStep'
import { Particles } from '../engine/Particles'
import { hash } from '../engine/random'
import { drawVanesa } from '../engine/vanesaSprite'
import { useGameStore } from '../store/gameStore'
import { wordShape, type WordShape } from './constellation'
import { finaleAt, RISE_SECONDS, STARS } from './finale'

const H = 240
const CLIMB = 420
const AURORA_LAYERS = [
  { baseY: 42, amp: 14, freq: 0.0085, speed: 0.24, height: 42, color: '90,224,206', alpha: 0.14 },
  { baseY: 64, amp: 18, freq: 0.007, speed: -0.19, height: 50, color: '154,120,242', alpha: 0.12 },
  { baseY: 50, amp: 12, freq: 0.011, speed: 0.15, height: 34, color: '244,186,204', alpha: 0.085 },
] as const

const WORD_SHAPES: readonly { word: string; shape: WordShape }[] = lore.constellation.map((word) => ({
  word,
  shape: wordShape(word),
}))

interface Props {
  /** Salta directo a la constelación terminada. */
  settled: boolean
  onDone: () => void
}

function drawAurora(
  ctx: CanvasRenderingContext2D,
  w: number,
  time: number,
  visibility: number,
  reduced: boolean,
): void {
  if (visibility <= 0.01) return
  const t = reduced ? 0.6 : time
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  const puffs = 7
  for (const [layerIdx, layer] of AURORA_LAYERS.entries()) {
    const baseAlpha = layer.alpha * visibility * 0.9
    for (let p = 0; p < puffs; p++) {
      const frac = p / (puffs - 1)
      const drift = Math.sin(t * layer.speed * 0.8 + p * 1.4 + layerIdx * 2.1) * 18
      const px = w * (frac * 1.12 - 0.06) + drift
      const py = layer.baseY + Math.sin(frac * Math.PI * 2 + t * layer.speed + layerIdx * 1.7) * layer.amp
      const rx = w * (0.24 + 0.06 * Math.cos(p * 1.9 + layerIdx))
      const ry = layer.height * (0.95 + 0.2 * Math.sin(t * 0.35 + p + layerIdx))
      const a = baseAlpha * (0.65 + 0.35 * Math.sin(t * 0.5 + p * 2.2 + layerIdx))
      ctx.save()
      ctx.translate(px, py)
      ctx.scale(rx / ry, 1)
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, ry)
      grad.addColorStop(0, `rgba(${layer.color},${a})`)
      grad.addColorStop(0.45, `rgba(${layer.color},${a * 0.48})`)
      grad.addColorStop(1, `rgba(${layer.color},0)`)
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(0, 0, ry, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }
  ctx.restore()
}

function drawWordConstellations(
  ctx: CanvasRenderingContext2D,
  w: number,
  time: number,
  reveal: number,
): void {
  if (reveal <= 0.01) return
  // Ubica suavemente las palabras de `constellation.ts` alrededor del corazón.
  const placements = [
    { cx: Math.max(48, w * 0.14), y: 40, scale: 2.6 },
    { cx: Math.min(w - 48, w * 0.86), y: 44, scale: 2.6 },
    { cx: w / 2, y: 210, scale: 2.45 },
  ] as const
  ctx.save()
  ctx.globalAlpha = reveal * 0.34
  ctx.lineWidth = 0.75
  for (const [i, entry] of WORD_SHAPES.entries()) {
    const place = placements[i]
    if (!place) continue
    const ox = place.cx - (entry.shape.width * place.scale) / 2
    const oy = place.y
    ctx.strokeStyle = '#cfe0ff'
    ctx.beginPath()
    for (const stroke of entry.shape.lines) {
      stroke.forEach((pt, idx) => {
        const px = ox + pt.x * place.scale
        const py = oy + pt.y * place.scale
        if (idx === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      })
    }
    ctx.stroke()
    for (const [si, star] of entry.shape.stars.entries()) {
      const px = ox + star.x * place.scale
      const py = oy + star.y * place.scale
      const twinkle = 0.6 + 0.4 * Math.sin(time * 2.1 + i * 3 + si * 0.7)
      ctx.globalAlpha = reveal * 0.45 * twinkle
      ellipse(ctx, '#fff6d8', px, py, 1.15)
    }
    ctx.globalAlpha = reveal * 0.34
  }
  ctx.restore()
}

function drawStarFlare(ctx: CanvasRenderingContext2D, x: number, y: number, arm: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(x - arm, y - 0.45, arm * 2, 0.9)
  ctx.fillRect(x - 0.45, y - arm, 0.9, arm * 2)
}

/** Jardín, ascenso, auroras, paralaje estelar y constelación de 21 estrellas. */
export function FinaleSky({ settled, onDone }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const jump = useRef(settled)
  useEffect(() => { jump.current = settled }, [settled])

  useEffect(() => {
    const element = canvas.current
    const ctx = element?.getContext('2d', { alpha: false })
    if (!element || !ctx) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const particles = new Particles(260)
    particles.density = reduced ? 0.2 : 1
    const clock = new FixedStep()
    let time = 0
    let told = false
    let last = performance.now()
    let frame = 0

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      const delta = (now - last) / 1000
      last = now
      const ratio = window.devicePixelRatio || 1
      const pw = Math.round(element.clientWidth * ratio)
      const ph = Math.round(element.clientHeight * ratio)
      if (element.width !== pw || element.height !== ph) {
        element.width = pw
        element.height = ph
      }
      if (pw <= 0 || ph <= 0) return
      const scale = ph / H
      const w = pw / scale
      if (!useGameStore.getState().paused) {
        clock.advance(delta, (dt) => {
          time += dt
          particles.ambient('glint', 12, dt, { x: 0, y: 0 }, { w, h: H })
          particles.ambient('goldSpark', 5, dt, { x: 0, y: 0 }, { w, h: H })
          particles.update(dt)
        })
      }
      if (jump.current) time = Math.max(time, RISE_SECONDS)
      if (time >= RISE_SECONDS && !told) {
        told = true
        onDone()
      }
      const { camera, lights, line } = finaleAt(time)
      const lift = camera * CLIMB
      const cx = w / 2
      ctx.setTransform(scale, 0, 0, scale, 0, 0)

      // Cielo profundo con transición suave desde el horizonte del Santuario.
      const sky = ctx.createLinearGradient(0, 0, 0, H)
      sky.addColorStop(0, '#04071a')
      sky.addColorStop(0.5, camera > 0.55 ? '#0b1234' : '#131d47')
      sky.addColorStop(1, camera > 0.65 ? '#151c46' : '#2a3366')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, w, H)

      // Franja sutil de Vía Láctea con paralaje lejano.
      ctx.save()
      ctx.translate(cx, H * 0.45 + lift * 0.1)
      ctx.rotate(-0.28)
      const milky = ctx.createLinearGradient(0, -56, 0, 56)
      milky.addColorStop(0, 'rgba(130,155,235,0)')
      milky.addColorStop(0.45, 'rgba(150,174,244,0.065)')
      milky.addColorStop(0.55, 'rgba(244,210,148,0.05)')
      milky.addColorStop(1, 'rgba(130,155,235,0)')
      ctx.fillStyle = milky
      ctx.fillRect(-w, -56, w * 2, 112)
      ctx.restore()

      // Auroras boreales suaves sobre el cielo estrellado.
      drawAurora(ctx, w, time, 0.25 + camera * 0.75, reduced)

      // Tres capas de estrellas con paralaje (lejana, media y cercana).
      for (let i = 0; i < 240; i++) {
        const layer = i < 120 ? 0 : i < 205 ? 1 : 2
        const speed = layer === 0 ? 0.14 : layer === 1 ? 0.28 : 0.45
        const rawY = hash(i, 2) * (H + CLIMB * 0.45) - CLIMB * 0.45 + lift * (speed + hash(i, 4) * 0.08)
        const y = ((rawY % (H + 24)) + (H + 24)) % (H + 24) - 12
        const x = hash(i, 1) * w
        const twinkle = reduced ? 0.72 : 0.32 + Math.abs(Math.sin(time * (0.45 + hash(i, 5) * 1.1) + i)) * 0.65
        const size = layer === 0 ? 0.9 : layer === 1 ? 1.35 : 1.85
        ctx.globalAlpha = twinkle * (layer === 0 ? 0.58 : layer === 1 ? 0.78 : 0.92)
        ctx.fillStyle = i % 6 === 0 ? '#fff2c8' : i % 5 === 0 ? '#cfe6ff' : '#b9c3e2'
        ctx.fillRect(x, y, size, size)
        if (layer === 2 && twinkle > 0.78 && i % 4 === 0) {
          ctx.globalAlpha = twinkle * 0.55
          drawStarFlare(ctx, x + size * 0.5, y + size * 0.5, 3.2, '#fff8de')
        }
      }
      ctx.globalAlpha = 1

      // Estrellas fugaces ocasionales (desactivadas con movimiento reducido).
      if (!reduced && camera > 0.2) {
        const cycle = time % 5.8
        if (cycle < 0.75) {
          const p = cycle / 0.75
          const sx = w * 0.18 + hash(Math.floor(time / 5.8), 9) * w * 0.45 + p * 120
          const sy = 18 + hash(Math.floor(time / 5.8), 11) * 65 + p * 44
          const tail = 34 * (1 - p * 0.4)
          const streak = ctx.createLinearGradient(sx, sy, sx - tail, sy - tail * 0.36)
          streak.addColorStop(0, `rgba(255,248,220,${Math.sin(p * Math.PI) * 0.85})`)
          streak.addColorStop(1, 'rgba(255,248,220,0)')
          ctx.strokeStyle = streak
          ctx.lineWidth = 1.2
          ctx.beginPath()
          ctx.moveTo(sx, sy)
          ctx.lineTo(sx - tail, sy - tail * 0.36)
          ctx.stroke()
        }
      }

      // Constelaciones sutiles de palabras (`Amor`, `Vida`, `Cielo`) desde `constellation.ts`.
      drawWordConstellations(ctx, w, time, line)

      // Isla flotante con el árbol dorado, Vanesa y los pedestales.
      const ground = 190 + lift
      if (ground < H + 140) {
        ellipse(ctx, '#0f1833', cx, ground + 24, 178, 38)
        ellipse(ctx, '#17294a', cx, ground + 14, 190, 42)
        ellipse(ctx, '#1f3f4e', cx, ground, 190, 34)
        ellipse(ctx, '#54608e', cx, ground, 120, 20)
        // Halo celestial detrás del árbol.
        const treeGlow = ctx.createRadialGradient(cx, ground - 72, 6, cx, ground - 72, 84)
        treeGlow.addColorStop(0, 'rgba(255,226,144,0.34)')
        treeGlow.addColorStop(0.55, 'rgba(182,232,202,0.12)')
        treeGlow.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = treeGlow
        ctx.beginPath()
        ctx.arc(cx, ground - 72, 84, 0, Math.PI * 2)
        ctx.fill()
        // Tronco y copa en capas.
        ctx.fillStyle = '#6f5568'
        ctx.fillRect(cx - 8, ground - 58, 16, 56)
        ctx.fillStyle = '#8f7282'
        ctx.fillRect(cx - 5, ground - 56, 6, 54)
        for (const [dx, dy, r, color] of [
          [-22, -66, 26, '#a97b44'],
          [22, -68, 26, '#b98a4e'],
          [0, -86, 30, '#f4c66a'],
          [-5, -90, 19, '#fff0bf'],
        ] as const) ellipse(ctx, color, cx + dx, ground + dy, r, r * 0.85)
        drawVanesa(ctx, cx + 30, ground + 9, { facing: 'up', pose: 'idle', stride: 0, time })
      }

      // Posición y estelas ascendentes de las 21 luces hacia el corazón.
      const heartY = 104
      const at = STARS.map((star, i) => {
        const a = (i / STARS.length) * Math.PI * 2 - Math.PI / 2
        const from = { x: cx + Math.cos(a) * 150, y: ground + Math.sin(a) * 24 - 14 }
        const to = { x: cx + star.x * 84, y: heartY + star.y * 76 }
        const t = lights[i] ?? 0
        const arc = (v: number) => ({
          x: from.x + (to.x - from.x) * v + Math.sin(v * Math.PI) * Math.sin(i * 2) * 34,
          y: from.y + (to.y - from.y) * v,
        })
        return { now: arc(t), prev: arc(Math.max(0, t - 0.08)), t }
      })

      // Estelas luminosas mientras ascienden desde los pedestales.
      ctx.save()
      ctx.globalCompositeOperation = 'screen'
      for (const p of at) {
        if (p.t <= 0.02 || p.t >= 0.99) continue
        const tail = ctx.createLinearGradient(p.now.x, p.now.y, p.prev.x, p.prev.y)
        tail.addColorStop(0, 'rgba(255,232,160,0.55)')
        tail.addColorStop(1, 'rgba(255,232,160,0)')
        ctx.strokeStyle = tail
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(p.prev.x, p.prev.y)
        ctx.lineTo(p.now.x, p.now.y)
        ctx.stroke()
      }
      ctx.restore()

      // Resplandor interior del corazón una vez completa la constelación.
      if (line > 0.7) {
        const fillAlpha = ((line - 0.7) / 0.3) * (reduced ? 0.045 : 0.045 + Math.sin(time * 1.4) * 0.015)
        ctx.save()
        ctx.fillStyle = `rgba(255,214,130,${fillAlpha})`
        ctx.beginPath()
        at.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.now.x, p.now.y)
          else ctx.lineTo(p.now.x, p.now.y)
        })
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }

      // Trazo luminoso de doble pasada + destello viajero al conectar las 21 estrellas.
      if (line > 0) {
        const reach = line * at.length
        const buildPath = () => {
          ctx.beginPath()
          for (let i = 0; i < reach; i++) {
            const a = at[i]?.now
            const b = at[(i + 1) % at.length]?.now
            if (!a || !b) continue
            const part = Math.min(1, reach - i)
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(a.x + (b.x - a.x) * part, a.y + (b.y - a.y) * part)
          }
        }
        ctx.save()
        ctx.globalCompositeOperation = 'screen'
        ctx.lineCap = 'round'
        ctx.strokeStyle = 'rgba(244,198,106,0.28)'
        ctx.lineWidth = 3.4
        buildPath()
        ctx.stroke()
        ctx.strokeStyle = 'rgba(255,244,208,0.92)'
        ctx.lineWidth = 1.15
        buildPath()
        ctx.stroke()

        if (reach < at.length) {
          const idx = Math.floor(reach)
          const part = reach - idx
          const a = at[idx]?.now
          const b = at[(idx + 1) % at.length]?.now
          if (a && b) {
            const tx = a.x + (b.x - a.x) * part
            const ty = a.y + (b.y - a.y) * part
            ellipse(ctx, 'rgba(255,232,160,0.45)', tx, ty, 7)
            drawStarFlare(ctx, tx, ty, 7.5, '#fffbe6')
          }
        }
        ctx.restore()
      }

      // Las 21 estrellas con halo radial suave y destello en cruz.
      for (const [i, p] of at.entries()) {
        const pulse = reduced ? 1 : 0.86 + Math.sin(time * 2.2 + i * 0.9) * 0.14
        const glowR = (13.5 + Math.sin(time * 2 + i) * 2.1) * (line >= 1 ? 1.08 : 1)
        const halo = ctx.createRadialGradient(p.now.x, p.now.y, 0.5, p.now.x, p.now.y, glowR)
        halo.addColorStop(0, 'rgba(255,244,200,0.65)')
        halo.addColorStop(0.28, 'rgba(255,216,132,0.32)')
        halo.addColorStop(0.68, 'rgba(255,204,110,0.08)')
        halo.addColorStop(1, 'rgba(255,204,110,0)')
        ctx.fillStyle = halo
        ctx.beginPath()
        ctx.arc(p.now.x, p.now.y, glowR, 0, Math.PI * 2)
        ctx.fill()
        drawStarFlare(ctx, p.now.x, p.now.y, 4.6 * pulse + (line >= 1 ? 1.3 : 0), 'rgba(255,248,224,0.92)')
        ellipse(ctx, '#fffbe6', p.now.x, p.now.y, 2.1)
      }

      particles.render(ctx, true)
    }

    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [onDone])

  return <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
}
