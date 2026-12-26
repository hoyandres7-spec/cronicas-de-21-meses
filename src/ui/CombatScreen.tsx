import { motion } from 'motion/react'
import { type PointerEvent, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { audio } from '../audio/AudioManager'
import { type Dial, drawBattle, VIEW } from '../combat/arenaView'
import { ARMOR, Battle, COMBAT_ITEMS } from '../combat/Battle'
import { ARENA } from '../combat/hazards'
import type { BossId } from '../combat/schema'
import { fill, lore } from '../data/lore'
import { FixedStep } from '../engine/FixedStep'
import { balance } from '../store/balance'
import { useGameStore } from '../store/gameStore'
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

const newBattle = (id: BossId) => new Battle(id, lore.bosses[id], balance().combat, lore.combat, Math.floor(Math.random() * 1e6))

function Bar({ label, value, max, color, note }: { label: string; value: number; max: number; color: string; note?: string }) {
  return (
    <div className="w-[min(18rem,42vw)] text-shadow-hud">
      <p className="text-lg max-sm:text-sm">{label}</p>
      <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.round(value)} className="mt-1 h-4 overflow-hidden rounded-full border border-mist/60 bg-night/70">
        <motion.div className={`h-full origin-left ${color}`} initial={false} animate={{ scaleX: value / max }} transition={{ duration: 0.3 }} />
      </div>
      {note && <p className="mt-1 text-sm">{note}</p>}
    </div>
  )
}

export function CombatScreen({ id }: { id: BossId }) {
  const [battle, setBattle] = useState(() => newBattle(id))
  const [menu, setMenu] = useState<Menu>('root')
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const progress = useGameStore((s) => s.progress)
  const canvas = useRef<HTMLCanvasElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const pointer = useRef<Vec2 | null>(null)
  const { phase } = battle

  const act = (action: () => void) => {
    action()
    setMenu('root')
    refresh()
  }
  const advance = () => {
    if (battle.phase === 'victory' && battle.lines.length === 1) {
      useGameStore.getState().winCombat(battle.usedItems, battle.offered ? 1 : 0)
      return
    }
    battle.advance()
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
      if (battle.phase === 'dodge' && arena) {
        const event = arena.update(dt, direction())
        if (event === 'hit') {
          battle.hit()
          audio.effect('hit')
          if (!calmMotion) {
            const s = 7 * useGameStore.getState().shakeIntensity
            element.animate([{ transform: `translate(${s}px,${-s / 2}px)` }, { transform: `translate(${-s}px,${s / 2}px)` }, { transform: 'none' }], 200)
          }
        } else if (event) audio.effect(event === 'shield' ? 'shield' : 'climate')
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
      if (!useGameStore.getState().paused) {
        time += Math.min(0.05, delta)
        clock.advance(delta, step)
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
    }
    const onDown = (event: KeyboardEvent) => {
      if (useGameStore.getState().paused || event.ctrlKey || event.metaKey || event.altKey) return
      const busy = battle.phase === 'dodge' || battle.phase === 'tune'
      if (busy) {
        if (event.code in DIRECTIONS) {
          event.preventDefault()
          pointer.current = null
          held.add(event.code)
        } else if (event.code === 'KeyQ' && !event.repeat && battle.id === 'nino') battle.arena?.toggleClimate()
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
  }, [battle])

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
        <Bar label={`Vanesa: ${lore.ui.calm}`} value={battle.calm} max={battle.maxCalm} color="bg-leaf" />
        <Bar
          label={`${battle.boss.name}: ${battle.boss.bar}`} value={battle.resolve} max={100} color="bg-ember"
          note={id === 'nino' ? `${lore.ui.armorLabel}: ${battle.armor} / ${ARMOR}. ${stance}` : undefined}
        />
      </div>
      {phase === 'dodge' && (
        <div className="absolute bottom-3 left-4 flex items-end gap-4 text-sm text-shadow-hud">
          <p className="max-w-44 pointer-coarse:hidden">{id === 'nino' ? lore.ui.dodgeClimate : lore.ui.dodgeHelp}</p>
          {id === 'nino' && <button type="button" className="game-button hidden pointer-coarse:block" onPointerDown={() => battle.arena?.toggleClimate()}>{lore.ui.changeClimate}</button>}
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
                  {lore.ui.guard}<span className="block text-sm text-mist">{fill(lore.ui.guardHint, { hits: balance().combat.shieldHits })}</span>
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
