import { Hand, Pause, Snowflake, Sun, Wind } from 'lucide-react'
import { type MouseEvent, type PointerEvent, type ReactNode, useEffect, useRef } from 'react'
import { lore } from '../data/lore'
import {
  clampStickOrigin,
  computeStickState,
  DEAD_ZONE_RATIO,
  DEFAULT_STICK_RADIUS,
  followStickOrigin,
  type HapticPattern,
  resetTouch,
  STICK_FOLLOW_RATIO,
  type StickBounds,
  touch,
  type TouchAction,
  triggerHaptic,
} from '../engine/touch'
import { useGameStore } from '../store/gameStore'
import type { Vec2 } from '../types/game'

const STICK_RING_HALF = 56
const MIN_DASH_ENERGY = 3 // Sincronizado con DASH_COST en src/engine/MapScene.ts.

const readZoneBounds = (el: HTMLElement): StickBounds => {
  const rect = el.getBoundingClientRect()
  const style = window.getComputedStyle(el)
  const pad = STICK_RING_HALF + 6
  return {
    width: rect.width,
    height: rect.height,
    left: (parseFloat(style.paddingLeft) || 0) + pad,
    right: pad,
    top: pad,
    bottom: (parseFloat(style.paddingBottom) || 0) + pad,
  }
}

interface ActionButtonProps {
  label: string
  caption: string
  haptic: HapticPattern
  onTrigger: () => void
  onActivate?: () => void
  className: string
  dimmed?: boolean
  icon: ReactNode
}

