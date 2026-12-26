import { create } from 'zustand'
import { audio, type AudioRuntimeState } from '../audio/AudioManager'
import { DEFAULT_SOUND, readSound, type SoundSettings, writeSound } from '../audio/settings'

interface SoundStore extends SoundSettings {
  audioState: AudioRuntimeState
  setVolume: (volume: number) => void
  toggleMute: () => void
}

function initial(): SoundSettings {
  try {
    return readSound(window.localStorage)
  } catch {
    return DEFAULT_SOUND
  }
}

/** Preferencia del equipo, independiente de la partida. */
export const useSoundStore = create<SoundStore>()((set, get) => {
  const apply = (settings: SoundSettings) => {
    set(settings)
    audio.setVolume(settings.volume, settings.muted)
    try {
      writeSound(window.localStorage, settings)
    } catch {
      // Sin acceso a localStorage la preferencia no se guarda.
    }
  }
  const start = initial()
  audio.setVolume(start.volume, start.muted)
  audio.subscribeStatus((audioState) => set({ audioState }))
  return {
    ...start,
    audioState: audio.status,
    setVolume: (volume) => apply({ volume, muted: volume === 0 }),
    toggleMute: () => apply({ volume: get().volume || DEFAULT_SOUND.volume, muted: !get().muted }),
  }
})
