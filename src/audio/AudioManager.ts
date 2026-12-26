import type * as ToneModule from 'tone'

type Tone = typeof ToneModule

/** Sonido procedural. Antes de `unlock()` todas las llamadas son silenciosas. */
class AudioManager {
  private tone: Tone | null = null
  private voice: ToneModule.Synth | null = null
  private loading: Promise<void> | null = null
  private lastVoice = 0

  /** Debe llamarse dentro de un gesto; repetirla no tiene efecto. */
  unlock(): Promise<void> {
    this.loading ??= this.load()
    return this.loading
  }

  private async load(): Promise<void> {
    try {
      const tone = await import('tone')
      await tone.start()
      this.voice = new tone.Synth({
        volume: -26, oscillator: { type: 'triangle' },
        envelope: { attack: 0.002, decay: 0.04, sustain: 0, release: 0.02 },
      }).toDestination()
      this.tone = tone
    } catch {
      // Sin audio el juego sigue; un gesto posterior puede reintentarlo.
      this.loading = null
    }
  }

  /** Tone.js ya desbloqueado, o null si aún no hay sonido. */
  get engine(): Tone | null {
    return this.tone
  }

  /** Destino de la música; null usa la salida general. */
  get musicOut(): ToneModule.ToneAudioNode | null {
    return null
  }

  /** Efecto corto; los timbres definitivos llegan con la mezcla completa. */
  effect(name: 'hit' | 'shield' | 'climate'): void {
    this.note(name === 'hit' ? 110 : name === 'shield' ? 330 : 660)
  }

  /** Nota breve de las melodías del cine. */
  note(pitch: number): void {
    this.voice?.triggerAttackRelease(pitch, 0.18, undefined, 1)
  }

  /** Sonido breve por letra. `pitch` distingue a cada personaje. */
  letter(pitch: number, code: number): void {
    if (!this.tone || !this.voice) return
    const now = this.tone.now()
    if (now - this.lastVoice < 0.055) return
    this.lastVoice = now
    this.voice.triggerAttackRelease(pitch * (1 + (code % 5) * 0.03), 0.03, now)
  }
}

export const audio = new AudioManager()
