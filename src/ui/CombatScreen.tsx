import { Sparkles } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { type PointerEvent, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { audio } from '../audio/AudioManager'
import { type Dial, drawBattle, VIEW } from '../combat/arenaView'
import { ARMOR, Battle, COMBAT_ITEMS } from '../combat/Battle'
import { FloatingNumbers, HITSTOP } from '../combat/combatFeedback'
import { ARENA, type Element } from '../combat/hazards'
import type { BossId } from '../combat/schema'
import { fill, lore } from '../data/lore'
import { FixedStep } from '../engine/FixedStep'
import { shouldOfferStory, tuning, useGameStore } from '../store/gameStore'
import { isItem } from '../store/items'
import type { Vec2 } from '../types/game'
import { ItemIcon } from './ItemIcon'

type Menu = 'root' | 'talk' | 'memory' | 'item'
const DIRECTIONS: Record<string, Vec2> = {
  KeyW: { x: 0, y: -1 }, ArrowUp: { x: 0, y: -1 }, KeyS: { x: 0, y: 1 }, ArrowDown: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 }, ArrowLeft: { x: -1, y: 0 }, KeyD: { x: 1, y: 0 }, ArrowRight: { x: 1, y: 0 },
}
const TUNE_SECONDS = 14
const TUNE_MARGIN = 0.035
const ARENA_LEFT = (VIEW.w - ARENA.w) / 2

const newBattle = (id: BossId) => new Battle(id, lore.bosses[id], tuning().combat, lore.combat, Math.floor(Math.random() * 1e6))

interface BarProps {
  label: string
  value: number
  max: number
  color: string
  trailColor: string
  note?: string
  pips?: number
  maxPips?: number
}

