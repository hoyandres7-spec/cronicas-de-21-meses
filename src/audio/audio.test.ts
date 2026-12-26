import { beforeEach, describe, expect, it } from 'vitest'
import { useGameStore } from '../store/gameStore'
import {
  audio,
  EFFECTS,
  isAudioResponse,
  isBrowserAudioMuted,
  MASTER_BUS_CONFIG,
  needsAudioResume,
  normalizeAudioState,
  trackAudioUrl,
} from './AudioManager'
import { cueFor, trackFor } from './cues'
import {
  layerGainsFor,
  layerNotesAt,
  proximityFromDistance,
  REVERB_SEND,
  soundsAt,
  type TrackId,
  TRACKS,
} from './music'
import { DEFAULT_SOUND, readSound, writeSound } from './settings'

const ids = Object.keys(TRACKS) as TrackId[]
const melody = (id: TrackId) => Array.from({ length: TRACKS[id].steps * 8 }, (_, i) => soundsAt(TRACKS[id], i).lead)

describe('música', () => {
  it('cada pista tiene melodía propia, acordes y silencios', () => {
    for (const id of ids) {
      const notes = melody(id)
      const sung = notes.filter((n) => n !== null)
      expect(sung.length, id).toBeGreaterThan(notes.length * 0.2)
      expect(sung.length, id).toBeLessThan(notes.length)
      expect(new Set(sung).size, id).toBeGreaterThanOrEqual(3)
      expect(soundsAt(TRACKS[id], 0).chord).toEqual(TRACKS[id].chords[0])
    }
    expect(new Set(ids.map((id) => JSON.stringify(melody(id)))).size).toBe(ids.length)
  })

  it('el estado elige la pista', () => {
    const { progress } = useGameStore.getState()
    expect(trackFor({ state: 'EXPLORING', progress: { ...progress, biome: 'cine' } })).toBe('cine')
    expect(trackFor({ state: 'COMBAT', progress })).toBe('combate')
    expect(trackFor({ state: 'ENDING', progress })).toBe('final')
  })

  it('define un bus maestro equilibrado y reverb espacial por bioma', () => {
    expect(MASTER_BUS_CONFIG.compressor.ratio).toBeGreaterThan(1)
    expect(MASTER_BUS_CONFIG.compressor.ratio).toBeLessThan(6)
    expect(MASTER_BUS_CONFIG.limiterThreshold).toBeLessThan(0)
    expect(MASTER_BUS_CONFIG.reverb.decay).toBeGreaterThan(1)
    expect(MASTER_BUS_CONFIG.rhythmReverbSend).toBeLessThan(REVERB_SEND.campus.music)
    for (const id of ids) {
      expect(REVERB_SEND[id].music).toBeGreaterThan(0)
      expect(REVERB_SEND[id].fx).toBeGreaterThan(0)
    }
    expect(REVERB_SEND.santuario.music).toBeGreaterThan(REVERB_SEND.combate.music)
    expect(REVERB_SEND.final.music).toBeGreaterThan(REVERB_SEND.fruteria.music)
  })

  it('genera capas dinámicas válidas para cada pista y crossfades limpios', () => {
    for (const id of ids) {
      const track = TRACKS[id]
      const steps = Array.from({ length: track.steps * 4 }, (_, i) => layerNotesAt(track, i))
      expect(steps.some((s) => s.harmony !== null), `${id} harmony`).toBe(true)
      expect(steps.some((s) => s.pulseKick), `${id} pulseKick`).toBe(true)
      expect(steps.some((s) => s.pulseHat), `${id} pulseHat`).toBe(true)
      expect(steps.some((s) => s.warmthChord !== null && s.warmthNote !== null), `${id} warmth`).toBe(true)
      expect(steps.some((s) => s.frostNote !== null), `${id} frost`).toBe(true)
    }

    // Proximidad a objetivos escala suavemente armonía y pulso en zonas de exploración.
    const far = layerGainsFor('campus', { proximity: 0, climate: null })
    const mid = layerGainsFor('campus', { proximity: 0.5, climate: null })
    const near = layerGainsFor('campus', { proximity: 1, climate: null })
    expect(far.harmony).toBe(0)
    expect(far.pulse).toBe(0)
    expect(mid.harmony).toBeGreaterThan(far.harmony)
    expect(near.harmony).toBeGreaterThan(mid.harmony)
    expect(near.pulse).toBeGreaterThan(mid.pulse)

    // Clima cruza entre calor y frío.
    const cold = layerGainsFor('clima', { proximity: 0, climate: 'frio' })
    const hot = layerGainsFor('clima', { proximity: 0, climate: 'calor' })
    expect(cold.frost).toBeGreaterThan(0.7)
    expect(cold.warmth).toBe(0)
    expect(hot.warmth).toBeGreaterThan(0.7)
    expect(hot.frost).toBe(0)
    expect(hot.pulse).toBeGreaterThan(cold.pulse)

    // Combate mantiene pulso alto y final privilegia la armonía sin percusión.
    expect(layerGainsFor('combate', { proximity: 0, climate: null }).pulse).toBeGreaterThan(0.7)
    expect(layerGainsFor('final', { proximity: 0, climate: null }).pulse).toBe(0)
    expect(layerGainsFor('final', { proximity: 0, climate: null }).harmony).toBeGreaterThan(0.7)

    // Conversión distancia → proximidad acotada en [0, 1].
    expect(proximityFromDistance(300)).toBe(0)
    expect(proximityFromDistance(200)).toBe(0)
    expect(proximityFromDistance(124)).toBeCloseTo(0.5, 5)
    expect(proximityFromDistance(48)).toBe(1)
    expect(proximityFromDistance(10)).toBe(1)
  })

  it('resuelve rutas de MP3 opcionales y descarta respuestas HTML de SPA', () => {
    expect(trackAudioUrl('campus', '/')).toBe('/audio/campus.mp3')
    expect(trackAudioUrl('clima', '/cronicas/')).toBe('/cronicas/audio/clima.mp3')
    expect(trackAudioUrl('final', '/cronicas')).toBe('/cronicas/audio/final.mp3')

    const res = (ok: boolean, contentType: string | null) => ({
      ok,
      headers: { get: (name: string) => (name.toLowerCase() === 'content-type' ? contentType : null) },
    })
    expect(isAudioResponse(res(true, 'audio/mpeg'))).toBe(true)
    expect(isAudioResponse(res(true, 'audio/mp3; charset=binary'))).toBe(true)
    expect(isAudioResponse(res(true, 'application/octet-stream'))).toBe(true)
    expect(isAudioResponse(res(true, null))).toBe(true)
    expect(isAudioResponse(res(true, 'text/html; charset=utf-8'))).toBe(false)
    expect(isAudioResponse(res(false, 'audio/mpeg'))).toBe(false)
  })
})

