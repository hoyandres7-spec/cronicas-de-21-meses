import { z } from 'zod'
import { BOSS_IDS, bossSchema } from '../combat/schema'
import { dialogueSchema } from '../dialogue/schema'
import { puzzleSchema } from '../puzzles/schema'
import { RHYTHM_IDS } from '../rhythm/chart'
import { BUFF_IDS, ITEM_IDS } from '../store/items'
import { BIOMES } from '../store/save'
import { fragmentsSchema } from './fragments'
import raw from './lore.json'

const text = z.string().min(1)

export const loreSchema = z.strictObject({
  ui: z.strictObject({
    title: text,
    tagline: text,
    start: text,
    paused: text,
    resume: text,
    quit: text,
    pause: text,
    dash: text,
    interact: text,
    shake: text,
    controls: text,
    canvasLabel: text,
    newGame: text,
    overwrite: text,
    keep: text,
    confirmNew: text,
    energy: text,
    fragments: text,
    mamoncillos: text,
    inventory: text,
    inventoryEmpty: text,
    codex: text,
    gallery: text,
    constellation: text,
    lockedFragment: text,
    time: text,
    timeValue: text,
    locked: text,
    close: text,
    saveFailed: text,
    continueHint: text,
    use: text,
    skip: text,
    pageNext: text,
    pageBack: text,
    volume: text,
    mute: text,
    unmute: text,
    storyMode: text,
    storyHint: text,
    calm: text,
    talk: text,
    talkHint: text,
    remember: text,
    rememberHint: text,
    item: text,
    itemHint: text,
    guard: text,
    guardHint: text,
    tuneAction: text,
    tuneHint: text,
    back: text,
    noMemories: text,
    noItems: text,
    retry: text,
    withdraw: text,
    tuneHelp: text,
    tuneFail: text,
    dodgeHelp: text,
    dodgeClimate: text,
    armorLabel: text,
    stanceHot: text,
    stanceCold: text,
    offerName: text,
    offerEffect: text,
    bossWaits: text,
    spent: text,
    lightsMissing: text,
    melodyLost: text,
    melodyDone: text,
    perfect: text,
    good: text,
    miss: text,
    combo: text,
    bestCombo: text,
    accuracy: text,
    songPassed: text,
    songFailed: text,
    songNeeds: text,
    again: text,
    rhythmHelp: text,
    onIce: text,
    inIce: text,
    needWarmth: text,
    cold: text,
    hot: text,
    changeClimate: text,
    exhausted: text,
    mission: text,
    cluesMissing: text,
    chooseClue: text,
    revealed: text,
    map: text,
    unknownZone: text,
    unknownHint: text,
    missingFragments: text,
    missingMamoncillos: text,
    travel: text,
    sealed: text,
    check: text,
    leave: text,
    previous: text,
    next: text,
    moveUp: text,
    moveDown: text,
    lamp: text,
    alreadySolved: text,
    gotItem: text,
    gotMamoncillo: text,
    gotFragment: text,
  }),
  items: z.record(z.enum(ITEM_IDS), z.strictObject({ name: text, description: text, effect: text })),
  biomes: z.record(z.enum(BIOMES), z.strictObject({ name: text, subtitle: text })),
  rhythm: z.record(z.enum(RHYTHM_IDS), z.strictObject({ title: text, success: text })),
  bosses: z.record(z.enum(BOSS_IDS), bossSchema),
  combat: z.strictObject({ armor: text, broken: text, counter: text, offer: text, combo: text }),
  combatItems: z.record(z.enum(ITEM_IDS), text),
  letter: z.strictObject({
    title: text, open: text, close: text, cover: text, index: text,
    /**
     * FINAL_SECRET_MESSAGE: la dedicatoria personal de Miguel.
     * Se escribe en `lore.json`, en `letter.FINAL_SECRET_MESSAGE`. Cada texto
     * de la lista es una página; `\\n` separa los párrafos.
     */
    FINAL_SECRET_MESSAGE: z.array(text).min(1),
  }),
  credits: z.strictObject({ made: text, bosses: text, on: text, back: text, read: text, lines: z.array(text).min(1) }),
  constellation: z.array(text).length(3),
  fragments: fragmentsSchema,
  buffs: z.record(z.enum(BUFF_IDS), text),
  speakers: z.record(text, z.strictObject({ name: text, pitch: z.number().positive() })),
  dialogues: z.record(text, dialogueSchema),
  puzzles: z.record(text, puzzleSchema),
}).superRefine((data, ctx) => {
  for (const [id, dialogue] of Object.entries(data.dialogues)) {
    for (const node of Object.values(dialogue.nodes)) {
      if (!(node.speaker in data.speakers)) ctx.addIssue({ code: 'custom', message: `${id}: hablante desconocido ${node.speaker}` })
    }
  }
})

export type Lore = z.infer<typeof loreSchema>
export const lore: Lore = loreSchema.parse(raw)

/** Sustituye `{clave}` en un texto de la interfaz. */
export const fill = (template: string, values: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole))
