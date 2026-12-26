import { ellipse } from '../engine/canvas'
import type { Arena } from './Arena'
import { type BossState, drawBoss } from './bossSprites'
import type { Battle } from './Battle'
import { bossWhiteFlash } from './combatFeedback'
import { ARENA, DODGE_SECONDS, type Element, type Hazard, waveX } from './hazards'
import type { BossId } from './schema'

const SKY: Record<BossId, readonly [string, string]> = {
  aduana: ['#1f254a', '#8d515c'], nino: ['#1a3058', '#8d4c34'], eco: ['#0b0920', '#3d2a61'],
}
const HOT = '#ff9d4d'
const COLD = '#8fd3f7'
export const VIEW = { w: 300, h: 225, bossFeet: 98, arenaTop: 112 }

export interface Dial { value: number; target: number; held: number; left: number }
interface Labels { hot: string; cold: string }

interface ImpactFx {
  kind: 'hit' | 'shield' | 'neutral' | 'thermal-cold' | 'thermal-hot'
  x: number
  y: number
  born: number
}

interface BattleVisualState {
  lastResolve: number
  hurtUntil: number
  lastArena: Arena | null
  lastHits: number
  lastAbsorbed: number
  lastNeutral: number
  lastClimate: Element | null
  borderFlashUntil: number
  borderFlashColor: string
  impacts: ImpactFx[]
}

const VISUALS = new WeakMap<Battle, BattleVisualState>()
let flashCanvas: HTMLCanvasElement | null = null
let flashCtx: CanvasRenderingContext2D | null = null

function drawBossWithFlash(
  ctx: CanvasRenderingContext2D,
  id: BossId,
  look: { time: number; stance: Element | null; resolve: number; state: BossState; flash: number },
): void {
  ctx.save()
  ctx.translate(VIEW.w / 2, VIEW.bossFeet)
  ctx.scale(1.15, 1.15)
  drawBoss(ctx, id, look)
  const whiteAlpha = look.state === 'hurt' ? bossWhiteFlash(look.flash) : 0
  if (whiteAlpha > 0.02 && typeof document !== 'undefined') {
    if (!flashCanvas) {
      flashCanvas = document.createElement('canvas')
      flashCanvas.width = 144
      flashCanvas.height = 128
      flashCtx = flashCanvas.getContext('2d')
    }
    if (flashCanvas && flashCtx) {
      flashCtx.setTransform(1, 0, 0, 1, 0, 0)
      flashCtx.globalCompositeOperation = 'source-over'
      flashCtx.clearRect(0, 0, flashCanvas.width, flashCanvas.height)
      flashCtx.save()
      flashCtx.translate(72, 108)
      drawBoss(flashCtx, id, look)
      flashCtx.restore()
      flashCtx.globalCompositeOperation = 'source-atop'
      flashCtx.fillStyle = '#ffffff'
      flashCtx.fillRect(0, 0, flashCanvas.width, flashCanvas.height)
      ctx.globalAlpha = whiteAlpha
      ctx.drawImage(flashCanvas, -72, -108)
    }
  }
  ctx.restore()
}