describe('efectos orgánicos y voces', () => {
  it('cubre todos los terrenos de pisada con variación acotada y frecuencias distintas', async () => {
    const { STEP_RECIPES, stepFilterFrequency, stepSurfaceFor } = await import('./sfx')
    expect(stepSurfaceFor('clima', 'path', 'frio')).toBe('snow')
    expect(stepSurfaceFor('clima', 'grass', 'calor')).toBe('grass')
    expect(stepSurfaceFor('campus', 'grass', null)).toBe('grass')
    expect(stepSurfaceFor('campus', 'path', null)).toBe('stone')
    expect(stepSurfaceFor('cine', 'plaza', null)).toBe('stone')

    expect(STEP_RECIPES.stone.frequency).toBeLessThan(STEP_RECIPES.grass.frequency)
    expect(STEP_RECIPES.grass.frequency).toBeLessThan(STEP_RECIPES.snow.frequency)
    expect(stepFilterFrequency('stone', 1)).toBeGreaterThan(STEP_RECIPES.stone.frequency)
    expect(stepFilterFrequency('snow', -1)).toBeLessThan(STEP_RECIPES.snow.frequency)
  })

  it('da un timbre suave distinto a cada personaje y capas ricas a cada efecto', async () => {
    const { lore } = await import('../data/lore')
    const { TONAL_RECIPES, voiceProfileFor } = await import('./sfx')

    const speakerIds = Object.keys(lore.speakers)
    const profiles = speakerIds.map((id) => voiceProfileFor(id))
    expect(new Set(profiles.map((p) => `${p.wave}:${p.filterFreq}:${p.swing}`)).size).toBe(speakerIds.length)
    expect(voiceProfileFor('lumbre').filterFreq).toBeGreaterThan(voiceProfileFor('proyector').filterFreq)

    // Cada efecto distinto de `step` tiene receta multicapa orgánica definida.
    for (const name of EFFECTS) {
      if (name !== 'step') expect(TONAL_RECIPES[name], name).toBeDefined()
    }
    expect(TONAL_RECIPES.fragment?.crystal?.notes.length).toBeGreaterThanOrEqual(5)
    expect(TONAL_RECIPES.fragment?.swell).toBeDefined()
    expect(TONAL_RECIPES.solve?.swell).toBeDefined()
    expect(TONAL_RECIPES.solve?.crystal).toBeDefined()
    expect(TONAL_RECIPES.victory?.swell).toBeDefined()
    expect(TONAL_RECIPES.victory?.thump).toBeDefined()
  })
})

