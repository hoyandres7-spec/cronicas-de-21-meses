export const STEP = 1 / 60
export const MAX_DELTA = 0.05

/** Convierte tiempos de frame irregulares en pasos de física constantes. */
export class FixedStep {
  private accumulator = 0

  advance(rawDelta: number, step: (dt: number) => void): number {
    const delta = Math.min(Math.max(rawDelta, 0), MAX_DELTA)
    this.accumulator += delta
    // El epsilon evita perder un paso por error de coma flotante.
    while (this.accumulator >= STEP - 1e-9) {
      step(STEP)
      this.accumulator -= STEP
    }
    return delta
  }

  reset(): void {
    this.accumulator = 0
  }
}
