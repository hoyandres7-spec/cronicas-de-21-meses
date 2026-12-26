import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useState } from 'react'
import type { Mood } from '../dialogue/schema'

interface FrameTheme {
  bgTop: string
  bgBottom: string
  glow: string
  border: string
  accent: string
}

const MOOD_FRAMES: Record<Mood, FrameTheme> = {
  feliz: { bgTop: '#423154', bgBottom: '#22213d', glow: '#f4c66a', border: '#f4c66a', accent: '#fff0bf' },
  sorprendida: { bgTop: '#2c4166', bgBottom: '#18213a', glow: '#a9dcf7', border: '#d9f0ff', accent: '#fff3c4' },
  bromista: { bgTop: '#3e2954', bgBottom: '#1c2b45', glow: '#e59a8b', border: '#e8a290', accent: '#ffd98f' },
  pensativa: { bgTop: '#202e47', bgBottom: '#121a2f', glow: '#8ea4cc', border: '#8ea4cc', accent: '#dbe6ff' },
  emotiva: { bgTop: '#3c2442', bgBottom: '#19172f', glow: '#e8b4ae', border: '#e8c7be', accent: '#fff0ea' },
}

const MOUTH: Record<Mood, string> = {
  feliz: 'M39 64q9 10 18 0',
  sorprendida: 'M45 64q3-5 6 0q-3 7-6 0',
  bromista: 'M40 64q10 6 17-3',
  pensativa: 'M42 66h11',
  emotiva: 'M41 65q7 5 14 0',
}

const BROW: Record<Mood, [string, string]> = {
  feliz: ['M33 41q5-4 9-1', 'M54 40q5-3 9 1'],
  sorprendida: ['M33 36q5-5 9-1', 'M54 35q5-4 9 1'],
  bromista: ['M33 42h9', 'M54 37q5-4 9 1'],
  pensativa: ['M33 41l9 2', 'M54 43l9-2'],
  emotiva: ['M33 42l9-4', 'M54 38l9 4'],
}

const VANESA_BROWS: Record<Mood, [string, string]> = {
  feliz: ['M31 41q6-5 12-1', 'M53 40q6-4 12 1'],
  sorprendida: ['M31 36q6-6 12-1', 'M53 35q6-5 12 1'],
  bromista: ['M31 42q6-2 12 0', 'M53 37q6-5 12 1'],
  pensativa: ['M31 41q6-3 12 1', 'M53 41q6-3 12-1'],
  emotiva: ['M31 42q6-6 12-3', 'M53 39q6 3 12 3'],
}

function useAutoBlink(speaker: string, enabled: boolean): boolean {
  const [blinking, setBlinking] = useState(false)
  useEffect(() => {
    if (!enabled) return
    const offset = (speaker.charCodeAt(0) || 0) % 5
    const period = 3400 + offset * 220
    let closeTimer = 0
    const interval = window.setInterval(() => {
      setBlinking(true)
      closeTimer = window.setTimeout(() => setBlinking(false), 140)
    }, period)
    return () => {
      window.clearInterval(interval)
      window.clearTimeout(closeTimer)
    }
  }, [speaker, enabled])
  return enabled && blinking
}

function useTalkStep(enabled: boolean): boolean {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!enabled) return
    const timer = window.setInterval(() => setOpen((prev) => !prev), 135)
    return () => window.clearInterval(timer)
  }, [enabled])
  return enabled && open
}

