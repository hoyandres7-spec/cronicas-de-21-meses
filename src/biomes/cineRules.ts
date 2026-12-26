import { audio } from '../audio/AudioManager'
import { lore } from '../data/lore'
import { ellipse } from '../engine/canvas'
import type { Light } from '../engine/Lighting'
import { TILE } from '../engine/TileMap'
import type { Drawable } from '../engine/TileRenderer'
import { useGameStore } from '../store/gameStore'
import { type Melody, MELODIES, SEATS } from './cine'
import type { BiomeRules, RuleContext } from './rules'

/** Segundos para llegar a la siguiente nota antes de que la melodía se apague. */
export const NOTE_SECONDS = 4.5
const NOTE_COLORS = ['#f4c66a', '#e59a8b', '#9fd8c8', '#c7b3f2'] as const

/** Rastros de notas: hay que tocarlas en orden, sin perder el ritmo. */
export class CineRules implements BiomeRules {
  private readonly context: RuleContext
  private time = 0
  private readonly progress = new Map<string, number>()
  private left = 0

  constructor(context: RuleContext) {
    this.context = context
  }

  private pending(): Melody[] {
    const { decisions } = useGameStore.getState().progress
    return MELODIES.filter((m) => !(m.key in decisions))
  }

  update(dt: number): void {
    this.time += dt
    this.left = Math.max(0, this.left - dt)
    const { x, y } = this.context.player.feet
    for (const melody of this.pending()) {
      const step = this.progress.get(melody.key) ?? 0
      if (step > 0 && this.left === 0) {
        this.progress.set(melody.key, 0)
        useGameStore.getState().notify(lore.ui.melodyLost)
        continue
      }
      const note = melody.notes[step]
      if (!note || Math.hypot((note.x + 0.5) * TILE - x, (note.y + 0.6) * TILE - y) > 22) continue
      this.left = NOTE_SECONDS
      this.progress.set(melody.key, step + 1)
      audio.note(note.pitch)
      this.context.particles.emit('glint', (note.x + 0.5) * TILE, note.y * TILE, 10)
      if (step + 1 < melody.notes.length) continue
      const store = useGameStore.getState()
      store.decide(melody.key, 'si')
      store.notify(lore.ui.melodyDone)
      this.context.shake(3, 0.4)
    }
  }

  drawGround(ctx: CanvasRenderingContext2D): void {
    // Haces de los proyectores.
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const object of this.context.map.data.objects) {
      if (object.kind !== 'projector') continue
      const x = (object.x + 0.5) * TILE
      const y = object.y * TILE
      const angle = -Math.PI / 2 + Math.sin(this.time * 0.3 + object.x) * 0.5
      const beam = ctx.createRadialGradient(x, y, 0, x, y, 220)
      beam.addColorStop(0, 'rgba(255,236,190,.3)')
      beam.addColorStop(1, 'rgba(255,236,190,0)')
      ctx.fillStyle = beam
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.arc(x, y, 220, angle - 0.16, angle + 0.16)
      ctx.fill()
    }
    ctx.restore()
  }

  drawables(): Drawable[] {
    const seats = SEATS.map(({ x, y }, i): Drawable => ({
      feet: 0,
      draw: (ctx) => drawSeat(ctx, (x + 0.5) * TILE, y * TILE + Math.sin(this.time * 0.8 + i) * 6),
    }))
    return seats.concat(this.pending().flatMap((melody, m) => {
      const step = this.progress.get(melody.key) ?? 0
      return melody.notes.slice(step).map((note, i): Drawable => {
        const x = Math.round((note.x + 0.5) * TILE)
        const y = Math.round((note.y + 0.5) * TILE + Math.sin(this.time * 3 + note.x) * 3)
        return { feet: (note.y + 0.7) * TILE, draw: (ctx) => this.drawNote(ctx, x, y, i, NOTE_COLORS[(m + step + i) % 4] ?? '#f4c66a') }
      })
    }))
  }

  lights(): Light[] {
    return this.pending().flatMap((melody) => {
      const step = this.progress.get(melody.key) ?? 0
      return melody.notes.slice(step).map((note, i): Light => ({
        x: (note.x + 0.5) * TILE, y: (note.y + 0.3) * TILE, radius: i === 0 ? 58 : 26,
        tint: '255,214,130', intensity: i === 0 ? 0.95 : 0.55, glow: 0.12,
      }))
    })
  }

  private drawNote(ctx: CanvasRenderingContext2D, x: number, y: number, order: number, color: string): void {
    ctx.save()
    ctx.globalAlpha = order === 0 ? 1 : 0.55
    if (order === 0) {
      ctx.strokeStyle = color
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.ellipse(x, y + 8, 14 + Math.sin(this.time * 5) * 3, 6, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ellipse(ctx, color, x - 3, y, 5, 4)
    ctx.fillStyle = color
    ctx.fillRect(x, y - 16, 2, 16)
    ctx.fillRect(x + 2, y - 16, 5, 3)
    ctx.fillRect(x + 5, y - 13, 2, 4)
    ctx.restore()
  }
}

function drawSeat(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = '#7a2a3d'
  ctx.fillRect(x - 11, y - 22, 22, 18)
  ctx.fillStyle = '#a53d4f'
  ctx.fillRect(x - 9, y - 20, 18, 12)
  ctx.fillRect(x - 12, y - 6, 24, 7)
  ctx.fillStyle = '#d9a35f'
  ctx.fillRect(x - 14, y - 10, 4, 12)
  ctx.fillRect(x + 10, y - 10, 4, 12)
}
