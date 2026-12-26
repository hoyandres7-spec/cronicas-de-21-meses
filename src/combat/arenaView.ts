import { ellipse } from '../engine/canvas'
import type { Arena } from './Arena'
import { drawBoss } from './bossSprites'
import type { Battle } from './Battle'
import { ARENA, DODGE_SECONDS, type Hazard, waveX } from './hazards'
import type { BossId } from './schema'

const SKY: Record<BossId, readonly [string, string]> = {
  aduana: ['#23284d', '#8a4f58'], nino: ['#1c3158', '#8a4a35'], eco: ['#0c0a20', '#3a2a5c'],
}
const HOT = '#ff9d4d'
const COLD = '#8fd3f7'
export const VIEW = { w: 300, h: 225, bossFeet: 98, arenaTop: 112 }

export interface Dial { value: number; target: number; held: number; left: number }
interface Labels { hot: string; cold: string }

/** Pinta el combate completo en coordenadas virtuales de 300 × 225. */
export function drawBattle(ctx: CanvasRenderingContext2D, battle: Battle, time: number, dial: Dial | null, labels: Labels): void {
  const [top, bottom] = SKY[battle.id]
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.h)
  sky.addColorStop(0, top)
  sky.addColorStop(1, bottom)
  ctx.fillStyle = sky
  ctx.fillRect(-400, 0, VIEW.w + 800, VIEW.h)
  scenery(ctx, battle.id, time)

  ctx.save()
  ctx.translate(VIEW.w / 2, VIEW.bossFeet)
  ctx.scale(1.15, 1.15)
  drawBoss(ctx, battle.id, { time, stance: battle.stance, resolve: battle.resolve / 100 })
  ctx.restore()
  if (battle.arena) drawArena(ctx, battle.arena, battle.id === 'nino', time, labels)
  else if (dial) drawDial(ctx, dial, time)
}

function scenery(ctx: CanvasRenderingContext2D, id: BossId, time: number): void {
  if (id === 'aduana') {
    ctx.fillStyle = 'rgba(16,21,43,.45)'
    for (let i = -6; i < 14; i++) ctx.fillRect(i * 44, 30, 9, 70)
    ctx.fillRect(-400, 24, 1100, 7)
    ctx.fillStyle = '#5a3a44'
    ctx.fillRect(-400, 97, 1100, 128)
    for (const [i, color] of ['#4f8f5b', '#f3f0ff', '#c9414a'].entries()) {
      ctx.fillStyle = color
      ctx.fillRect(34 + i * 8, 40, 8, 16)
    }
  } else if (id === 'nino') {
    for (let i = 0; i < 26; i++) {
      const hot = i % 2 === 0
      ctx.fillStyle = hot ? 'rgba(255,180,90,.5)' : 'rgba(210,240,255,.6)'
      const y = (((hot ? -1 : 1) * time * 14 + i * 31) % 200 + 200) % 200
      ctx.fillRect(hot ? (i * 47) % 150 - 40 : 170 + ((i * 53) % 170), y, 3, 3)
    }
    ctx.fillStyle = '#6a4030'
    ctx.fillRect(-400, 97, 550, 128)
    ctx.fillStyle = '#4a6a8a'
    ctx.fillRect(150, 97, 550, 128)
  } else {
    ctx.fillStyle = 'rgba(200,180,255,.14)'
    for (let i = 0; i < 40; i++) ctx.fillRect(((i * 73 + Math.floor(time * 8) * 29) % 700) - 200, (i * 41) % 220, 14, 1)
    ctx.fillStyle = '#17122e'
    ctx.fillRect(-400, 97, 1100, 128)
  }
}

function drawArena(ctx: CanvasRenderingContext2D, arena: Arena, climate: boolean, time: number, labels: Labels): void {
  ctx.save()
  ctx.translate((VIEW.w - ARENA.w) / 2, VIEW.arenaTop)
  ctx.fillStyle = 'rgba(9,12,30,.94)'
  ctx.fillRect(0, 0, ARENA.w, ARENA.h)
  const now = arena.attackTime
  for (const hazard of arena.hazards) if (now < hazard.at && now >= hazard.at - hazard.warn) warning(ctx, hazard, now, labels)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, ARENA.w, ARENA.h)
  ctx.clip()
  for (const hazard of arena.hazards) if (now >= hazard.at) danger(ctx, hazard, now)
  ctx.restore()
  const border = climate ? (arena.climate === 'calor' ? HOT : COLD) : '#f3f0ff'
  ctx.strokeStyle = border
  ctx.lineWidth = 2
  ctx.strokeRect(-1, -1, ARENA.w + 2, ARENA.h + 2)
  ctx.fillStyle = '#f4c66a'
  ctx.fillRect(0, ARENA.h + 4, ARENA.w * Math.max(0, 1 - arena.time / DODGE_SECONDS), 2)
  heart(ctx, arena, climate ? border : '#ff6f7d', time)
  ctx.restore()
}

