import type { Loot } from '../store/gameStore'
import { ellipse } from './canvas'

/** Hallazgos del suelo: flotan un poco para distinguirse del decorado. */
export function drawPickup(ctx: CanvasRenderingContext2D, loot: Loot, x: number, y: number, time: number): void {
  const cx = Math.round(x)
  const cy = Math.round(y - 8 + Math.sin(time * 3 + x) * 2)
  const box = (color: string, dx: number, dy: number, w: number, h: number) => {
    ctx.fillStyle = color
    ctx.fillRect(cx + dx, cy + dy, w, h)
  }
  ellipse(ctx, 'rgba(6,10,24,.4)', cx, y + 3, 7, 3)
  if (loot.type === 'mamoncillo') {
    box('#6b4a35', -1, -10, 2, 5)
    for (const [dx, dy] of [[-4, -2], [4, -2], [0, 3]] as const) {
      ellipse(ctx, '#55783f', cx + dx, cy + dy, 5)
      ellipse(ctx, '#a9c86a', cx + dx - 1, cy + dy - 1, 3)
    }
  } else if (loot.type === 'fragment') {
    ctx.save()
    ctx.translate(cx, cy - 2)
    ctx.rotate(Math.sin(time * 1.4) * 0.25)
    for (const [color, r] of [['#f4c66a', 11], ['#fff4d0', 6]] as const) {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(0, -r)
      ctx.lineTo(r * 0.55, 0)
      ctx.lineTo(0, r)
      ctx.lineTo(-r * 0.55, 0)
      ctx.fill()
    }
    ctx.restore()
  } else if (loot.id === 'cafe') {
    box('#f3f0ff', -6, -3, 11, 9)
    box('#5a3426', -5, -3, 9, 2)
    box('#f3f0ff', 5, -1, 3, 5)
    box('#b9c3e2', -2, -9, 1, 4)
    box('#b9c3e2', 2, -8, 1, 3)
  } else if (loot.id === 'helado') {
    box('#c98f55', -3, 1, 7, 4)
    box('#93613b', -1, 5, 3, 4)
    ellipse(ctx, '#e59a8b', cx - 2, cy - 2, 5)
    ellipse(ctx, '#f7e3b5', cx + 3, cy - 4, 4)
  } else if (loot.id === 'pasta') {
    ellipse(ctx, '#f3f0ff', cx, cy + 3, 10, 5)
    ellipse(ctx, '#f4c66a', cx, cy + 1, 7, 3)
    ellipse(ctx, '#c9584f', cx, cy - 1, 3, 2)
  } else if (loot.id === 'pasiflora') {
    box('#27304f', -2, -9, 5, 5)
    box('#7a5aa6', -4, -4, 9, 11)
    box('#e8dcff', -2, 0, 5, 4)
  } else {
    box('#97403f', -2, -9, 5, 4)
    box('#c9584f', -6, -5, 13, 13)
    box('#e59a8b', -4, -2, 9, 1)
    box('#e59a8b', -4, 2, 9, 1)
  }
}