describe('señales', () => {
  const s = () => useGameStore.getState()
  const during = (action: () => void) => {
    const before = s()
    action()
    return cueFor(s(), before)
  }
  beforeEach(() => {
    useGameStore.setState({ state: 'MENU' })
    s().begin()
  })

  it('cada acción importante tiene su sonido', () => {
    expect(during(() => useGameStore.setState({ progress: { ...s().progress, fragments: [1] } }))).toBe('fragment')
    expect(during(() => s().addMamoncillos(1))).toBe('item')
    expect(during(() => s().changeItem('cafe', 1))).toBe('item')
    expect(during(() => s().changeItem('cafe', -1))).toBeNull()
    expect(during(() => s().decide('jefe/eco', 'superado'))).toBe('victory')
    expect(during(() => s().decide('acertijo/cofre', 'resuelto'))).toBe('solve')
    expect(during(() => s().travel('cine'))).toBe('portal')
    expect(during(() => s().changeEnergy(-1))).toBeNull()
  })

  it('cargar una partida no dispara sonidos', () => {
    const before = s()
    useGameStore.setState({ state: 'MENU' })
    s().begin({ ...s().progress, fragments: [1, 2, 3] })
    expect(cueFor(s(), before)).toBeNull()
  })
})

it('antes de desbloquear, todo es silencioso y seguro', () => {
  for (const name of EFFECTS) audio.effect(name)
  audio.effect('step', 'stone')
  audio.effect('step', 'grass')
  audio.effect('step', 'snow')
  audio.note(440)
  audio.letter(440, 1, 'vanesa')
  audio.letter(587, 2, 'lumbre')
  audio.playTrack('cine')
  audio.setProximity(0.7)
  audio.setClimate('calor')
  audio.setClimate('frio')
  audio.setExclusive(true)
  audio.setExclusive(false)
  expect(audio.engine).toBeNull()
})

it('la preferencia de volumen se guarda y tolera datos dañados', () => {
  let stored: string | null = null
  const storage = { getItem: () => stored, setItem: (_: string, value: string) => { stored = value } }
  expect(readSound(storage)).toEqual(DEFAULT_SOUND)
  writeSound(storage, { volume: 0.2, muted: true })
  expect(readSound(storage)).toEqual({ volume: 0.2, muted: true })
  stored = '{"volume":9}'
  expect(readSound(storage)).toEqual(DEFAULT_SOUND)
})