function Bar({ label, value, max, color, trailColor, note, pips, maxPips }: BarProps) {
  const reduced = useReducedMotion() === true
  const ratio = Math.max(0, Math.min(1, value / max))

  return (
    <div className="w-[min(18rem,42vw)] text-shadow-hud">
      <div className="flex items-baseline justify-between gap-2">
        <p className="truncate text-lg max-sm:text-sm">{label}</p>
        <span className="shrink-0 font-mono text-xs text-mist/90">{Math.round(value)}/{max}</span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.round(value)}
        className="relative mt-1 h-4 overflow-hidden rounded-full border border-mist/60 bg-night/80"
      >
        {/* Sombra roja retardada que muestra el daño recién recibido. */}
        <motion.div
          aria-hidden="true"
          className={`absolute inset-y-0 left-0 w-full origin-left ${trailColor}`}
          initial={false}
          animate={{ scaleX: ratio }}
          transition={{ duration: reduced ? 0 : 0.55, delay: reduced ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.div
          className={`relative h-full w-full origin-left ${color}`}
          initial={false}
          animate={{ scaleX: ratio }}
          transition={{ duration: reduced ? 0 : 0.22, ease: 'easeOut' }}
        />
      </div>
      {(note || maxPips) && (
        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
          {maxPips !== undefined && pips !== undefined && (
            <span aria-hidden="true" className="inline-flex items-center gap-1">
              {Array.from({ length: maxPips }, (_, i) => (
                <span
                  key={i}
                  className={`inline-block size-2.5 rotate-45 border transition-colors duration-200 ${
                    i < pips ? 'border-moon/80 bg-[#8fd3f7]' : 'border-mist/40 bg-transparent'
                  }`}
                />
              ))}
            </span>
          )}
          {note && <span>{note}</span>}
        </div>
      )}
    </div>
  )
}

export function CombatScreen({ id }: { id: BossId }) {
  const reduced = useReducedMotion() === true
  const [battle, setBattle] = useState(() => newBattle(id))
  const [menu, setMenu] = useState<Menu>('root')
  const [activeClimate, setActiveClimate] = useState<Element>('frio')
  const [offerDismissed, setOfferDismissed] = useState(false)
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const progress = useGameStore((s) => s.progress)
  const bossLosses = useGameStore((s) => s.bossLosses)
  const canvas = useRef<HTMLCanvasElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const pointer = useRef<Vec2 | null>(null)
  const hitstopRef = useRef(0)
  const floatersRef = useRef(new FloatingNumbers())
  const recordedDefeatRef = useRef<Battle | null>(null)
  const { phase } = battle

  useEffect(() => {
    if (phase === 'defeat' && recordedDefeatRef.current !== battle) {
      recordedDefeatRef.current = battle
      useGameStore.getState().recordBossLoss(id)
    }
  }, [phase, battle, id])

  const showStoryOffer = phase === 'defeat' && !offerDismissed && shouldOfferStory(progress, bossLosses, id)

  const toggleThermal = useCallback(() => {
    const arena = battle.arena
    if (battle.id !== 'nino' || !arena) return
    arena.toggleClimate()
    setActiveClimate(arena.climate)
    audio.effect('climate')
    const isHot = arena.climate === 'calor'
    floatersRef.current.spawn({
      text: isHot ? lore.ui.hot : lore.ui.cold,
      x: ARENA_LEFT + arena.heart.x,
      y: VIEW.arenaTop + arena.heart.y - 12,
      color: isHot ? '#ffbe70' : '#a8e6ff',
      vy: -34,
      gravity: 50,
      life: 0.72,
      size: 11,
    })
  }, [battle])

  const act = (action: () => void) => {
    const prevResolve = battle.resolve
    const prevCalm = battle.calm
    const prevArmor = battle.armor
    action()
    const dmg = prevResolve - battle.resolve
    const heal = battle.calm - prevCalm
    const armorBroken = id === 'nino' && prevArmor > 0 && battle.armor === 0
    const calmMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (dmg > 0) {
      if (!calmMotion) hitstopRef.current = Math.max(hitstopRef.current, armorBroken ? HITSTOP.armorBreak : HITSTOP.bossHit)
      const jitter = (Math.random() - 0.5) * 26
      floatersRef.current.spawn({
        text: `-${dmg}`,
        x: VIEW.w / 2 + jitter,
        y: 52,
        vx: jitter * 0.65,
        vy: armorBroken || dmg >= 20 ? -64 : -52,
        gravity: 128,
        color: armorBroken ? '#ffe07a' : dmg >= 20 ? '#fff4b8' : '#b9c3e2',
        size: armorBroken ? 17 : dmg >= 20 ? 15 : 13,
      })
    }
    if (armorBroken) {
      floatersRef.current.spawn({
        text: '✦',
        x: VIEW.w / 2,
        y: 38,
        vy: -38,
        gravity: 40,
        color: '#8fd3f7',
        size: 16,
        life: 0.85,
      })
    }
    if (heal > 0) {
      floatersRef.current.spawn({
        text: `+${heal}`,
        x: 78,
        y: 86,
        vx: (Math.random() - 0.5) * 14,
        vy: -40,
        gravity: 48,
        color: '#a9e87e',
        size: 14,
        life: 0.95,
      })
    }

    setMenu('root')
    refresh()
  }

  const advance = () => {
    if (battle.phase === 'victory' && battle.lines.length === 1) {
      useGameStore.getState().winCombat(battle.usedItems, battle.offered ? 1 : 0)
      return
    }
    battle.advance()
    if (battle.arena && id === 'nino') setActiveClimate(battle.arena.climate)
    refresh()
  }

  useEffect(() => {
    const element = canvas.current
    const ctx = element?.getContext('2d', { alpha: false })
    if (!element || !ctx) return
    const calmMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const held = new Set<string>()
    const clock = new FixedStep()
    const labels = { hot: lore.ui.hot, cold: lore.ui.cold }
    const floaters = floatersRef.current
    floaters.clear()
    let dial: Dial | null = null
    let time = 0
    let last = performance.now()
    let frame = 0

    const direction = (): Vec2 => {
      const sum = { x: 0, y: 0 }
      const pressed = new Set<Vec2>([...held].flatMap((code) => DIRECTIONS[code] ?? []))
      for (const d of pressed) {
        sum.x += d.x
        sum.y += d.y
      }
      sum.x = Math.sign(sum.x)
      sum.y = Math.sign(sum.y)
      const target = pointer.current
      if (sum.x === 0 && sum.y === 0 && target && battle.arena) {
        const dx = target.x - battle.arena.heart.x
        const dy = target.y - battle.arena.heart.y
        const distance = Math.hypot(dx, dy)
        return distance < 3 ? { x: 0, y: 0 } : { x: dx / distance, y: dy / distance }
      }
      const length = Math.hypot(sum.x, sum.y) || 1
      return { x: sum.x / length, y: sum.y / length }
    }
    const step = (dt: number) => {
      const { arena } = battle
      floaters.update(dt)
      if (battle.phase === 'dodge' && arena) {
        const prevCalm = battle.calm
        const event = arena.update(dt, direction())
        if (event === 'hit') {
          battle.hit()
          const lost = Math.max(0, prevCalm - battle.calm)
          audio.effect('hit')
          floaters.spawn({
            text: `-${lost}`,
            x: ARENA_LEFT + arena.heart.x,
            y: VIEW.arenaTop + arena.heart.y - 8,
            vx: (Math.random() - 0.5) * 24,
            vy: -54,
            gravity: 124,
            color: '#ff7a85',
            size: 14,
          })
          if (!calmMotion) {
            hitstopRef.current = Math.max(hitstopRef.current, HITSTOP.playerHit)
            const s = 7 * useGameStore.getState().shakeIntensity
            element.animate(
              [{ transform: `translate(${s}px,${-s / 2}px)` }, { transform: `translate(${-s}px,${s / 2}px)` }, { transform: 'none' }],
              200,
            )
          }
        } else if (event === 'shield') {
          audio.effect('shield')
          if (!calmMotion) hitstopRef.current = Math.max(hitstopRef.current, HITSTOP.shield)
          floaters.spawn({
            text: '✦',
            x: ARENA_LEFT + arena.heart.x,
            y: VIEW.arenaTop + arena.heart.y - 10,
            vy: -40,
            gravity: 50,
            color: '#d9ccff',
            size: 13,
            life: 0.65,
          })
        } else if (event === 'neutral') {
          audio.effect('climate')
          if (!calmMotion) hitstopRef.current = Math.max(hitstopRef.current, HITSTOP.shield)
          floaters.spawn({
            text: '✦',
            x: ARENA_LEFT + arena.heart.x,
            y: VIEW.arenaTop + arena.heart.y - 10,
            vy: -42,
            gravity: 48,
            color: '#7fcfc0',
            size: 13,
            life: 0.7,
          })
        }
        if (arena.done && battle.phase === 'dodge') battle.finishDodge()
        if (event || arena.done) refresh()
      } else if (battle.phase === 'tune') {
        dial ??= { value: 0.5, target: Math.random() > 0.5 ? 0.08 + Math.random() * 0.27 : 0.65 + Math.random() * 0.27, held: 0, left: TUNE_SECONDS }
        dial.left -= dt
        if (pointer.current) dial.value += (pointer.current.x / ARENA.w - dial.value) * Math.min(1, dt * 6)
        else dial.value += direction().x * dt * 0.3
        dial.value = Math.min(1, Math.max(0, dial.value))
        dial.held = Math.abs(dial.value - dial.target) < TUNE_MARGIN ? dial.held + dt : Math.max(0, dial.held - dt * 2)
        if (dial.held >= 1 || dial.left <= 0) {
          battle.tuned(dial.held >= 1, lore.ui.tuneFail)
          dial = null
          refresh()
        }
      }
    }
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      const delta = (now - last) / 1000
      last = now
      const clamped = Math.min(0.05, Math.max(0, delta))
      if (!useGameStore.getState().paused) {
        if (hitstopRef.current > 0) {
          // Micro-pausa de impacto (40–58 ms): congela la simulación manteniendo vivo el destello.
          hitstopRef.current = Math.max(0, hitstopRef.current - clamped)
        } else {
          time += clamped
          clock.advance(delta, step)
        }
      }
      const ratio = window.devicePixelRatio || 1
      const w = Math.round(element.clientWidth * ratio)
      const h = Math.round(element.clientHeight * ratio)
      if (element.width !== w || element.height !== h) {
        element.width = w
        element.height = h
      }
      const scale = Math.min(w / (ARENA.w + 16), h / VIEW.h)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.fillStyle = '#10152b'
      ctx.fillRect(0, 0, w, h)
      ctx.setTransform(scale, 0, 0, scale, (w - VIEW.w * scale) / 2, 0)
      drawBattle(ctx, battle, time, dial, labels)
      floaters.render(ctx)
    }
    const onDown = (event: KeyboardEvent) => {
      if (useGameStore.getState().paused || event.ctrlKey || event.metaKey || event.altKey) return
      const busy = battle.phase === 'dodge' || battle.phase === 'tune'
      if (busy) {
        if (event.code in DIRECTIONS) {
          event.preventDefault()
          pointer.current = null
          held.add(event.code)
        } else if (event.code === 'KeyQ' && !event.repeat && battle.id === 'nino') {
          toggleThermal()
        }
        return
      }
      const buttons = [...(panel.current?.querySelectorAll('button') ?? [])].filter((b) => !b.disabled)
      const index = buttons.findIndex((b) => b === document.activeElement)
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code)
      if (digit && !event.repeat) buttons[Number(digit[1]) - 1]?.click()
      else if (event.code === 'KeyE' && !event.repeat) (buttons[index] ?? buttons[0])?.click()
      else if (event.code in DIRECTIONS) {
        event.preventDefault()
        const d = DIRECTIONS[event.code]
        const move = d && d.x + d.y > 0 ? 1 : -1
        buttons[(index + move + buttons.length) % buttons.length]?.focus()
      }
    }
    const onUp = (event: KeyboardEvent) => held.delete(event.code)
    const onBlur = () => held.clear()
    const onHide = () => { if (document.hidden) useGameStore.getState().setPaused(true) }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', onBlur)
    document.addEventListener('visibilitychange', onHide)
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [battle, toggleThermal])

  const track = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const scale = Math.min(box.width / (ARENA.w + 16), box.height / VIEW.h)
    pointer.current = {
      x: (event.clientX - box.left - box.width / 2) / scale + ARENA.w / 2,
      y: (event.clientY - box.top) / scale - VIEW.arenaTop,
    }
  }

  // El foco sigue al menú para poder jugar solo con el teclado.
  const focusKey = `${phase}/${menu}/${battle.lines.length}/${battle.turn}`
  useEffect(() => panel.current?.querySelector('button')?.focus(), [focusKey])

  const memories = useMemo(() => progress.fragments.map((n) => ({ n, title: lore.fragments[n - 1]?.title ?? '' })), [progress.fragments])
  const items = Object.entries(progress.inventory).flatMap(([key, owned]) => {
    const left = isItem(key) ? owned - (battle.usedItems[key] ?? 0) : 0
    return isItem(key) && left > 0 ? [{ id: key, left }] : []
  })
  const canOffer = id === 'aduana' && !battle.offered && progress.mamoncillos > 0
  const stance = battle.stance && (battle.stance === 'calor' ? lore.ui.stanceHot : lore.ui.stanceCold)
  const rich = 'min-h-14 cursor-pointer rounded-md bg-dusk px-4 py-2 text-left text-lg hover:bg-[#354070] focus-visible:outline-3 focus-visible:outline-gold disabled:cursor-default disabled:opacity-40'
  const back = <button type="button" className="game-button-quiet" onClick={() => setMenu('root')}>{lore.ui.back}</button>

  return (
    <motion.section className="absolute inset-0 bg-night" initial={{ opacity: 0 }} animate={{ opacity: 1 }} aria-label={battle.boss.name}>
      <canvas
        ref={canvas} aria-hidden="true" className="absolute inset-0 size-full touch-none"
        onPointerDown={track} onPointerMove={(e) => { if (e.buttons > 0 || e.pointerType === 'touch') track(e) }}
        onPointerUp={() => { pointer.current = null }} onPointerCancel={() => { pointer.current = null }}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-between gap-4 p-4">
        <Bar
          label={`Vanesa: ${lore.ui.calm}`}
          value={battle.calm}
          max={battle.maxCalm}
          color="bg-leaf"
          trailColor="bg-[#dc3545]"
        />
        <Bar
          label={`${battle.boss.name}: ${battle.boss.bar}`}
          value={battle.resolve}
          max={100}
          color="bg-ember"
          trailColor="bg-[#ff2e4c]"
          note={id === 'nino' ? `${lore.ui.armorLabel}: ${battle.armor} / ${ARMOR}. ${stance}` : undefined}
          pips={id === 'nino' ? battle.armor : undefined}
          maxPips={id === 'nino' ? ARMOR : undefined}
        />
      </div>
      {phase === 'dodge' && (
        <div className="absolute bottom-3 left-4 flex items-end gap-4 text-sm text-shadow-hud">
          <div className="flex flex-col gap-2">
            {id === 'nino' && (
              <motion.span
                key={activeClimate}
                role="status"
                aria-live="polite"
                initial={{ scale: 0.9, opacity: 0.7 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.18 }}
                className={`inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold tracking-wider uppercase ${
                  activeClimate === 'calor'
                    ? 'border-[#ff9d4d]/80 bg-[#522410]/85 text-[#ffd8a8] shadow-[0_0_16px_rgba(255,157,77,0.35)]'
                    : 'border-[#8fd3f7]/80 bg-[#102d48]/85 text-[#d4f2ff] shadow-[0_0_16px_rgba(143,211,247,0.35)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`size-2 rounded-full ${activeClimate === 'calor' ? 'bg-[#ff9d4d]' : 'bg-[#8fd3f7]'}`}
                />
                {activeClimate === 'calor' ? lore.ui.hot : lore.ui.cold}
              </motion.span>
            )}
            <p className="max-w-48 pointer-coarse:hidden">{id === 'nino' ? lore.ui.dodgeClimate : lore.ui.dodgeHelp}</p>
          </div>
          {id === 'nino' && (
            <button type="button" className="game-button hidden pointer-coarse:block" onPointerDown={toggleThermal}>
              {lore.ui.changeClimate}
            </button>
          )}
        </div>
      )}
      {phase === 'tune' && <p className="absolute inset-x-0 bottom-3 text-center text-lg text-shadow-hud">{lore.ui.tuneHelp}</p>}
      {phase !== 'dodge' && phase !== 'tune' && (
        <div ref={panel} className="absolute inset-x-0 bottom-0 mx-auto max-h-[52%] w-full max-w-4xl overflow-y-auto p-4">
          <div className="rounded-lg bg-night/95 p-5">
            {(phase === 'intro' || phase === 'say' || phase === 'victory') && (
              <button type="button" className="min-h-24 w-full cursor-pointer text-left text-xl focus-visible:outline-none" onClick={advance}>
                <span aria-live="polite">{battle.lines[0]}</span>
                <span className="mt-3 block text-right text-sm text-mist">{lore.ui.continueHint}</span>
              </button>
            )}
            {phase === 'menu' && menu === 'root' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <button type="button" className={rich} onClick={() => (id === 'eco' ? act(() => battle.tune()) : setMenu('talk'))}>
                  {id === 'eco' ? lore.ui.tuneAction : lore.ui.talk}<span className="block text-sm text-mist">{id === 'eco' ? lore.ui.tuneHint : lore.ui.talkHint}</span>
                </button>
                <button type="button" className={rich} onClick={() => setMenu('memory')}>{lore.ui.remember}<span className="block text-sm text-mist">{lore.ui.rememberHint}</span></button>
                <button type="button" className={rich} onClick={() => setMenu('item')}>{lore.ui.item}<span className="block text-sm text-mist">{lore.ui.itemHint}</span></button>
                <button type="button" className={rich} onClick={() => act(() => battle.guard())}>
                  {lore.ui.guard}<span className="block text-sm text-mist">{fill(lore.ui.guardHint, { hits: tuning().combat.shieldHits })}</span>
                </button>
              </div>
            )}
            {((phase === 'menu' && menu === 'talk') || phase === 'phrase') && (
              <div className="flex flex-col gap-3">
                <p className="font-story text-2xl">{battle.question.line}</p>
                {battle.question.options.map((option, i) => (
                  <button key={option.text} type="button" className={rich} onClick={() => act(() => battle.talk(i))}>{option.text}</button>
                ))}
                {phase === 'menu' && back}
              </div>
            )}
            {phase === 'menu' && menu === 'memory' && (
              <div className="flex flex-col gap-3">
                {memories.length === battle.usedMemories.size && <p>{lore.ui.noMemories}</p>}
                <div className="grid gap-2 sm:grid-cols-3">
                  {memories.map(({ n, title }) => (
                    <button key={n} type="button" className={rich} disabled={battle.usedMemories.has(n)} onClick={() => act(() => battle.remember(n))}>
                      {title}{battle.usedMemories.has(n) && <span className="block text-sm">{lore.ui.spent}</span>}
                    </button>
                  ))}
                </div>
                {back}
              </div>
            )}
            {phase === 'menu' && menu === 'item' && (
              <div className="flex flex-col gap-3">
                {items.length === 0 && !canOffer && <p>{lore.ui.noItems}</p>}
                {canOffer && (
                  <button type="button" className={rich} onClick={() => act(() => battle.offer())}>{lore.ui.offerName}<span className="block text-sm text-mist">{lore.ui.offerEffect}</span></button>
                )}
                {items.map(({ id: item, left }) => (
                  <button key={item} type="button" className={`${rich} flex items-center gap-4`} onClick={() => act(() => battle.useItem(item, `${lore.items[item].name}. ${lore.combatItems[item]}.`))}>
                    <ItemIcon id={item} />
                    <span>{lore.items[item].name}{!COMBAT_ITEMS[item].reusable && ` × ${left}`}<span className="block text-sm text-mist">{lore.combatItems[item]}</span></span>
                  </button>
                ))}
                {back}
              </div>
            )}
            {phase === 'defeat' && (
              <div className="flex flex-col gap-4">
                <p className="text-xl">{battle.lines[0]}</p>
                {showStoryOffer && (
                  <motion.div
                    role="status"
                    aria-live="polite"
                    initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: reduced ? 0 : 0.28 }}
                    className="flex flex-col gap-3 rounded-xl border border-gold/55 bg-[#1b2342]/90 p-4"
                  >
                    <div className="flex items-start gap-2.5">
                      <Sparkles aria-hidden="true" size={18} className="mt-1 shrink-0 text-gold" />
                      <div>
                        <p className="font-semibold text-gold">{lore.ui.storyOfferTitle}</p>
                        <p className="mt-1 text-sm text-mist">{lore.ui.storyOfferHint}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        className="game-button"
                        onClick={() => {
                          useGameStore.getState().setStory(true)
                          setOfferDismissed(false)
                          setMenu('root')
                          setBattle(newBattle(id))
                        }}
                      >
                        {lore.ui.storyOfferAccept}
                      </button>
                      <button
                        type="button"
                        className="game-button-quiet"
                        onClick={() => setOfferDismissed(true)}
                      >
                        {lore.ui.storyOfferKeep}
                      </button>
                    </div>
                  </motion.div>
                )}
                <div className="flex flex-wrap gap-3">
                  <button type="button" className="game-button" onClick={() => { setMenu('root'); setBattle(newBattle(id)) }}>{lore.ui.retry}</button>
                  <button type="button" className="game-button-quiet" onClick={() => useGameStore.getState().leaveCombat()}>{lore.ui.withdraw}</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </motion.section>
  )
}
