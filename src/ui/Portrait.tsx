import type { Mood } from '../dialogue/schema'

const MOUTH: Record<Mood, string> = {
  feliz: 'M39 65q9 9 18 0', sorprendida: 'M45 65q3-5 6 0q-3 7-6 0', bromista: 'M40 65q10 6 17-3',
  pensativa: 'M42 67h11', emotiva: 'M41 65q7 6 14 0',
}
const BROW: Record<Mood, [string, string]> = {
  feliz: ['M33 42q5-3 9 0', 'M54 42q5-3 9 0'], sorprendida: ['M33 38q5-4 9 0', 'M54 38q5-4 9 0'],
  bromista: ['M33 43h9', 'M54 38q5-3 9 1'], pensativa: ['M33 41l9 2', 'M54 43l9-2'],
  emotiva: ['M33 43l9-4', 'M54 39l9 4'],
}

function Eyes({ mood, color }: { mood: Mood; color: string }) {
  if (mood === 'feliz') return <path d="M34 50q4-5 8 0M54 50q4-5 8 0" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
  const ry = mood === 'sorprendida' ? 5.5 : mood === 'pensativa' ? 2.6 : 4
  return (
    <g fill={color}>
      <ellipse cx="38" cy="50" rx="3.2" ry={ry} />
      <ellipse cx="58" cy="50" rx="3.2" ry={mood === 'bromista' ? 1.6 : ry} />
      {mood === 'emotiva' && <path d="M63 54q4 6 0 8q-4-2 0-8" fill="#9fd0f0" />}
    </g>
  )
}

/** Retrato dibujado; `speaker` desconocido usa la figura de luz. */
export function Portrait({ speaker, mood }: { speaker: string; mood: Mood }) {
  const face = (color: string) => (
    <>
      <path d={BROW[mood][0]} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
      <path d={BROW[mood][1]} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
      <Eyes mood={mood} color={color} />
    </>
  )
  return (
    <svg viewBox="0 0 96 96" aria-hidden="true" className="size-24 shrink-0 sm:size-32">
      <rect width="96" height="96" rx="8" fill="#27304f" />
      {speaker === 'vanesa' ? (
        <>
          <path d="M20 90q-9-14-2-28q-6-16 4-28q4-24 27-25q24 1 27 25q9 13 3 27q7 14-2 29z" fill="#2f1d1c" />
          <path d="M8 96q4-21 28-22h24q24 1 28 22z" fill="#1c1e2b" />
          <path d="M36 74l12 16l12-16l-5-8h-14z" fill="#d9a184" />
          <path d="M34 73l14 23M62 73l-14 23" stroke="#555b75" strokeWidth="3" />
          <path d="M29 42q0-20 19-20t19 20q1 33-19 37q-20-4-19-37" fill="#e9b697" />
          <path d="M27 48q-1-29 21-31q23 2 21 31q-5-9-9-19q-15 1-23 3q-5 7-10 16" fill="#3d2522" />
          <path d="M22 50q7 7 2 15t3 18M74 50q-7 7-2 15t-3 18M40 14q-13 5-16 20" fill="none" stroke="#5c3830" strokeWidth="2.4" />
          {face('#2a1719')}
          <path d="M48 52l-2 8h4" fill="none" stroke="#c58a70" strokeWidth="1.8" />
          <path d={MOUTH[mood]} fill={mood === 'sorprendida' ? '#a63e45' : 'none'} stroke="#a63e45" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : speaker === 'frutera' ? (
        <>
          <path d="M10 96q4-24 38-24t38 24z" fill="#3f8f7a" />
          <path d="M34 74h28v22h-28z" fill="#fff4d0" />
          <path d="M27 46q0-24 21-24t21 24q0 30-21 32q-21-2-21-32" fill="#a8694c" />
          <path d="M22 44q2-28 26-29q24 1 26 29q-9-10-14-15q-14 3-26 0q-7 6-12 15" fill="#d8d2dc" />
          <circle cx="62" cy="17" r="7" fill="#e8574f" />
          {face('#2a1719')}
          <path d={MOUTH[mood]} fill="none" stroke="#7a2f33" strokeWidth="2.8" strokeLinecap="round" />
        </>
      ) : speaker === 'proyector' ? (
        <>
          <path d="M66 50l30-26v52z" fill="#fff0c2" opacity=".25" />
          <circle cx="32" cy="24" r="16" fill="#5c5474" /><circle cx="60" cy="24" r="16" fill="#5c5474" />
          <circle cx="32" cy="24" r="6" fill="#c9bfdc" /><circle cx="60" cy="24" r="6" fill="#c9bfdc" />
          <rect x="20" y="34" width="56" height="42" rx="6" fill="#857a9c" />
          <path d="M34 76l-8 20M62 76l8 20" stroke="#5c5474" strokeWidth="6" />
          {face('#241a33')}
          <path d={MOUTH[mood]} fill="none" stroke="#241a33" strokeWidth="2.8" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="48" cy="52" r="40" fill="#f4c66a" opacity=".16" />
          <path d="M48 8q5 16 18 26q13 12 10 29q-4 22-28 23q-24-1-28-23q-2-15 10-26q12-10 18-29" fill="#ee9a55" />
          <path d="M48 24q4 11 13 18q9 9 7 21q-3 15-20 16q-17-1-20-16q-1-11 8-19q9-8 12-20" fill="#ffe0a0" />
          {face('#5a2c2a')}
          <path d={MOUTH[mood]} fill="none" stroke="#5a2c2a" strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
    </svg>
  )
}
