import { Volume2, VolumeX } from 'lucide-react'
import { lore } from '../data/lore'
import { useSoundStore } from '../store/soundStore'

/** Silencio y volumen maestro; se usa en el HUD y en la pausa. */
export function SoundControl({ wide = false }: { wide?: boolean }) {
  const { volume, muted, setVolume, toggleMute } = useSoundStore()
  const label = muted ? lore.ui.unmute : lore.ui.mute
  return (
    <div className={`flex items-center gap-2 rounded-md bg-night/70 ${wide ? '' : 'pr-3 max-sm:pr-0'}`}>
      <button type="button" className="hud-button bg-transparent" aria-pressed={muted} aria-label={label} title={label} onClick={toggleMute}>
        {muted ? <VolumeX aria-hidden="true" size={20} /> : <Volume2 aria-hidden="true" size={20} />}
      </button>
      <input
        type="range" min="0" max="1" step="0.05" value={muted ? 0 : volume} aria-label={lore.ui.volume}
        onChange={(e) => setVolume(Number(e.target.value))}
        // El foco vuelve al juego para que las flechas sigan moviendo a Vanesa.
        onPointerUp={(e) => { if (!wide) e.currentTarget.blur() }}
        className={`accent-gold ${wide ? 'h-11 flex-1' : 'w-20 max-sm:hidden'}`}
      />
    </div>
  )
}