describe('recuperación de audio para Safari iOS', () => {
  it('reconoce estados estándar e interrupted y detecta cuándo requiere reanudar', () => {
    expect(normalizeAudioState('running')).toBe('running')
    expect(normalizeAudioState('suspended')).toBe('suspended')
    expect(normalizeAudioState('interrupted')).toBe('interrupted')
    expect(normalizeAudioState('closed')).toBe('closed')
    expect(normalizeAudioState(undefined)).toBe('locked')

    expect(needsAudioResume('suspended')).toBe(true)
    expect(needsAudioResume('interrupted')).toBe(true)
    expect(needsAudioResume('running')).toBe(false)
    expect(needsAudioResume('closed')).toBe(false)
    expect(needsAudioResume('locked')).toBe(false)
  })

  it('solo marca silencio del navegador cuando el usuario quiere sonido y el contexto no corre', () => {
    expect(isBrowserAudioMuted('running', false, 0.7)).toBe(false)
    expect(isBrowserAudioMuted('suspended', false, 0.7)).toBe(true)
    expect(isBrowserAudioMuted('interrupted', false, 0.7)).toBe(true)
    expect(isBrowserAudioMuted('locked', false, 0.7)).toBe(true)
    expect(isBrowserAudioMuted('suspended', true, 0.7)).toBe(false)
    expect(isBrowserAudioMuted('suspended', false, 0)).toBe(false)
  })

  it('resume y subscribeStatus son seguros sin contexto previo', async () => {
    const off = audio.subscribeStatus(() => {})
    await audio.resume()
    expect(audio.status).toBe('locked')
    off()
  })
})

describe('canal de ambiente', () => {
  it('selecciona el paisaje sonoro correcto por estado, bioma y clima', async () => {
    const { ambienceFor } = await import('./ambience')
    expect(ambienceFor('MENU', 'campus', null)).toBe('campus')
    expect(ambienceFor('EXPLORING', 'campus', null)).toBe('campus')
    expect(ambienceFor('DIALOGUE', 'fruteria', null)).toBe('fruteria')
    expect(ambienceFor('PUZZLE', 'cine', null)).toBe('cine')
    expect(ambienceFor('EXPLORING', 'clima', 'frio')).toBe('clima-frio')
    expect(ambienceFor('EXPLORING', 'clima', null)).toBe('clima-frio')
    expect(ambienceFor('EXPLORING', 'clima', 'calor')).toBe('clima-calor')
    expect(ambienceFor('EXPLORING', 'santuario', 'frio')).toBe('santuario')
    expect(ambienceFor('COMBAT', 'clima', 'calor')).toBeNull()
    expect(ambienceFor('RHYTHM', 'cine', null)).toBeNull()
    expect(ambienceFor('ENDING', 'santuario', null)).toBeNull()
  })

  it('define recetas sutiles y características para cada zona', async () => {
    const { AMBIENCE_SPECS } = await import('./ambience')
    expect(MASTER_BUS_CONFIG.ambienceGain).toBeGreaterThan(0)
    expect(MASTER_BUS_CONFIG.ambienceGain).toBeLessThan(MASTER_BUS_CONFIG.effectsGain)

    for (const [id, spec] of Object.entries(AMBIENCE_SPECS)) {
      expect(spec.gain, id).toBeGreaterThan(0)
      expect(spec.gain, id).toBeLessThanOrEqual(0.5)
      expect(spec.reverbSend, id).toBeGreaterThan(0)
      expect(spec.noise.lfoMax, id).toBeGreaterThan(spec.noise.lfoMin)
    }
    expect(AMBIENCE_SPECS['clima-calor'].cicadas).toBeDefined()
    expect(AMBIENCE_SPECS['clima-frio'].noise.q).toBeGreaterThan(AMBIENCE_SPECS.campus.noise.q)
    expect(AMBIENCE_SPECS.cine.hum).toBeDefined()
    expect(AMBIENCE_SPECS.santuario.chimes?.notes.length).toBeGreaterThanOrEqual(4)
  })

  it('playAmbience y setAmbienceVolume son seguros antes de desbloquear', () => {
    audio.setAmbienceVolume(0.6)
    audio.playAmbience('campus')
    audio.playAmbience('clima-calor')
    audio.playAmbience(null)
    audio.setAmbienceVolume(1)
    expect(audio.engine).toBeNull()
  })
})
