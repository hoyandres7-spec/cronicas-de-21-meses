import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useGameStore } from '../store/gameStore'
import { newProgress } from '../store/save'
import type { Input } from './Input'
import { MapScene } from './MapScene'
import type { TileMapData } from './TileMap'

function makeInput(dir: { x: number; y: number }, dash = false): Input {
  return {
    direction: () => dir,
    wasPressed: (action: string) => action === 'dash' && dash,
    endStep: () => {},
  } as unknown as Input
}

function makeMockCtx() {
  const rec = { saves: 0, restores: 0, ellipses: 0 }
  const grad = { addColorStop: () => {} }
  const noop = () => {}
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    imageSmoothingEnabled: true,
    setTransform: noop,
    clearRect: noop,
    fillRect: noop,
    drawImage: noop,
    save: () => { rec.saves += 1 },
    restore: () => { rec.restores += 1 },
    translate: noop,
    scale: noop,
    rotate: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: () => { rec.ellipses += 1 },
    fill: noop,
    stroke: noop,
    createRadialGradient: () => grad,
    createLinearGradient: () => grad,
    createConicGradient: () => grad,
  } as unknown as CanvasRenderingContext2D
  return { ctx, rec }
}

function flatMap(id: 'clima' | 'fruteria', ground: 'path' | 'plaza' | 'grass'): TileMapData {
  const cols = 30
  const rows = 20
  const cells = cols * rows
  return {
    id,
    cols,
    rows,
    spawn: { x: 10, y: 10 },
    ground: Array.from({ length: cells }, () => ground),
    decoration: Array.from({ length: cells }, () => 'none'),
    collision: new Uint8Array(cells),
    objects: [],
    pickups: [],
    bridges: [],
  }
}

describe('game feel en MapScene', () => {
  beforeEach(() => {
    vi.stubGlobal('document', {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => makeMockCtx().ctx,
      }),
    })
    useGameStore.setState({
      state: 'EXPLORING',
      paused: false,
      panel: null,
      transit: null,
      climate: null,
      progress: newProgress(),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('anticipa la cámara hacia la dirección de movimiento sin escribir en el store React', () => {
    const scene = new MapScene(flatMap('fruteria', 'path'))
    const view = { x: 0, y: 0 }
    const size = { w: 640, h: 360 }
    let storeWrites = 0
    const unsub = useGameStore.subscribe(() => { storeWrites += 1 })

    for (let i = 0; i < 45; i++) scene.update(1 / 60, makeInput({ x: 1, y: 0 }), view, size)
    expect(scene.focus.x - scene.position.x).toBeGreaterThan(10)
    expect(storeWrites).toBe(0)

    // Al detenerse, la anticipación regresa suavemente a cero.
    for (let i = 0; i < 90; i++) scene.update(1 / 60, makeInput({ x: 0, y: 0 }), view, size)
    expect(Math.abs(scene.focus.x - scene.position.x)).toBeLessThan(1.5)
    expect(storeWrites).toBe(0)

    // Con reducir movimiento (density < 1), no hay anticipación lateral.
    scene.particles.density = 0.25
    for (let i = 0; i < 30; i++) scene.update(1 / 60, makeInput({ x: 1, y: 0 }), view, size)
    expect(scene.focus.x - scene.position.x).toBe(0)
    unsub()
  })

  it('deja huellas temporales en nieve y tierra, no en piedra plaza, con tope fijo y expiración', () => {
    const view = { x: 0, y: 0 }
    const size = { w: 640, h: 360 }

    // Clima frío -> huellas en nieve.
    const snowScene = new MapScene(flatMap('clima', 'grass'))
    useGameStore.getState().setClimate('frio')
    for (let i = 0; i < 60; i++) snowScene.update(1 / 60, makeInput({ x: 1, y: 0 }), view, size)
    expect(snowScene.activeFootprints).toBeGreaterThan(0)
    const { ctx, rec } = makeMockCtx()
    snowScene.render(ctx, view, size)
    expect(rec.saves).toBe(rec.restores)
    expect(rec.ellipses).toBeGreaterThan(0)

    // Expiran tras ~5.5 s.
    for (let i = 0; i < 400; i++) snowScene.update(1 / 60, makeInput({ x: 0, y: 0 }), view, size)
    expect(snowScene.activeFootprints).toBe(0)

    // Piedra plaza no deja huellas.
    const plazaScene = new MapScene(flatMap('fruteria', 'plaza'))
    for (let i = 0; i < 60; i++) plazaScene.update(1 / 60, makeInput({ x: 1, y: 0 }), view, size)
    expect(plazaScene.activeFootprints).toBe(0)
  })

  it('emite polvo al arrancar/frenar y micro screen shake en dash y fragmentos', () => {
    const data = flatMap('fruteria', 'path')
    data.pickups.push({ id: 'f1', x: 11, y: 10, loot: { type: 'fragment', id: 1 } })
    const scene = new MapScene(data)
    scene.particles.density = 1
    const view = { x: 0, y: 0 }
    const size = { w: 640, h: 360 }

    // Arrancar genera polvo.
    const beforeStart = scene.particles.active
    scene.update(1 / 60, makeInput({ x: 1, y: 0 }), view, size)
    expect(scene.particles.active).toBeGreaterThan(beforeStart)

    // Dash pide micro screen shake y no se pierde al ser menor que un golpe.
    scene.update(1 / 60, makeInput({ x: 1, y: 0 }, true), view, size)
    expect(scene.pendingShake).toEqual({ strength: 2.2, seconds: 0.14 })

    // Recoger un fragmento al avanzar dispara un shake más marcado (2.8).
    scene.pendingShake = null
    for (let i = 0; i < 30; i++) scene.update(1 / 60, makeInput({ x: 1, y: 0 }), view, size)
    expect(scene.pendingShake).toEqual({ strength: 2.8, seconds: 0.22 })
  })
})
