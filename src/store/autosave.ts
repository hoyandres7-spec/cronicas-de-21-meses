import type { Vec2 } from '../types/game'
import { useGameStore } from './gameStore'
import { writeSave } from './save'

const EVERY_SECONDS = 5

/** Guarda la partida cada pocos segundos, al salir y cuando cambia el progreso. */
export class Autosave {
  private elapsed = 0
  private readonly position: () => Vec2 | null
  private unsubscribe: (() => void) | null = null

  constructor(position: () => Vec2 | null) {
    this.position = position
  }

  attach(): void {
    window.addEventListener('pagehide', this.flush)
    this.unsubscribe = useGameStore.subscribe((now, before) => {
      const changed = now.progress !== before.progress && now.session === before.session
      const leaving = before.state !== 'MENU' && now.state === 'MENU'
      if (changed || leaving) this.save(leaving ? before.state : now.state)
    })
  }

  detach(): void {
    window.removeEventListener('pagehide', this.flush)
    this.unsubscribe?.()
    this.unsubscribe = null
  }

  /** Suma tiempo de juego; se llama solo mientras el mundo avanza. */
  tick(dt: number): void {
    this.elapsed += dt
    if (this.elapsed >= EVERY_SECONDS) this.flush()
  }

  readonly flush = (): void => this.save(useGameStore.getState().state)

  private save(state: string): void {
    if (state === 'MENU') return
    const { progress, setSaveFailed } = useGameStore.getState()
    // Se escribe en el propio objeto: posición y tiempo no deben redibujar React.
    const position = this.position()
    progress.position = position && { ...position }
    progress.playSeconds += this.elapsed
    this.elapsed = 0
    setSaveFailed(!writeSave(window.localStorage, progress))
  }
}