function MoodDecor({ mood, accent }: { mood: Mood; accent: string }) {
  if (mood === 'feliz') {
    return (
      <g fill={accent} opacity=".78">
        <path d="M14 16l1.4 3.6L19 21l-3.6 1.4L14 26l-1.4-3.6L9 21l3.6-1.4z" />
        <path d="M81 14l1 2.5L84.5 17.5L82 18.5L81 21l-1-2.5L77.5 17.5L80 16.5z" />
        <circle cx="78" cy="30" r="1.4" />
        <circle cx="17" cy="34" r="1.2" />
      </g>
    )
  }
  if (mood === 'sorprendida') {
    return (
      <g stroke={accent} strokeWidth="1.5" strokeLinecap="round" opacity=".68">
        <path d="M10 12l6 6M86 12l-6 6M14 24l-5 1M82 24l5 1M24 8l2 5M72 8l-2 5" />
      </g>
    )
  }
  if (mood === 'bromista') {
    return (
      <g fill={accent} opacity=".75">
        <path d="M16 14l3 3l-3 3l-3-3zM80 20l2.4 2.4l-2.4 2.4l-2.4-2.4z" />
        <circle cx="74" cy="12" r="1.5" />
      </g>
    )
  }
  if (mood === 'pensativa') {
    return (
      <g opacity=".65">
        <path d="M80 12a6 6 0 1 0 5 9a5 5 0 1 1-5-9z" fill={accent} />
        <path d="M12 20h10M10 26h6" stroke={accent} strokeWidth="1.2" strokeLinecap="round" opacity=".55" />
      </g>
    )
  }
  return (
    <g fill={accent} opacity=".7">
      <circle cx="15" cy="18" r="1.8" />
      <circle cx="80" cy="16" r="1.5" />
      <circle cx="75" cy="32" r="1.2" />
      <circle cx="20" cy="35" r="1.1" />
      <path d="M15 24q2.5 3.8 0 5.5q-2.5-1.7 0-5.5z" fill="#b8ddf5" opacity=".75" />
    </g>
  )
}

function Eyes({ mood, color, blink }: { mood: Mood; color: string; blink: boolean }) {
  if (mood === 'feliz') {
    return <path d="M34 49q4-5 8 0M54 49q4-5 8 0" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
  }
  if (blink) {
    return <path d="M34 50q4 2.5 8 0M54 50q4 2.5 8 0" fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" />
  }
  const ry = mood === 'sorprendida' ? 5.2 : mood === 'pensativa' ? 2.8 : 4
  const gx = mood === 'pensativa' ? 1.1 : 0
  return (
    <g fill={color}>
      <ellipse cx="38" cy="49" rx="3.2" ry={ry} />
      <ellipse cx="58" cy="49" rx="3.2" ry={mood === 'bromista' ? 1.6 : ry} />
      <circle cx={37.2 + gx} cy={47.8} r="1" fill="#fff7eb" opacity=".88" />
      <circle cx={57.2 + gx} cy={47.8} r="1" fill="#fff7eb" opacity=".88" />
      {mood === 'emotiva' && <path d="M63 53q3.5 5 0 7.5q-3.5-2.5 0-7.5z" fill="#9fd0f0" />}
    </g>
  )
}