function trackVisuals(battle: Battle, time: number): { bossState: BossState; bossFlash: number; fx: BattleVisualState } {
  let fx = VISUALS.get(battle)
  if (!fx) {
    fx = {
      lastResolve: battle.resolve,
      hurtUntil: -1,
      lastArena: null,
      lastHits: 0,
      lastAbsorbed: 0,
      lastNeutral: 0,
      lastClimate: null,
      borderFlashUntil: -1,
      borderFlashColor: '#ff5f6b',
      impacts: [],
    }
    VISUALS.set(battle, fx)
  }

  if (battle.resolve < fx.lastResolve) {
    fx.hurtUntil = time + 0.45
    fx.lastResolve = battle.resolve
  } else if (battle.resolve > fx.lastResolve) {
    fx.lastResolve = battle.resolve
  }

  if (battle.arena) {
    const { arena } = battle
    if (fx.lastArena !== arena) {
      fx.lastArena = arena
      fx.lastHits = 0
      fx.lastAbsorbed = 0
      fx.lastNeutral = 0
      fx.lastClimate = arena.climate
    }
    if (battle.id === 'nino' && fx.lastClimate !== null && arena.climate !== fx.lastClimate) {
      const isHot = arena.climate === 'calor'
      fx.impacts.push({ kind: isHot ? 'thermal-hot' : 'thermal-cold', x: arena.heart.x, y: arena.heart.y, born: time })
      fx.borderFlashUntil = time + 0.36
      fx.borderFlashColor = isHot ? HOT : COLD
    }
    fx.lastClimate = arena.climate
    if (arena.hits > fx.lastHits) {
      fx.lastHits = arena.hits
      fx.impacts.push({ kind: 'hit', x: arena.heart.x, y: arena.heart.y, born: time })
      fx.borderFlashUntil = time + 0.25
      fx.borderFlashColor = '#ff5f6b'
    }
    if (arena.absorbed > fx.lastAbsorbed) {
      fx.lastAbsorbed = arena.absorbed
      fx.impacts.push({ kind: 'shield', x: arena.heart.x, y: arena.heart.y, born: time })
      fx.borderFlashUntil = time + 0.25
      fx.borderFlashColor = '#d9ccff'
    }
    if (arena.neutralized > fx.lastNeutral) {
      fx.lastNeutral = arena.neutralized
      fx.impacts.push({ kind: 'neutral', x: arena.heart.x, y: arena.heart.y, born: time })
      fx.borderFlashUntil = time + 0.25
      fx.borderFlashColor = '#7fcfc0'
    }
  } else {
    fx.lastClimate = null
  }
  fx.impacts = fx.impacts.filter((item) => time - item.born < 0.46)

  let bossState: BossState = 'idle'
  let bossFlash = 0
  if (battle.phase === 'victory' || battle.resolve <= 0) {
    bossState = 'defeat'
  } else if (time < fx.hurtUntil) {
    bossState = 'hurt'
    bossFlash = Math.min(1, (fx.hurtUntil - time) / 0.45)
  } else if (battle.phase === 'dodge' && battle.arena) {
    const now = battle.arena.attackTime
    const charging = battle.arena.hazards.some((h) => now < h.at && now >= h.at - h.warn)
    if (charging) {
      bossState = 'charge'
      bossFlash = 0.5 + 0.5 * Math.sin(time * 12)
    }
  } else if (battle.phase === 'say' && battle.lines.length === 1 && battle.resolve > 0) {
    bossState = 'charge'
    bossFlash = 0.45 + 0.35 * Math.sin(time * 10)
  }

  return { bossState, bossFlash, fx }
}

/** Pinta el combate completo en coordenadas virtuales de 300 × 225. */
export function drawBattle(ctx: CanvasRenderingContext2D, battle: Battle, time: number, dial: Dial | null, labels: Labels): void {
  const { bossState, bossFlash, fx } = trackVisuals(battle, time)
  const [top, bottom] = SKY[battle.id]
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.h)
  sky.addColorStop(0, top)
  sky.addColorStop(1, bottom)
  ctx.fillStyle = sky
  ctx.fillRect(-400, 0, VIEW.w + 800, VIEW.h)
  scenery(ctx, battle.id, time)

  drawBossWithFlash(ctx, battle.id, { time, stance: battle.stance, resolve: battle.resolve / 100, state: bossState, flash: bossFlash })
  if (battle.arena) drawArena(ctx, battle.id, battle.arena, battle.id === 'nino', time, labels, fx)
  else if (dial) drawDial(ctx, dial, time)
}