function heart(ctx: CanvasRenderingContext2D, arena: Arena, color: string, time: number): void {
  const x = arena.heart.x
  const y = arena.heart.y
  if (arena.shield > 0) {
    ctx.strokeStyle = '#d9ccff'
    ctx.lineWidth = arena.shield
    ctx.beginPath()
    ctx.arc(x, y, 11, 0, Math.PI * 2)
    ctx.stroke()
  }
  if (arena.safeLeft > 0 && Math.sin(time * 40) > 0) return
  ctx.fillStyle = color
  ctx.fillRect(x - 6, y - 5, 5, 5)
  ctx.fillRect(x + 1, y - 5, 5, 5)
  ctx.fillRect(x - 6, y - 3, 12, 4)
  ctx.fillRect(x - 4, y + 1, 8, 2)
  ctx.fillRect(x - 2, y + 3, 4, 2)
  ctx.fillStyle = '#fff'
  ctx.fillRect(x - 5, y - 4, 2, 2)
}

/** Aviso previo: muestra dónde y qué viene. */
function warning(ctx: CanvasRenderingContext2D, hazard: Hazard, now: number, labels: Labels): void {
  const t = 1 - (hazard.at - now) / hazard.warn
  const blink = 0.45 + Math.abs(Math.sin(t * 9)) * 0.55
  ctx.save()
  ctx.globalAlpha = blink
  if (hazard.kind === 'stamp') {
    ctx.strokeStyle = '#ff8b8b'
    ctx.lineWidth = 1.5
    ctx.setLineDash([4, 3])
    ctx.beginPath()
    ctx.arc(hazard.x, hazard.y, hazard.r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 0.3
    ellipse(ctx, '#ff8b8b', hazard.x, hazard.y, hazard.r * t)
  } else if (hazard.kind === 'mover') {
    ctx.fillStyle = '#ffd27d'
    const x = Math.min(ARENA.w - 5, Math.max(5, hazard.x))
    const y = Math.min(ARENA.h - 5, Math.max(5, hazard.y))
    ctx.translate(x, y)
    ctx.rotate(Math.atan2(hazard.vy, hazard.vx))
    ctx.beginPath()
    ctx.moveTo(5, 0)
    ctx.lineTo(-4, -5)
    ctx.lineTo(-4, 5)
    ctx.fill()
  } else if (hazard.kind === 'wave') {
    const hot = hazard.element === 'calor'
    ctx.fillStyle = hot ? HOT : COLD
    const left = hazard.from === 'left'
    ctx.fillRect(left ? 0 : ARENA.w - 7, 0, 7, ARENA.h)
    ctx.font = 'bold 10px "Trebuchet MS", sans-serif'
    ctx.textAlign = left ? 'left' : 'right'
    ctx.fillText(hot ? labels.hot : labels.cold, left ? 11 : ARENA.w - 11, 13)
  } else {
    ctx.strokeStyle = '#c7b3f2'
    ctx.lineWidth = 2
    for (let r = 20; r < 44; r += 8) {
      ctx.beginPath()
      ctx.arc(hazard.x, hazard.y, r, hazard.gap + hazard.opening / 2, hazard.gap - hazard.opening / 2 + Math.PI * 2)
      ctx.stroke()
    }
  }
  ctx.restore()
}

function danger(ctx: CanvasRenderingContext2D, hazard: Hazard, now: number): void {
  const age = now - hazard.at
  if (hazard.kind === 'stamp') {
    if (age > hazard.hold + 0.5) return
    ctx.save()
    ctx.globalAlpha = age <= hazard.hold ? 1 : 1 - (age - hazard.hold) / 0.5
    ctx.strokeStyle = age <= hazard.hold ? '#ff5f6b' : '#8a4a55'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(hazard.x, hazard.y, hazard.r - 1, 0, Math.PI * 2)
    ctx.stroke()
    ctx.translate(hazard.x, hazard.y)
    ctx.rotate(-0.25)
    ctx.fillStyle = ctx.strokeStyle
    ctx.fillRect(-13, -5, 26, 10)
    ctx.fillStyle = '#fff0f0'
    ctx.fillRect(-10, -2, 20, 1.5)
    ctx.fillRect(-10, 1, 14, 1.5)
    ctx.restore()
  } else if (hazard.kind === 'mover') drawMover(ctx, hazard.sprite, hazard.x + hazard.vx * age, hazard.y + hazard.vy * age)
  else if (hazard.kind === 'wave') {
    const x = waveX(hazard, now)
    if (x < -20 || x > ARENA.w + 20) return
    const hot = hazard.element === 'calor'
    ctx.fillStyle = hot ? '#e8622f' : '#5aa9dc'
    ctx.fillRect(x - hazard.width / 2, 0, hazard.width, ARENA.h)
    ctx.fillStyle = hot ? '#ffd98f' : '#f0fbff'
    // Calor: llamas que suben. Frío: cristales en cruz.
    for (let y = 6; y < ARENA.h; y += 13) {
      if (hot) ctx.fillRect(x - 2, y - ((now * 40) % 13), 4, 7)
      else {
        ctx.fillRect(x - 4, y, 8, 2)
        ctx.fillRect(x - 1, y - 3, 2, 8)
      }
    }
  } else {
    const r = age * hazard.speed
    if (r > 320) return
    ctx.strokeStyle = '#a58fe0'
    ctx.lineWidth = hazard.width
    ctx.beginPath()
    ctx.arc(hazard.x, hazard.y, r, hazard.gap + hazard.opening / 2, hazard.gap - hazard.opening / 2 + Math.PI * 2)
    ctx.stroke()
  }
}

function drawMover(ctx: CanvasRenderingContext2D, sprite: 'case' | 'ember' | 'flake' | 'note', x: number, y: number): void {
  if (sprite === 'case') {
    ctx.fillStyle = '#8a5a3c'
    ctx.fillRect(x - 14, y - 9, 28, 18)
    ctx.fillStyle = '#c98f5a'
    ctx.fillRect(x - 12, y - 7, 24, 14)
    ctx.fillStyle = '#5a3826'
    ctx.fillRect(x - 4, y - 12, 8, 3)
    ctx.fillRect(x - 8, y - 9, 3, 18)
    ctx.fillRect(x + 5, y - 9, 3, 18)
    ctx.fillStyle = '#7fcfc0'
    ctx.fillRect(x - 3, y - 3, 6, 5)
  } else if (sprite === 'ember') {
    ellipse(ctx, '#e8622f', x, y, 4.5)
    ellipse(ctx, '#ffd98f', x, y + 1, 2.2)
  } else if (sprite === 'flake') {
    ctx.fillStyle = '#d6f1ff'
    ctx.fillRect(x - 4, y - 1, 8, 2)
    ctx.fillRect(x - 1, y - 4, 2, 8)
    ctx.fillRect(x - 3, y - 3, 2, 2)
    ctx.fillRect(x + 1, y + 1, 2, 2)
  } else {
    ellipse(ctx, '#c7b3f2', x - 2, y + 2, 3.5, 3)
    ctx.fillStyle = '#c7b3f2'
    ctx.fillRect(x + 1, y - 6, 1.5, 4)
    ctx.fillRect(x + 1, y - 1, 1.5, 3)
  }
}

/** Dos ondas: la del Eco en dorado y la de Vanesa en claro. */
function drawDial(ctx: CanvasRenderingContext2D, dial: Dial, time: number): void {
  const left = (VIEW.w - ARENA.w) / 2
  ctx.fillStyle = 'rgba(9,12,30,.94)'
  ctx.fillRect(left, VIEW.arenaTop, ARENA.w, 82)
  const wave = (value: number, color: string, width: number) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    for (let x = 0; x <= ARENA.w; x += 2) {
      const y = VIEW.arenaTop + 34 + Math.sin(x * (0.04 + value * 0.2) + time * 2) * 20
      if (x === 0) ctx.moveTo(left, y)
      else ctx.lineTo(left + x, y)
    }
    ctx.stroke()
  }
  wave(dial.target, '#f4c66a', 5)
  wave(dial.value, '#f3f0ff', 1.8)
  ctx.fillStyle = '#4a5680'
  ctx.fillRect(left + 10, VIEW.arenaTop + 68, ARENA.w - 20, 3)
  ctx.fillStyle = '#f3f0ff'
  ctx.fillRect(left + 8 + dial.value * (ARENA.w - 20), VIEW.arenaTop + 63, 5, 13)
  ctx.fillStyle = '#7fcfc0'
  ctx.fillRect(left, VIEW.arenaTop + 79, ARENA.w * Math.min(1, dial.held), 3)
}
