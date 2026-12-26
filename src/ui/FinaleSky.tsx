import { useEffect, useRef } from 'react'
import { ellipse } from '../engine/canvas'
import { FixedStep } from '../engine/FixedStep'
import { Particles } from '../engine/Particles'
import { hash } from '../engine/random'
import { drawVanesa } from '../engine/vanesaSprite'
import { useGameStore } from '../store/gameStore'
import { finaleAt, RISE_SECONDS, STARS } from './finale'

const H = 240
const CLIMB = 420

interface Props {
  /** Salta directo a la constelación terminada. */
  settled: boolean
  onDone: () => void
}

/** Jardín, ascenso y constelación; queda de fondo bajo la carta y los créditos. */
export function FinaleSky({ settled, onDone }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const jump = useRef(settled)
  useEffect(() => { jump.current = settled }, [settled])

  useEffect(() => {
    const element = canvas.current
    const ctx = element?.getContext('2d', { alpha: false })
    if (!element || !ctx) return
    const particles = new Particles(260)
    particles.density = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.2 : 1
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
      const scale = ph / H
      const w = pw / scale
      if (!useGameStore.getState().paused) {
        clock.advance(delta, (dt) => {
          time += dt
          particles.ambient('glint', 16, dt, { x: 0, y: 0 }, { w, h: H })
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
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      const sky = ctx.createLinearGradient(0, 0, 0, H)
      sky.addColorStop(0, '#060a24')
      sky.addColorStop(1, camera > 0.6 ? '#131a42' : '#26305e')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, w, H)
      for (let i = 0; i < 170; i++) {
        const y = hash(i, 2) * (H + CLIMB * 0.4) - CLIMB * 0.4 + lift * (0.25 + hash(i, 4) * 0.15)
        ctx.globalAlpha = 0.35 + Math.abs(Math.sin(time * (0.4 + hash(i, 5)) + i)) * 0.5
        ctx.fillStyle = i % 5 ? '#b9c3e2' : '#fff4d0'
        ctx.fillRect(hash(i, 1) * w, y, i % 7 ? 1 : 1.6, i % 7 ? 1 : 1.6)
      }
      ctx.globalAlpha = 1

      // Isla flotante con el árbol, Vanesa y los pedestales.
      const ground = 190 + lift
      const cx = w / 2
      if (ground < H + 130) {
        ellipse(ctx, '#17294a', cx, ground + 14, 190, 42)
        ellipse(ctx, '#1f3f4e', cx, ground, 190, 34)
        ellipse(ctx, '#54608e', cx, ground, 120, 20)
        ctx.fillStyle = '#8a6f80'
        ctx.fillRect(cx - 7, ground - 58, 14, 56)
        for (const [dx, dy, r, color] of [[-20, -66, 25, '#b98a4e'], [20, -68, 25, '#b98a4e'], [0, -86, 29, '#f4c66a'], [-4, -90, 18, '#fff0bf']] as const) ellipse(ctx, color, cx + dx, ground + dy, r, r * 0.85)
        drawVanesa(ctx, cx + 30, ground + 9, { facing: 'up', pose: 'idle', stride: 0, time })
      }

      const at = STARS.map((star, i) => {
        const a = (i / STARS.length) * Math.PI * 2 - Math.PI / 2
        const from = { x: cx + Math.cos(a) * 150, y: ground + Math.sin(a) * 24 - 14 }
        const to = { x: cx + star.x * 88, y: 112 + star.y * 82 }
        const t = lights[i] ?? 0
        return { x: from.x + (to.x - from.x) * t + Math.sin(t * Math.PI) * Math.sin(i * 2) * 34, y: from.y + (to.y - from.y) * t }
      })
      if (line > 0) {
        ctx.strokeStyle = 'rgba(244,198,106,.7)'
        ctx.lineWidth = 1
        ctx.beginPath()
        const reach = line * at.length
        for (let i = 0; i < reach; i++) {
          const a = at[i]
          const b = at[(i + 1) % at.length]
          if (!a || !b) continue
          const part = Math.min(1, reach - i)
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(a.x + (b.x - a.x) * part, a.y + (b.y - a.y) * part)
        }
        ctx.stroke()
      }
      for (const [i, p] of at.entries()) {
        const glow = 7 + Math.sin(time * 2 + i) * 1.4
        ellipse(ctx, 'rgba(255,214,130,.16)', p.x, p.y, glow * 1.6)
        ellipse(ctx, 'rgba(255,214,130,.35)', p.x, p.y, glow * 0.75)
        ellipse(ctx, '#fff4d0', p.x, p.y, 2.4)
      }
      particles.render(ctx, true)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [onDone])

  return <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
}