function scenery(ctx: CanvasRenderingContext2D, id: BossId, time: number): void {
  if (id === 'aduana') {
    // Columnata aduanera y rayos de atardecer
    ctx.fillStyle = 'rgba(255,220,170,0.08)'
    for (let i = -3; i < 6; i++) {
      ctx.beginPath()
      ctx.moveTo(i * 68, 0)
      ctx.lineTo(i * 68 + 26, 0)
      ctx.lineTo(i * 68 + 56, 98)
      ctx.lineTo(i * 68 + 16, 98)
      ctx.closePath()
      ctx.fill()
    }
    ctx.fillStyle = 'rgba(16,21,43,.52)'
    for (let i = -6; i < 14; i++) {
      ctx.fillRect(i * 44, 28, 10, 72)
      ctx.fillStyle = 'rgba(120,130,175,.18)'
      ctx.fillRect(i * 44, 28, 2, 72)
      ctx.fillStyle = 'rgba(16,21,43,.52)'
    }
    ctx.fillRect(-400, 22, 1100, 8)
    ctx.fillStyle = '#52343f'
    ctx.fillRect(-400, 97, 1100, 128)
    ctx.fillStyle = 'rgba(255,214,160,0.08)'
    for (let i = -6; i < 14; i++) ctx.fillRect(i * 36, 97, 18, 128)
    for (const [i, color] of ['#4f8f5b', '#f3f0ff', '#c9414a'].entries()) {
      const wave = Math.sin(time * 2.5 + i * 0.4) * 1.2
      ctx.fillStyle = color
      ctx.fillRect(34 + i * 8, 38 + wave, 8, 17)
    }
  } else if (id === 'nino') {
    for (let i = 0; i < 28; i++) {
      const hot = i % 2 === 0
      ctx.fillStyle = hot ? 'rgba(255,180,90,.55)' : 'rgba(210,240,255,.65)'
      const y = (((hot ? -1 : 1) * time * 16 + i * 31) % 200 + 200) % 200
      ctx.fillRect(hot ? (i * 47) % 150 - 40 : 170 + ((i * 53) % 170), y, 3, 3)
    }
    const floor = ctx.createLinearGradient(0, 97, VIEW.w, 97)
    floor.addColorStop(0, '#6e3f2d')
    floor.addColorStop(0.5, '#4c465c')
    floor.addColorStop(1, '#3d6386')
    ctx.fillStyle = floor
    ctx.fillRect(-400, 97, 1100, 128)
  } else {
    // Sala estelar con haces de proyector y ondas sutiles
    ctx.fillStyle = 'rgba(220,205,255,0.06)'
    ctx.beginPath()
    ctx.moveTo(150, 0)
    ctx.lineTo(82, 98)
    ctx.lineTo(218, 98)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = 'rgba(200,180,255,.16)'
    for (let i = 0; i < 40; i++) ctx.fillRect(((i * 73 + Math.floor(time * 8) * 29) % 700) - 200, (i * 41) % 220, 14, 1)
    ctx.fillStyle = '#140f2b'
    ctx.fillRect(-400, 97, 1100, 128)
    ctx.strokeStyle = 'rgba(170,145,235,0.16)'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = -120; x <= VIEW.w + 120; x += 6) {
      const y = 98 + Math.sin(x * 0.04 + time * 1.4) * 3
      if (x === -120) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
}

function drawArenaFloor(ctx: CanvasRenderingContext2D, id: BossId): void {
  const g = ctx.createRadialGradient(ARENA.w / 2, ARENA.h / 2, 14, ARENA.w / 2, ARENA.h / 2, ARENA.w * 0.68)
  g.addColorStop(0, id === 'aduana' ? '#161b38' : id === 'nino' ? '#131d36' : '#161130')
  g.addColorStop(1, '#080b1c')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, ARENA.w, ARENA.h)

  // Textura geométrica sutil (mejora lectura espacial sin competir con peligros).
  ctx.strokeStyle = id === 'aduana'
    ? 'rgba(244,198,106,0.08)'
    : id === 'nino'
      ? 'rgba(180,210,240,0.08)'
      : 'rgba(186,162,240,0.09)'
  ctx.lineWidth = 0.75
  ctx.beginPath()
  for (let x = 22; x < ARENA.w; x += 22) {
    ctx.moveTo(x, 0)
    ctx.lineTo(x, ARENA.h)
  }
  for (let y = 26; y < ARENA.h; y += 26) {
    ctx.moveTo(0, y)
    ctx.lineTo(ARENA.w, y)
  }
  ctx.stroke()

  // Esquinas arquitectónicas discretas
  ctx.strokeStyle = id === 'aduana' ? 'rgba(244,198,106,0.28)' : id === 'nino' ? 'rgba(143,211,247,0.28)' : 'rgba(200,178,245,0.28)'
  ctx.lineWidth = 1.5
  const c = 8
  ctx.beginPath()
  ctx.moveTo(2, c); ctx.lineTo(2, 2); ctx.lineTo(c, 2)
  ctx.moveTo(ARENA.w - c, 2); ctx.lineTo(ARENA.w - 2, 2); ctx.lineTo(ARENA.w - 2, c)
  ctx.moveTo(2, ARENA.h - c); ctx.lineTo(2, ARENA.h - 2); ctx.lineTo(c, ARENA.h - 2)
  ctx.moveTo(ARENA.w - c, ARENA.h - 2); ctx.lineTo(ARENA.w - 2, ARENA.h - 2); ctx.lineTo(ARENA.w - 2, ARENA.h - c)
  ctx.stroke()
}

