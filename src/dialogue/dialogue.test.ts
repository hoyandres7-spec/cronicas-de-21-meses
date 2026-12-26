import { beforeEach, describe, expect, it } from 'vitest'
import { lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'
import { entryNode, revealTimes, visibleCount } from './runner'
import { dialogueSchema } from './schema'

const s = () => useGameStore.getState()

describe('máquina de escribir', () => {
  it('muestra todo en orden y pausa en la puntuación', () => {
    const plain = revealTimes('abcd')
    const paused = revealTimes('a. d')
    expect(visibleCount(plain, 0)).toBe(1)
    expect(visibleCount(plain, 99)).toBe(4)
    expect(paused.at(-1)).toBeGreaterThan((plain.at(-1) ?? 0) + 0.2)
    expect(revealTimes('hola', 2).at(-1)).toBeCloseTo((revealTimes('hola').at(-1) ?? 0) / 2)
  })
})

describe('diálogos', () => {
  beforeEach(() => {
    useGameStore.setState({ state: 'MENU', dialogue: null })
    s().begin()
  })

  it('una elección guarda la decisión y cambia el siguiente saludo', () => {
    expect(s().startDialogue('lumbre')).toBe(true)
    expect(s().state).toBe('DIALOGUE')
    let guard = 0
    while (s().dialogue && guard++ < 30) {
      const { id, node } = s().dialogue ?? { id: '', node: '' }
      s().advanceDialogue(lore.dialogues[id]?.nodes[node]?.choices ? 0 : undefined)
    }
    expect(s().state).toBe('EXPLORING')
    expect(s().progress.decisions['lumbre']).toBeDefined()
    const d = lore.dialogues['lumbre']
    if (!d) throw new Error('falta el diálogo')
    expect(entryNode(d, s().progress.decisions)).not.toBe(d.start)
  })

  it('no avanza sin elegir cuando hay opciones', () => {
    const [id, dialogue] = Object.entries(lore.dialogues).find(([, d]) => Object.values(d.nodes).some((n) => n.choices)) ?? []
    if (!id || !dialogue) throw new Error('faltan opciones')
    const node = Object.entries(dialogue.nodes).find(([, n]) => n.choices)?.[0] ?? ''
    s().startDialogue(id)
    useGameStore.setState({ dialogue: { id, node } })
    s().advanceDialogue()
    s().advanceDialogue(99)
    expect(s().dialogue).toEqual({ id, node })
  })

  it('rechaza ramas rotas y diálogos inexistentes', () => {
    expect(s().startDialogue('no-existe')).toBe(false)
    const node = { speaker: 'vanesa', mood: 'feliz', text: 'x', next: 'nada' }
    expect(dialogueSchema.safeParse({ start: 'a', nodes: { a: node } }).success).toBe(false)
  })
})
