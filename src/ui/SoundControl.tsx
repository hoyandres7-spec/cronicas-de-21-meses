import { Volume2, VolumeX } from 'lucide-react'
import { audio, isBrowserAudioMuted } from '../audio/AudioManager'
import { lore } from '../data/lore'
import { useSoundStore } from '../store/soundStore'

/** Silencio y volumen maestro; se usa en el HUD y en la pausa. */
export function SoundControl({ wide = false }: { wide?: boolean }) {
  const { volume, muted, audioState, setVolume, toggleMute } = useSoundStore()
  const browserMuted = isBrowserAudioMuted(audioState, muted, volume)
  const label = browserMuted ? lore.ui.audioTapHint : muted ? lore.ui.unmute : lore.ui.mute
  const retryUnlock = () => void audio.unlock()

  return (
    <div className={`flex flex-col ${wide ? 'gap-1.5' : 'relative items-end'}`}>
      <div className={`flex items-center gap-1.5 rounded-xl border border-moon/12 bg-night/45 backdrop-blur-md ${wide ? 'w-full px-1' : 'pr-2.5 max-sm:pr-0'}`}>
        <button
          type="button"
          className="hud-button relative border-transparent bg-transparent backdrop-blur-none"
          aria-pressed={muted}
          aria-label={label}
          title={browserMuted ? lore.ui.audioBlockedHint : label}
          onClick={() => (browserMuted ? retryUnlock() : toggleMute())}
        >
          {muted ? <VolumeX aria-hidden="true" size={18} /> : <Volume2 aria-hidden="true" size={18} />}
          {browserMuted && (
            <span
              aria-hidden="true"
              className="absolute top-1.5 right-1.5 size-2 rounded-full bg-gold ring-2 ring-night animate-pulse"
            />
          )}
        </button>
        <input
          type="range" min="0" max="1" step="0.05" value={muted ? 0 : volume} aria-label={lore.ui.volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          // El foco vuelve al juego para que las flechas sigan moviendo a Vanesa.
          onPointerUp={(e) => { if (!wide) e.currentTarget.blur() }}
          className={`accent-gold ${wide ? 'h-11 flex-1' : 'w-20 max-sm:hidden'}`}
        />
      </div>
      {browserMuted && (
        <button
          type="button"
          role="status"
          aria-live="polite"
          onPointerDown={retryUnlock}
          onClick={retryUnlock}
          className={
            wide
              ? 'cursor-pointer rounded-md border border-gold/45 bg-gold/10 px-2.5 py-1.5 text-left text-xs text-gold transition-colors hover:bg-gold/20 focus-visible:outline-2 focus-visible:outline-gold'
              : 'absolute top-full right-0 mt-1 cursor-pointer whitespace-nowrap rounded-full border border-gold/55 bg-night/90 px-2.5 py-0.5 text-[11px] font-medium text-gold shadow-sm transition-colors hover:bg-gold/20 focus-visible:outline-2 focus-visible:outline-gold'
          }
        >
          {wide ? lore.ui.audioBlockedHint : lore.ui.audioTapHint}
        </button>
      )}
    </div>
  )
}
