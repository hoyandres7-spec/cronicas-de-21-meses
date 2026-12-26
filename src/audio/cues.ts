import { useGameStore } from '../store/gameStore'
import { ambienceFor } from './ambience'
import { audio, type EffectName } from './AudioManager'
import type { TrackId } from './music'

type State = ReturnType<typeof useGameStore.getState>

export function trackFor(state: Pick<State, 'state' | 'progress'>): TrackId {
  if (state.state === 'COMBAT') return 'combate'
  if (state.state === 'ENDING') return 'final'
  return state.state === 'MENU' ? 'campus' : state.progress.biome
}

const total = (inventory: Readonly<Record<string, number>>) => Object.values(inventory).reduce((sum, n) => sum + n, 0)
const gained = (now: State, before: State, prefix: string) =>
  Object.keys(now.progress.decisions).some((key) => key.startsWith(prefix) && !(key in before.progress.decisions))

/** Sonido que corresponde a un cambio de estado, del más importante al menor. */
export function cueFor(now: State, before: State): EffectName | null {
  if (now.session !== before.session) return null
  if (gained(now, before, 'jefe/')) return 'victory'
  if (now.progress.fragments.length > before.progress.fragments.length) return 'fragment'
  if (gained(now, before, 'acertijo/') || gained(now, before, 'melodia/') || gained(now, before, 'revelado/')) return 'solve'
  if (now.transit && !before.transit) return 'portal'
  if (now.climate && before.climate && now.climate !== before.climate) return 'climate'
  if (now.progress.mamoncillos > before.progress.mamoncillos || total(now.progress.inventory) > total(before.progress.inventory)) return 'item'
  return null
}

/** Conecta el estado del juego con el sonido; devuelve cómo desconectarlo. */
export function attachCues(): () => void {
  const start = useGameStore.getState()
  audio.setClimate(start.climate)
  audio.playTrack(trackFor(start))
  audio.playAmbience(ambienceFor(start.state, start.progress.biome, start.climate))
  return useGameStore.subscribe((now, before) => {
    audio.setClimate(now.climate)
    if (now.state !== 'EXPLORING' && before.state === 'EXPLORING') audio.setProximity(0)
    audio.playTrack(trackFor(now))
    audio.playAmbience(ambienceFor(now.state, now.progress.biome, now.climate))
    const cue = cueFor(now, before)
    if (cue) audio.effect(cue)
  })
}