function drawArena(
  ctx: CanvasRenderingContext2D,
  id: BossId,
  arena: Arena,
  climate: boolean,
  time: number,
  labels: Labels,
  fx: BattleVisualState,
): void {
  ctx.save()
  ctx.translate((VIEW.w - ARENA.w) / 2, VIEW.arenaTop)
  drawArenaFloor(ctx, id)

  const now = arena.attackTime
  // Telegrafiado visual nítido bajo los ataques activos (conservando hitboxes exactas).
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, ARENA.w, ARENA.h)
  ctx.clip()
  for (const hazard of arena.hazards) if (now < hazard.at && now >= hazard.at - hazard.warn) warning(ctx, hazard, now, labels)
  for (const hazard of arena.hazards) if (now >= hazard.at) danger(ctx, hazard, now)
  drawImpacts(ctx, fx.impacts, time)
  ctx.restore()

  const baseBorder = climate ? (arena.climate === 'calor' ? HOT : COLD) : '#f3f0ff'
  const border = time < fx.borderFlashUntil ? fx.borderFlashColor : baseBorder
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'
  ctx.lineWidth = 4
  ctx.strokeRect(-1, -1, ARENA.w + 2, ARENA.h + 2)
  ctx.strokeStyle = border
  ctx.lineWidth = 2
  ctx.strokeRect(-1, -1, ARENA.w + 2, ARENA.h + 2)

  // Barra de tiempo restante de esquiva
  const leftRatio = Math.max(0, 1 - arena.time / DODGE_SECONDS)
  ctx.fillStyle = 'rgba(255,255,255,0.16)'
  ctx.fillRect(0, ARENA.h + 4, ARENA.w, 2.5)
  ctx.fillStyle = '#f4c66a'
  ctx.fillRect(0, ARENA.h + 4, ARENA.w * leftRatio, 2.5)
  if (leftRatio > 0.02) {
    ctx.fillStyle = '#fff5d6'
    ctx.fillRect(ARENA.w * leftRatio - 1.5, ARENA.h + 3.5, 3, 3.5)
  }

  heart(ctx, arena, climate ? baseBorder : '#ff6f7d', time, climate ? arena.climate : null)
  ctx.restore()
}

function drawImpacts(ctx: CanvasRenderingContext2D, impacts: readonly ImpactFx[], time: number): void {
  for (const item of impacts) {
    const duration = item.kind === 'thermal-cold' || item.kind === 'thermal-hot' ? 0.46 : 0.42
    const t = Math.min(1, (time - item.born) / duration)
    const color =
      item.kind === 'hit' ? '#ff6f7d'
        : item.kind === 'shield' ? '#d9ccff'
          : item.kind === 'thermal-cold' ? COLD
            : item.kind === 'thermal-hot' ? HOT
              : '#7fcfc0'
    const isThermal = item.kind === 'thermal-cold' || item.kind === 'thermal-hot'
    ctx.save()
    ctx.globalAlpha = 1 - t
    ctx.strokeStyle = color
    ctx.lineWidth = (isThermal ? 3.0 : 2.6) * (1 - t * 0.55)
    ctx.beginPath()
    ctx.arc(item.x, item.y, (isThermal ? 8 : 5) + t * (isThermal ? 28 : 22), 0, Math.PI * 2)
    ctx.stroke()
    if (isThermal) {
      ctx.globalAlpha = (1 - t) * 0.45
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.arc(item.x, item.y, 12 + t * 14, 0, Math.PI * 2)
      ctx.stroke()
    }

    ctx.fillStyle = '#fff7e8'
    const sparks = isThermal ? 8 : 6
    for (let i = 0; i < sparks; i++) {
      const a = (i / sparks) * Math.PI * 2 + (item.kind === 'neutral' || isThermal ? 0.3 : 0)
      const d = (isThermal ? 8 : 6) + t * (isThermal ? 22 : 18)
      ctx.fillRect(item.x + Math.cos(a) * d - 1, item.y + Math.sin(a) * d - 1, 2.2, 2.2)
    }
    ctx.restore()
  }
}

