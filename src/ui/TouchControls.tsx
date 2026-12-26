import { type PointerEvent, useEffect, useRef } from 'react'
import { lore } from '../data/lore'
import { stickDirection, touch } from '../engine/touch'
import { useGameStore } from '../store/gameStore'

const RADIUS = 44

/** Solo aparece en pantallas sin puntero preciso. */
export function TouchControls() {
  const knob = useRef<HTMLSpanElement>(null)
  const climate = useGameStore((s) => s.climate)
  const pointer = useRef<number | null>(null)

  const release = () => {
    pointer.current = null
    touch.direction = { x: 0, y: 0 }
    if (knob.current) knob.current.style.transform = ''
  }
  useEffect(() => () => {
    touch.direction = { x: 0, y: 0 }
    touch.pressed.clear()
  }, [])

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== event.pointerId) return
    const box = event.currentTarget.getBoundingClientRect()
    const dx = event.clientX - box.left - box.width / 2
    const dy = event.clientY - box.top - box.height / 2
    touch.direction = stickDirection(dx, dy, RADIUS)
    const limit = Math.min(1, RADIUS / (Math.hypot(dx, dy) || 1))
    if (knob.current) knob.current.style.transform = `translate(${dx * limit}px, ${dy * limit}px)`
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden touch-none items-end justify-between p-5 select-none pointer-coarse:flex">
      <div
        aria-hidden="true"
        className="pointer-events-auto grid size-32 place-items-center rounded-full border-2 border-mist/50 bg-night/50"
        onPointerDown={(e) => {
          if (pointer.current !== null) return
          pointer.current = e.pointerId
          e.currentTarget.setPointerCapture(e.pointerId)
          move(e)
        }}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <span ref={knob} className="size-14 rounded-full bg-mist/80" />
      </div>
      <div className="pointer-events-auto flex gap-3">
        <button type="button" className="game-button-quiet" onClick={() => useGameStore.getState().setPaused(true)}>{lore.ui.pause}</button>
        {climate && <button type="button" className="game-button-quiet" onPointerDown={() => touch.pressed.add('climate')}>{lore.ui.changeClimate}</button>}
        <button type="button" className="game-button-quiet" onPointerDown={() => touch.pressed.add('dash')}>{lore.ui.dash}</button>
        <button type="button" className="game-button" onPointerDown={() => touch.pressed.add('interact')}>{lore.ui.interact}</button>
      </div>
    </div>
  )
}