function VanesaPortrait({ mood, blink, talkOpen }: { mood: Mood; blink: boolean; talkOpen: boolean }) {
  const gx = mood === 'pensativa' ? 1.1 : 0
  return (
    <>
      {/* Melena larga rizada castaño-cobriza detrás de hombros */}
      <path
        d="M17 95q-8-11-3-21q-7-10-1-21q-5-12 3-22q5-20 32-21q27 1 32 21q8 10 3 22q6 11-1 21q5 10-3 21z"
        fill="#2e1612"
      />
      <path
        d="M21 94q-6-10-1-20q-5-9 1-19M27 95q-4-8 0-16q-3-8 1-14M75 94q6-10 1-20q5-9-1-19M69 95q4-8 0-16q3-8-1-14"
        fill="none"
        stroke="#7a3b24"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Chaqueta negra de cuero */}
      <path d="M8 96q5-21 29-22h22q24 1 29 22z" fill="#161922" />
      <path d="M35 73l13 19l13-19l-5-7h-16z" fill="#e8bfa4" />
      <path d="M35 73l13 19l13-19l3 5l-12 18h-8l-12-18z" fill="#282d3c" />
      <path d="M34 73l-7 4l13 19M62 73l7 4l-13 19M18 82q6-5 12-5M78 82q-6-5-12-5" fill="none" stroke="#525970" strokeWidth="2.2" strokeLinecap="round" />
      {/* Cadenita dorada fina y dije */}
      <path d="M40 73q8 10 16 0" fill="none" stroke="#f0c464" strokeWidth="1.2" />
      <circle cx="48" cy="79.5" r="1.5" fill="#ffebae" />
      {/* Cuello y rostro ovalado cálido */}
      <rect x="42" y="64" width="12" height="12" rx="4" fill="#c69075" />
      <path d="M30 43q0-20 18-20t18 20q1 28-18 32q-19-4-18-32" fill="#e8bfa4" />
      <ellipse cx="36" cy="54" rx="5.5" ry="2.8" fill="#cd6660" opacity={mood === 'feliz' || mood === 'emotiva' ? '.36' : '.26'} />
      <ellipse cx="60" cy="54" rx="5.5" ry="2.8" fill="#cd6660" opacity={mood === 'feliz' || mood === 'emotiva' ? '.36' : '.26'} />
      <path d="M34 62q7 9 14 11q7-2 14-11q-6 12-14 13q-8-1-14-13" fill="#c69075" opacity=".32" />
      {/* Cabello con raya al medio y cortinas rizadas */}
      <path
        d="M48 13q-17 0-23 18q-5 12-1 24q-2 9-4 17q5-3 7-13q3-10 3-20q3-13 18-20zM48 13q17 0 23 18q5 12 1 24q2 9 4 17q-5-3-7-13q-3-10-3-20q-3-13-18-20z"
        fill="#4d251b"
      />
      <path d="M45 14q3-1.5 6 0l1 6q-4-2.5-8 0z" fill="#4d251b" />
      <path d="M48 14v8" stroke="#2e1612" strokeWidth="1.2" strokeLinecap="round" />
      <path
        d="M45 18q-9 4-14 16q-3 10-1 20q-3 9 0 17M51 18q9 4 14 16q3 10 1 20q3 9 0 17"
        fill="none"
        stroke="#a95835"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Cejas finas y arqueadas */}
      <path d={VANESA_BROWS[mood][0]} fill="none" stroke="#3b1d17" strokeWidth="1.8" strokeLinecap="round" />
      <path d={VANESA_BROWS[mood][1]} fill="none" stroke="#3b1d17" strokeWidth="1.8" strokeLinecap="round" />
      {/* Ojos almendrados con delineado fino alado y parpadeo */}
      {mood === 'feliz' ? (
        <path d="M31.5 48l2.5 1.2q4.5-4.5 9.5 0M52.5 49.2q5-4.5 9.5 0l2.5-1.2" fill="none" stroke="#1c1213" strokeWidth="2.1" strokeLinecap="round" />
      ) : blink ? (
        <g fill="none" stroke="#1c1213" strokeWidth="2" strokeLinecap="round">
          <path d="M30.5 47.2l2.5 1.5q5.5 2.6 11 0.2" />
          <path d="M52 48.9q5.5 2.4 11-0.2l2.5-1.5" />
          {mood === 'emotiva' && <path d="M62 53q3.5 5 0 7q-3.5-2 0-7z" fill="#9fd0f0" stroke="none" />}
        </g>
      ) : (
        <g>
          <path d="M32.5 48.5q5.5-5.5 11.5-0.5q-5.5 5-11.5 0.5zM52 48q6-5 11.5 0.5q-6 4.5-11.5-0.5z" fill="#f9f2ee" />
          <ellipse cx={38.5 + gx} cy="48.5" rx="2.7" ry={mood === 'sorprendida' ? 3.4 : mood === 'pensativa' ? 2 : 2.7} fill="#4f2d23" />
          <ellipse cx={57.5 + gx} cy="48.5" rx="2.7" ry={mood === 'bromista' ? 1.6 : mood === 'sorprendida' ? 3.4 : mood === 'pensativa' ? 2 : 2.7} fill="#4f2d23" />
          <circle cx={38.5 + gx} cy="48.5" r="1.4" fill="#1c1213" />
          <circle cx={57.5 + gx} cy="48.5" r="1.4" fill="#1c1213" />
          <circle cx={37.6 + gx} cy="47.4" r="0.9" fill="#fff7eb" />
          <circle cx={56.6 + gx} cy="47.4" r="0.9" fill="#fff7eb" />
          <path d="M30.5 46.8l2.5 1.8q5.5-5.4 11-0.6M52 48q5.5-4.8 11 0.6l2.5-1.8" fill="none" stroke="#1c1213" strokeWidth="1.9" strokeLinecap="round" />
          {mood === 'emotiva' && <path d="M62 53q3.5 5 0 7q-3.5-2 0-7z" fill="#9fd0f0" />}
        </g>
      )}
      {/* Nariz refinada */}
      <path d="M48 51.2l-1.1 6.5q1.1 1 2.4 0" fill="none" stroke="#c0866b" strokeWidth="1.45" strokeLinecap="round" />
      {/* Labios rojo ladrillo definidos con ligero movimiento al hablar */}
      {talkOpen && mood !== 'sorprendida' ? (
        <path d="M43 63.5q2.5-1.4 5-0.4q2.5-1 5 0.4q-2 5.4-5 5.4q-3 0-5-5.4z" fill="#a82f2d" stroke="#7f1f21" strokeWidth="0.9" />
      ) : mood === 'sorprendida' ? (
        <ellipse cx="48" cy="64" rx="4.2" ry={talkOpen ? 3.8 : 3.2} fill="#a82f2d" stroke="#7f1f21" strokeWidth="1" />
      ) : mood === 'pensativa' ? (
        <path d="M42.5 64.2q3-1.4 5.5-0.4q2.5-1 5.5 0.4q-2.8 2.8-5.5 2.8q-2.7 0-5.5-2.8z" fill="#a82f2d" />
      ) : mood === 'feliz' ? (
        <path d="M40.5 63q3.8 0.5 7.5 1.5q3.7-1 7.5-1.5q-3.3 6.2-7.5 6.2q-4.2 0-7.5-6.2z" fill="#a82f2d" />
      ) : mood === 'bromista' ? (
        <path d="M41.5 64.5q3-1.5 6.5-0.4q4.5-0.8 7.5-2.4q-3 5.5-7.2 5.3q-4-0.1-6.8-2.5z" fill="#a82f2d" />
      ) : (
        <path d="M42 64q3-1.8 6-0.5q3-1.3 6 0.5q-2.8 3.6-6 3.6q-3.2 0-6-3.6z" fill="#a82f2d" />
      )}
      <path d="M45.5 65.5q2.5 0.8 5 0" fill="none" stroke="#d15c56" strokeWidth="1.1" strokeLinecap="round" opacity=".8" />
    </>
  )
}