function heart(ctx: CanvasRenderingContext2D, arena: Arena, color: string, time: number, thermal: Element | null): void {
  const x = arena.heart.x
  const y = arena.heart.y
  if (thermal) {
    // Anillo persistente del escudo térmico activo contra el Fenómeno del Niño.
    const tColor = thermal === 'calor' ? HOT : COLD
    const pulse = 12.5 + Math.sin(time * 6) * 1.1
    ctx.save()
    ctx.strokeStyle = tColor
    ctx.globalAlpha = 0.52
    ctx.lineWidth = 1.6
    ctx.setLineDash([4, 3])
    ctx.lineDashOffset = -time * (thermal === 'calor' ? 16 : -16)
    ctx.beginPath()
    ctx.arc(x, y, pulse, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
  if (arena.shield > 0) {
    ctx.save()
    ctx.strokeStyle = 'rgba(217,204,255,0.4)'
    ctx.lineWidth = arena.shield + 2
    ctx.beginPath()
    ctx.arc(x, y, 11, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = '#efe8ff'
    ctx.lineWidth = arena.shield
    ctx.beginPath()
    ctx.arc(x, y, 11, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
  if (arena.safeLeft > 0 && Math.sin(time * 40) > 0) return

  // Halo suave para que el corazón destaque sobre cualquier peligro.
  const g = ctx.createRadialGradient(x, y, 1, x, y, 10)
  g.addColorStop(0, 'rgba(255,255,255,0.28)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, 10, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = color
  ctx.fillRect(x - 6, y - 5, 5, 5)
  ctx.fillRect(x + 1, y - 5, 5, 5)
  ctx.fillRect(x - 6, y - 3, 12, 4)
  ctx.fillRect(x - 4, y + 1, 8, 2)
  ctx.fillRect(x - 2, y + 3, 4, 2)
  ctx.fillStyle = '#fff'
  ctx.fillRect(x - 5, y - 4, 2, 2)
}

/** Aviso previo nítido: respeta exactamente las dimensiones de colisión de `hazards.ts`. */
function warning(ctx: CanvasRenderingContext2D, hazard: Hazard, now: number, labels: Labels): void {
  const t = Math.max(0, Math.min(1, 1 - (hazard.at - now) / hazard.warn))
  const urgent = t > 0.72
  const blink = urgent ? 0.8 + Math.abs(Math.sin(t * 28)) * 0.2 : 0.48 + Math.abs(Math.sin(t * 10)) * 0.45
  ctx.save()

  if (hazard.kind === 'stamp') {
    // Anillo exterior exacto `hazard.r` + disco de carga creciendo hasta el impacto.
    ctx.globalAlpha = blink
    ctx.strokeStyle = urgent ? '#fff0f0' : '#ff8b8b'
    ctx.lineWidth = urgent ? 2 : 1.5
    ctx.setLineDash([4, 3])
    ctx.lineDashOffset = -t * 14
    ctx.beginPath()
    ctx.arc(hazard.x, hazard.y, hazard.r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    // Mira central
    ctx.beginPath()
    ctx.moveTo(hazard.x - 4, hazard.y); ctx.lineTo(hazard.x + 4, hazard.y)
    ctx.moveTo(hazard.x, hazard.y - 4); ctx.lineTo(hazard.x, hazard.y + 4)
    ctx.stroke()
    // Relleno de progreso hacia impacto
    ctx.globalAlpha = 0.22 + t * 0.25
    ellipse(ctx, '#ff6f7d', hazard.x, hazard.y, hazard.r * t)
  } else if (hazard.kind === 'mover') {
    // Carril de advertencia para maletas y vector corto para proyectiles pequeños.
    if (hazard.sprite === 'case') {
      ctx.globalAlpha = 0.14 + t * 0.14
      ctx.fillStyle = '#ffd27d'
      ctx.fillRect(0, hazard.y - hazard.h / 2, ARENA.w, hazard.h)
      ctx.globalAlpha = blink
      ctx.strokeStyle = '#ffd27d'
      ctx.lineWidth = 1
      ctx.setLineDash([5, 4])
      ctx.beginPath()
      ctx.moveTo(0, hazard.y - hazard.h / 2); ctx.lineTo(ARENA.w, hazard.y - hazard.h / 2)
      ctx.moveTo(0, hazard.y + hazard.h / 2); ctx.lineTo(ARENA.w, hazard.y + hazard.h / 2)
      ctx.stroke()
      ctx.setLineDash([])
    } else {
      const len = Math.hypot(hazard.vx, hazard.vy) || 1
      const ux = hazard.vx / len
      const uy = hazard.vy / len
      const sx = Math.min(ARENA.w - 4, Math.max(4, hazard.x))
      const sy = Math.min(ARENA.h - 4, Math.max(4, hazard.y))
      ctx.globalAlpha = 0.35 * blink
      ctx.strokeStyle = hazard.sprite === 'ember' ? HOT : hazard.sprite === 'flake' ? COLD : '#c7b3f2'
      ctx.setLineDash([3, 3])
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(sx + ux * 34, sy + uy * 34)
      ctx.stroke()
      ctx.setLineDash([])
    }

    // Triángulo marcador de entrada
    ctx.globalAlpha = blink
    ctx.fillStyle = hazard.sprite === 'ember' ? HOT : hazard.sprite === 'flake' ? COLD : '#ffd27d'
    const x = Math.min(ARENA.w - 6, Math.max(6, hazard.x))
    const y = Math.min(ARENA.h - 6, Math.max(6, hazard.y))
    ctx.translate(x, y)
    ctx.rotate(Math.atan2(hazard.vy, hazard.vx))
    ctx.beginPath()
    ctx.moveTo(6, 0)
    ctx.lineTo(-4, -5)
    ctx.lineTo(-4, 5)
    ctx.closePath()
    ctx.fill()
  } else if (hazard.kind === 'wave') {
    const hot = hazard.element === 'calor'
    const color = hot ? HOT : COLD
    const left = hazard.from === 'left'
    // Franja lateral pulsante y dirección de avance
    ctx.globalAlpha = 0.16 + t * 0.22
    ctx.fillStyle = color
    ctx.fillRect(left ? 0 : ARENA.w - 16, 0, 16, ARENA.h)
    ctx.globalAlpha = blink
    ctx.fillRect(left ? 0 : ARENA.w - 5, 0, 5, ARENA.h)

    // Chevrón de dirección
    for (let cy = 22; cy < ARENA.h; cy += 30) {
      const ox = left ? 9 + t * 4 : ARENA.w - 9 - t * 4
      const dir = left ? 1 : -1
      ctx.strokeStyle = color
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(ox - dir * 3, cy - 4)
      ctx.lineTo(ox + dir * 2, cy)
      ctx.lineTo(ox - dir * 3, cy + 4)
      ctx.stroke()
    }

    // Etiqueta legible en cápsula
    const text = hot ? labels.hot : labels.cold
    const bx = left ? 10 : ARENA.w - 44
    ctx.fillStyle = 'rgba(8,12,30,0.85)'
    ctx.fillRect(bx, 5, 34, 12)
    ctx.fillStyle = color
    ctx.font = 'bold 9px "Trebuchet MS", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(text, bx + 17, 14)
  } else {
    // Onda circular con la abertura segura destacada.
    ctx.globalAlpha = blink
    ctx.strokeStyle = '#c7b3f2'
    ctx.lineWidth = 1.8
    for (let r = 18; r < 46; r += 9) {
      ctx.beginPath()
      ctx.arc(hazard.x, hazard.y, r, hazard.gap + hazard.opening / 2, hazard.gap - hazard.opening / 2 + Math.PI * 2)
      ctx.stroke()
    }
    ctx.globalAlpha = 0.25 + t * 0.25
    ctx.fillStyle = '#7fcfc0'
    ctx.beginPath()
    ctx.moveTo(hazard.x, hazard.y)
    ctx.arc(hazard.x, hazard.y, 44, hazard.gap - hazard.opening / 2, hazard.gap + hazard.opening / 2)
    ctx.closePath()
    ctx.fill()
  }

  ctx.restore()
}

function danger(ctx: CanvasRenderingContext2D, hazard: Hazard, now: number): void {
  const age = now - hazard.at
  if (hazard.kind === 'stamp') {
    if (age > hazard.hold + 0.5) return
    const active = age <= hazard.hold
    const fade = active ? 1 : 1 - (age - hazard.hold) / 0.5
    ctx.save()
    ctx.globalAlpha = fade
    // Onda expansiva instantánea al golpear el sello
    if (age < 0.16) {
      const k = age / 0.16
      ctx.strokeStyle = 'rgba(255,240,240,0.75)'
      ctx.lineWidth = 2 * (1 - k)
      ctx.beginPath()
      ctx.arc(hazard.x, hazard.y, hazard.r + k * 7, 0, Math.PI * 2)
      ctx.stroke()
    }
    const stampColor = active ? '#ff5f6b' : '#8a4a55'
    ellipse(ctx, active ? 'rgba(255,95,107,0.2)' : 'rgba(138,74,85,0.1)', hazard.x, hazard.y, hazard.r)
    ctx.strokeStyle = stampColor
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(hazard.x, hazard.y, hazard.r - 1.5, 0, Math.PI * 2)
    ctx.stroke()
    ctx.translate(hazard.x, hazard.y)
    ctx.rotate(-0.22)
    ctx.fillStyle = stampColor
    ctx.fillRect(-13, -5, 26, 10)
    ctx.fillStyle = '#fff0f0'
    ctx.fillRect(-10, -2, 20, 1.5)
    ctx.fillRect(-10, 1, 14, 1.5)
    ctx.restore()
  } else if (hazard.kind === 'mover') {
    drawMover(ctx, hazard.sprite, hazard.x + hazard.vx * age, hazard.y + hazard.vy * age, hazard.vx)
  } else if (hazard.kind === 'wave') {
    const x = waveX(hazard, now)
    if (x < -20 || x > ARENA.w + 20) return
    const hot = hazard.element === 'calor'
    const lead = hazard.from === 'left' ? 1 : -1
    ctx.fillStyle = hot ? 'rgba(255,140,60,0.24)' : 'rgba(110,195,240,0.24)'
    ctx.fillRect(x - hazard.width / 2 - lead * 8, 0, hazard.width + 8, ARENA.h)
    ctx.fillStyle = hot ? '#e8622f' : '#5aa9dc'
    ctx.fillRect(x - hazard.width / 2, 0, hazard.width, ARENA.h)
    ctx.fillStyle = hot ? '#ffe5a3' : '#f0fbff'
    // Borde frontal brillante
    ctx.fillRect(lead > 0 ? x + hazard.width / 2 - 2 : x - hazard.width / 2, 0, 2, ARENA.h)
    // Calor: lenguas de fuego ascendentes. Frío: estrellas de hielo.
    for (let y = 6; y < ARENA.h; y += 13) {
      if (hot) ctx.fillRect(x - 2, y - ((now * 44) % 13), 4, 7)
      else {
        ctx.fillRect(x - 4, y, 8, 2)
        ctx.fillRect(x - 1, y - 3, 2, 8)
      }
    }
  } else {
    const r = age * hazard.speed
    if (r > 320) return
    ctx.strokeStyle = 'rgba(220,200,255,0.4)'
    ctx.lineWidth = hazard.width + 2
    ctx.beginPath()
    ctx.arc(hazard.x, hazard.y, r, hazard.gap + hazard.opening / 2, hazard.gap - hazard.opening / 2 + Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = '#9f85e0'
    ctx.lineWidth = hazard.width
    ctx.beginPath()
    ctx.arc(hazard.x, hazard.y, r, hazard.gap + hazard.opening / 2, hazard.gap - hazard.opening / 2 + Math.PI * 2)
    ctx.stroke()
  }
}

function drawMover(
  ctx: CanvasRenderingContext2D,
  sprite: 'case' | 'ember' | 'flake' | 'note',
  x: number,
  y: number,
  vx: number,
): void {
  if (sprite === 'case') {
    const dir = vx >= 0 ? -1 : 1
    ctx.fillStyle = 'rgba(255,220,160,0.2)'
    ctx.fillRect(x + dir * 16 - 4, y - 6, 8, 2)
    ctx.fillRect(x + dir * 19 - 4, y + 3, 8, 2)
    // Hitbox exacta: 28 × 18
    ctx.fillStyle = '#5a3826'
    ctx.fillRect(x - 4, y - 12, 8, 3)
    ctx.fillStyle = '#754a30'
    ctx.fillRect(x - 14, y - 9, 28, 18)
    ctx.fillStyle = '#c98f5a'
    ctx.fillRect(x - 12, y - 7, 24, 14)
    ctx.fillStyle = '#5a3826'
    ctx.fillRect(x - 9, y - 9, 3, 18)
    ctx.fillRect(x + 6, y - 9, 3, 18)
    ctx.fillStyle = '#f4c66a'
    ctx.fillRect(x - 9, y - 1, 3, 2)
    ctx.fillRect(x + 6, y - 1, 3, 2)
    ctx.fillStyle = '#7fcfc0'
    ctx.fillRect(x - 3, y - 3, 6, 5)
  } else if (sprite === 'ember') {
    ellipse(ctx, 'rgba(255,130,50,0.35)', x, y + 2, 5.5)
    ellipse(ctx, '#e8622f', x, y, 4.5)
    ellipse(ctx, '#ffd98f', x, y + 0.5, 2.3)
  } else if (sprite === 'flake') {
    ellipse(ctx, 'rgba(143,211,247,0.3)', x, y, 6)
    ctx.fillStyle = '#e0f5ff'
    ctx.fillRect(x - 4, y - 1, 8, 2)
    ctx.fillRect(x - 1, y - 4, 2, 8)
    ctx.fillRect(x - 3, y - 3, 2, 2)
    ctx.fillRect(x + 1, y + 1, 2, 2)
  } else {
    ellipse(ctx, 'rgba(199,179,242,0.32)', x, y, 6)
    ellipse(ctx, '#c7b3f2', x - 1.5, y + 2, 3.5, 2.8)
    ctx.fillStyle = '#efe8ff'
    ctx.fillRect(x + 1, y - 6, 1.6, 8)
    ctx.fillRect(x + 1, y - 6, 4, 1.8)
  }
}

/** Osciloscopio del Eco: onda objetivo dorada y onda de Vanesa en claro. */
function drawDial(ctx: CanvasRenderingContext2D, dial: Dial, time: number): void {
  const left = (VIEW.w - ARENA.w) / 2
  const locked = Math.abs(dial.value - dial.target) < 0.045
  ctx.fillStyle = 'rgba(9,12,30,.95)'
  ctx.fillRect(left, VIEW.arenaTop, ARENA.w, 82)
  ctx.strokeStyle = 'rgba(170,145,235,0.14)'
  ctx.lineWidth = 0.75
  for (let gx = 22; gx < ARENA.w; gx += 22) {
    ctx.beginPath()
    ctx.moveTo(left + gx, VIEW.arenaTop)
    ctx.lineTo(left + gx, VIEW.arenaTop + 62)
    ctx.stroke()
  }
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
  wave(dial.value, locked ? '#7fcfc0' : '#f3f0ff', 1.8)
  ctx.strokeStyle = locked ? '#7fcfc0' : '#c7b3f2'
  ctx.lineWidth = 1.6
  ctx.strokeRect(left - 0.5, VIEW.arenaTop - 0.5, ARENA.w + 1, 83)
  ctx.fillStyle = '#4a5680'
  ctx.fillRect(left + 10, VIEW.arenaTop + 68, ARENA.w - 20, 3)
  ctx.fillStyle = locked ? '#7fcfc0' : '#f3f0ff'
  ctx.fillRect(left + 8 + dial.value * (ARENA.w - 20), VIEW.arenaTop + 63, 5, 13)
  ctx.fillStyle = '#7fcfc0'
  ctx.fillRect(left, VIEW.arenaTop + 79, ARENA.w * Math.min(1, dial.held), 3)
}