function ActionButton({
  label,
  caption,
  haptic,
  onTrigger,
  onActivate,
  className,
  dimmed = false,
  icon,
}: ActionButtonProps) {
  const setPressed = (el: HTMLButtonElement, value: boolean) => {
    el.dataset.pressed = value ? 'true' : 'false'
  }

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    setPressed(e.currentTarget, true)
    triggerHaptic(haptic)
    onTrigger()
  }

  const handlePointerEnd = (e: PointerEvent<HTMLButtonElement>) => {
    setPressed(e.currentTarget, false)
  }

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (onActivate) {
      onActivate()
      return
    }
    // Permite activar el botón desde lectores de pantalla sin duplicar el toque táctil.
    if (e.detail === 0) {
      triggerHaptic(haptic)
      onTrigger()
    }
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        aria-label={label}
        aria-disabled={dimmed || undefined}
        data-pressed="false"
        className={`touch-action-btn ${className} ${dimmed ? 'opacity-45' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onPointerLeave={handlePointerEnd}
        onClick={handleClick}
        onContextMenu={(e) => e.preventDefault()}
      >
        {icon}
      </button>
      <span
        aria-hidden="true"
        className="pointer-events-none max-w-[5.25rem] truncate rounded-full bg-night/52 px-1.5 py-px text-[10px] leading-tight font-medium text-moon/88 text-shadow-hud backdrop-blur-sm"
      >
        {caption}
      </span>
    </div>
  )
}

/** Controles táctiles ergonómicos con joystick flotante, háptica y áreas seguras. */
export function TouchControls() {
  const zoneRef = useRef<HTMLDivElement>(null)
  const baseRef = useRef<HTMLDivElement>(null)
  const knobRef = useRef<HTMLSpanElement>(null)
  const wedgeRef = useRef<SVGSVGElement>(null)
  const pointerRef = useRef<number | null>(null)
  const originRef = useRef<Vec2>({ x: 0, y: 0 })
  const activeRef = useRef(false)
  const boundsRef = useRef<StickBounds | null>(null)
  const climate = useGameStore((s) => s.climate)
  const canDash = useGameStore((s) => s.progress.energy >= MIN_DASH_ENERGY)

  const paintOrigin = (origin: Vec2) => {
    const base = baseRef.current
    if (!base) return
    base.style.left = '0px'
    base.style.top = '0px'
    base.style.bottom = 'auto'
    base.style.transform = `translate3d(${origin.x}px, ${origin.y}px, 0) translate(-50%, -50%)`
  }

  const paintIdle = () => {
    const base = baseRef.current
    if (base) {
      base.dataset.active = 'false'
      base.style.left = ''
      base.style.top = ''
      base.style.bottom = ''
      base.style.transform = ''
    }
    if (knobRef.current) {
      knobRef.current.dataset.active = 'false'
      knobRef.current.style.transform = ''
    }
    if (wedgeRef.current) {
      wedgeRef.current.style.opacity = '0'
    }
  }

  const release = (pointerId?: number) => {
    if (pointerId !== undefined && pointerRef.current !== pointerId) return
    pointerRef.current = null
    activeRef.current = false
    boundsRef.current = null
    touch.direction = { x: 0, y: 0 }
    paintIdle()
  }

  useEffect(() => {
    const cancelAll = () => release()
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') release()
    }
    window.addEventListener('blur', cancelAll)
    window.addEventListener('orientationchange', cancelAll)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('blur', cancelAll)
      window.removeEventListener('orientationchange', cancelAll)
      document.removeEventListener('visibilitychange', onVisibility)
      resetTouch()
    }
  }, [])

  const updateStick = (event: PointerEvent<HTMLDivElement>) => {
    const zone = zoneRef.current
    if (!zone || pointerRef.current !== event.pointerId) return
    const rect = zone.getBoundingClientRect()
    const px = event.clientX - rect.left
    const py = event.clientY - rect.top
    const bounds = boundsRef.current ?? readZoneBounds(zone)
    boundsRef.current = bounds

    // Si el pulgar se aleja mucho del centro, la base lo acompaña suavemente.
    const nextOrigin = followStickOrigin(
      originRef.current,
      { x: px, y: py },
      DEFAULT_STICK_RADIUS * STICK_FOLLOW_RATIO,
      bounds,
    )
    if (nextOrigin.x !== originRef.current.x || nextOrigin.y !== originRef.current.y) {
      originRef.current = nextOrigin
      paintOrigin(nextOrigin)
    }

    const dx = px - originRef.current.x
    const dy = py - originRef.current.y
    const state = computeStickState(dx, dy, DEFAULT_STICK_RADIUS, { wasActive: activeRef.current })

    if (state.active && !activeRef.current) triggerHaptic('stickEngage')
    activeRef.current = state.active
    touch.direction = state.direction

    if (knobRef.current) {
      knobRef.current.dataset.active = state.active ? 'true' : 'false'
      knobRef.current.style.transform = `translate3d(${state.knob.x}px, ${state.knob.y}px, 0)`
    }
    if (wedgeRef.current) {
      if (state.sector === null) {
        wedgeRef.current.style.opacity = '0'
      } else {
        wedgeRef.current.style.opacity = String(0.35 + state.strength * 0.65)
        wedgeRef.current.style.transform = `rotate(${state.sector * 45}deg)`
      }
    }
  }

  const handleZoneDown = (event: PointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== null) return
    const zone = event.currentTarget
    const rect = zone.getBoundingClientRect()
    const bounds = readZoneBounds(zone)
    const origin = clampStickOrigin(event.clientX - rect.left, event.clientY - rect.top, bounds)

    pointerRef.current = event.pointerId
    activeRef.current = false
    boundsRef.current = bounds
    originRef.current = origin
    try {
      zone.setPointerCapture(event.pointerId)
    } catch {
      // Algunos eventos sintéticos no admiten captura de puntero.
    }

    if (baseRef.current) baseRef.current.dataset.active = 'true'
    paintOrigin(origin)
    updateStick(event)
  }

  const pressAction = (action: TouchAction) => {
    touch.pressed.add(action)
  }

  const deadZonePx = Math.round(DEFAULT_STICK_RADIUS * DEAD_ZONE_RATIO * 2)

  return (
    <div
      className="touch-guard pointer-events-none absolute inset-0 z-20 hidden pointer-coarse:block"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Zona flotante del joystick: amplia en retrato y compacta en horizontal */}
      <div
        ref={zoneRef}
        aria-hidden="true"
        className="touch-guard pointer-events-auto absolute bottom-0 left-0 h-[52%] w-[56%] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] landscape:h-[68%] landscape:w-[46%]"
        onPointerDown={handleZoneDown}
        onPointerMove={updateStick}
        onPointerUp={(e) => release(e.pointerId)}
        onPointerCancel={(e) => release(e.pointerId)}
        onLostPointerCapture={(e) => release(e.pointerId)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div
          ref={baseRef}
          data-active="false"
          className="pointer-events-none absolute bottom-[max(1.5rem,calc(env(safe-area-inset-bottom)+0.75rem))] left-[max(1.25rem,calc(env(safe-area-inset-left)+0.75rem))] grid size-28 place-items-center rounded-full border border-moon/22 bg-night/34 opacity-50 shadow-[inset_0_0_24px_rgba(8,12,32,0.55),0_8px_24px_rgba(8,12,32,0.3)] backdrop-blur-sm transition-[opacity,border-color,background-color] duration-150 data-[active=true]:border-gold/48 data-[active=true]:bg-night/50 data-[active=true]:opacity-100 data-[active=true]:transition-none motion-reduce:transition-none landscape:bottom-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))]"
        >
          {/* Aro de dirección activa (8 rumbos) */}
          <svg
            ref={wedgeRef}
            viewBox="0 0 112 112"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full transition-opacity duration-100 motion-reduce:transition-none"
            style={{ opacity: 0 }}
          >
            <path
              d="M 101 30 A 52 52 0 0 1 101 82"
              fill="none"
              stroke="#f4c66a"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>

          {/* Marcas cardinales sutiles */}
          <span className="pointer-events-none absolute top-2 size-1.5 rounded-full bg-mist/45" />
          <span className="pointer-events-none absolute bottom-2 size-1.5 rounded-full bg-mist/45" />
          <span className="pointer-events-none absolute left-2 size-1.5 rounded-full bg-mist/45" />
          <span className="pointer-events-none absolute right-2 size-1.5 rounded-full bg-mist/45" />

          {/* Guía de la zona muerta calibrada */}
          <span
            className="pointer-events-none rounded-full border border-dashed border-moon/20"
            style={{ width: deadZonePx, height: deadZonePx }}
          />

          {/* Pomo del joystick */}
          <span
            ref={knobRef}
            data-active="false"
            className="pointer-events-none absolute size-12 rounded-full border border-moon/40 bg-linear-to-b from-moon/92 to-mist/72 shadow-[0_4px_14px_rgba(8,12,32,0.55),inset_0_1px_1px_rgba(255,255,255,0.65)] transition-transform duration-150 ease-out data-[active=true]:border-gold/75 data-[active=true]:transition-none motion-reduce:transition-none"
          />
        </div>
      </div>

      {/* Pausa separada del arco de acción, alineada bajo la barra superior */}
      <button
        type="button"
        aria-label={lore.ui.pause}
        title={lore.ui.pause}
        data-pressed="false"
        className="touch-action-btn pointer-events-auto absolute top-[calc(max(0.75rem,env(safe-area-inset-top))+3.25rem)] right-[max(0.75rem,env(safe-area-inset-right))] size-11 border-moon/16 bg-night/48 text-moon/90 hover:border-gold/40 hover:bg-dusk/70 sm:top-[calc(max(1rem,env(safe-area-inset-top))+3.25rem)] sm:right-[max(1rem,env(safe-area-inset-right))]"
        onPointerDown={(e) => {
          e.currentTarget.dataset.pressed = 'true'
          triggerHaptic('pause')
        }}
        onPointerUp={(e) => {
          e.currentTarget.dataset.pressed = 'false'
        }}
        onPointerCancel={(e) => {
          e.currentTarget.dataset.pressed = 'false'
        }}
        onPointerLeave={(e) => {
          e.currentTarget.dataset.pressed = 'false'
        }}
        onClick={() => useGameStore.getState().setPaused(true)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Pause aria-hidden="true" size={18} />
      </button>

      {/* Arco ergonómico de acciones para el pulgar derecho */}
      <div className="pointer-events-auto absolute right-[max(1rem,calc(env(safe-area-inset-right)+0.25rem))] bottom-[max(1.25rem,calc(env(safe-area-inset-bottom)+0.5rem))] grid grid-cols-[auto_auto] items-end gap-x-3.5 gap-y-2.5 landscape:right-[max(1.25rem,calc(env(safe-area-inset-right)+0.5rem))] landscape:bottom-[max(0.875rem,calc(env(safe-area-inset-bottom)+0.35rem))] landscape:gap-x-3 landscape:gap-y-2">
        {climate && (
          <div className="col-start-2 row-start-1 justify-self-center">
            <ActionButton
              label={`${lore.ui.changeClimate} (${climate === 'frio' ? lore.ui.cold : lore.ui.hot})`}
              caption={climate === 'frio' ? lore.ui.cold : lore.ui.hot}
              haptic="climate"
              onTrigger={() => pressAction('climate')}
              className={
                climate === 'frio'
                  ? 'size-13 border-[#a8e6ff]/55 bg-[#122943]/72 text-[#c8f1ff] shadow-[0_6px_20px_rgba(88,186,255,0.24)] data-[pressed=true]:bg-[#1c3f63]/85 landscape:size-12'
                  : 'size-13 border-gold/55 bg-[#402315]/76 text-gold shadow-[0_6px_20px_rgba(244,198,106,0.24)] data-[pressed=true]:bg-[#5a321e]/88 landscape:size-12'
              }
              icon={
                climate === 'frio' ? (
                  <Snowflake aria-hidden="true" size={22} />
                ) : (
                  <Sun aria-hidden="true" size={22} />
                )
              }
            />
          </div>
        )}

        <div className="col-start-1 row-start-2 pb-1.5">
          <ActionButton
            label={lore.ui.dash}
            caption={lore.ui.dash}
            haptic={canDash ? 'dash' : 'denied'}
            dimmed={!canDash}
            onTrigger={() => pressAction('dash')}
            className="size-14 border-moon/26 bg-night/60 text-moon shadow-[0_6px_20px_rgba(8,12,32,0.45)] data-[pressed=true]:border-gold/55 data-[pressed=true]:bg-dusk/80 landscape:size-13"
            icon={<Wind aria-hidden="true" size={22} />}
          />
        </div>

        <div className="col-start-2 row-start-2">
          <ActionButton
            label={lore.ui.interact}
            caption={lore.ui.interact}
            haptic="interact"
            onTrigger={() => pressAction('interact')}
            className="size-[4.5rem] border-moon/45 bg-gold/92 text-night shadow-[0_8px_24px_rgba(244,198,106,0.34)] data-[pressed=true]:bg-moon landscape:size-16"
            icon={<Hand aria-hidden="true" size={26} strokeWidth={2.1} />}
          />
        </div>
      </div>
    </div>
  )
}