function SpeakerMouth({ mood, color, talkOpen, strokeW = 2.8 }: { mood: Mood; color: string; talkOpen: boolean; strokeW?: number }) {
  if (talkOpen && mood !== 'sorprendida') {
    return <ellipse cx="48" cy="65" rx="5.2" ry="3.4" fill={color} opacity=".92" />
  }
  return (
    <path
      d={MOUTH[mood]}
      fill={mood === 'sorprendida' ? color : 'none'}
      stroke={color}
      strokeWidth={strokeW}
      strokeLinecap="round"
    />
  )
}

/**
 * Retrato estilizado e interactivo con parpadeo automático, ligero movimiento
 * al hablar y marcos acordes al tono emocional. `speaker` desconocido usa a Lumbre.
 */
export function Portrait({ speaker, mood, talking = true }: { speaker: string; mood: Mood; talking?: boolean }) {
  const uid = useId().replace(/:/g, '')
  const reduced = useReducedMotion() === true
  const blink = useAutoBlink(speaker, !reduced)
  const talkOpen = useTalkStep(talking && !reduced)
  const frame = MOOD_FRAMES[mood]

  const face = (color: string) => (
    <>
      <path d={BROW[mood][0]} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
      <path d={BROW[mood][1]} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
      <Eyes mood={mood} color={color} blink={blink} />
    </>
  )

  return (
    <motion.div
      className="relative size-24 shrink-0 overflow-hidden rounded-xl shadow-md sm:size-32"
      style={{
        border: `2px solid ${frame.border}`,
        boxShadow: `0 0 18px ${frame.glow}38, inset 0 0 12px ${frame.glow}26`,
      }}
      animate={reduced ? undefined : talking ? { y: [0, -1.6, 0] } : { y: [0, -0.6, 0] }}
      transition={reduced ? undefined : { duration: talking ? 0.52 : 2.8, repeat: Infinity, ease: 'easeInOut' }}
    >
      <svg viewBox="0 0 96 96" aria-hidden="true" className="block size-full">
        <defs>
          <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={frame.bgTop} />
            <stop offset="100%" stopColor={frame.bgBottom} />
          </linearGradient>
          <radialGradient id={`gl-${uid}`} cx="0.5" cy="0.45" r="0.55">
            <stop offset="0%" stopColor={frame.glow} stopOpacity="0.34" />
            <stop offset="100%" stopColor={frame.glow} stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="96" height="96" fill={`url(#bg-${uid})`} />
        <rect width="96" height="96" fill={`url(#gl-${uid})`} />
        <MoodDecor mood={mood} accent={frame.accent} />

        {speaker === 'vanesa' ? (
          <VanesaPortrait mood={mood} blink={blink} talkOpen={talkOpen} />
        ) : speaker === 'frutera' ? (
          <>
            <path d="M10 96q4-24 38-24t38 24z" fill="#327c69" />
            <path d="M16 96q6-18 32-18t32 18z" fill="#3f8f7a" />
            <path d="M33 74h30v22h-30z" fill="#fff4d0" />
            <path d="M33 74q15 10 30 0" fill="none" stroke="#d9c6a0" strokeWidth="2" />
            <path d="M27 46q0-24 21-24t21 24q0 30-21 32q-21-2-21-32" fill="#a8694c" />
            <ellipse cx="34" cy="54" rx="4.5" ry="2.4" fill="#d97b6d" opacity=".32" />
            <ellipse cx="62" cy="54" rx="4.5" ry="2.4" fill="#d97b6d" opacity=".32" />
            <path d="M22 44q2-28 26-29q24 1 26 29q-9-10-14-15q-14 3-26 0q-7 6-12 15" fill="#dcd6e2" />
            <path d="M30 22q18-6 36 0" fill="none" stroke="#b9b0c4" strokeWidth="2" />
            {/* Flor tropical roja con centro dorado */}
            <circle cx="62" cy="17" r="7" fill="#e8574f" />
            <circle cx="62" cy="17" r="2.6" fill="#ffd98f" />
            {face('#2a1719')}
            <SpeakerMouth mood={mood} color="#7a2f33" talkOpen={talkOpen} />
          </>
        ) : speaker === 'proyector' ? (
          <>
            <path d="M66 50l30-26v52z" fill="#fff0c2" opacity={talkOpen ? '.34' : '.22'} />
            <circle cx="32" cy="24" r="16" fill="#4f4766" />
            <circle cx="60" cy="24" r="16" fill="#4f4766" />
            <circle cx="32" cy="24" r="12" fill="none" stroke="#857a9c" strokeWidth="2" strokeDasharray="6 4" />
            <circle cx="60" cy="24" r="12" fill="none" stroke="#857a9c" strokeWidth="2" strokeDasharray="6 4" />
            <circle cx="32" cy="24" r="5.5" fill="#d4cae8" />
            <circle cx="60" cy="24" r="5.5" fill="#d4cae8" />
            <rect x="20" y="34" width="56" height="42" rx="6" fill="#7c7094" />
            <rect x="23" y="37" width="50" height="36" rx="4" fill="#9085a8" />
            <path d="M34 76l-8 20M62 76l8 20" stroke="#4f4766" strokeWidth="6" strokeLinecap="round" />
            <circle cx="26" cy="40" r="1.4" fill="#d9d0eb" />
            <circle cx="70" cy="40" r="1.4" fill="#d9d0eb" />
            {face('#241a33')}
            <SpeakerMouth mood={mood} color="#241a33" talkOpen={talkOpen} />
          </>
        ) : (
          <>
            <circle cx="48" cy="52" r="40" fill="#f4c66a" opacity=".18" />
            <path d="M48 8q5 16 18 26q13 12 10 29q-4 22-28 23q-24-1-28-23q-2-15 10-26q12-10 18-29" fill="#e88a46" />
            <path d="M48 16q4 13 15 21q10 10 8 23q-4 18-23 19q-19-1-23-19q-2-13 8-22q11-9 15-22" fill="#f5b35d" />
            <path d="M48 26q4 10 12 16q8 9 6 19q-3 14-18 15q-15-1-18-15q-1-10 7-18q8-7 11-17" fill="#ffe6a8" />
            {face('#5a2c2a')}
            <SpeakerMouth mood={mood} color="#5a2c2a" talkOpen={talkOpen} strokeW={2.6} />
          </>
        )}

        {/* Marco interior sutil y adornos en esquinas */}
        <rect x="3" y="3" width="90" height="90" rx="6" fill="none" stroke={frame.accent} strokeWidth="0.9" opacity=".32" />
        <path
          d="M3 12V5a2 2 0 0 1 2-2h7M84 3h7a2 2 0 0 1 2 2v7M93 84v7a2 2 0 0 1-2 2h-7M12 93H5a2 2 0 0 1-2-2v-7"
          fill="none"
          stroke={frame.accent}
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity=".75"
        />
      </svg>
    </motion.div>
  )
}
