import { Check, Copy, Download, Upload } from 'lucide-react'
import { motion } from 'motion/react'
import { useRef, useState } from 'react'
import { lore } from '../data/lore'
import { isStory, useGameStore } from '../store/gameStore'
import type { DialogueTextSize, GraphicsQuality } from '../store/preferences'
import { exportSaveCode, importSaveCode, type SaveImportError } from '../store/save'
import { SoundControl } from './SoundControl'

interface Option<T extends string> {
  value: T
  label: string
}

function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly Option<T>[]
  onChange: (next: T) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-mist">{label}</span>
      <div
        role="radiogroup"
        aria-label={label}
        className="grid gap-1 rounded-xl border border-moon/12 bg-night/70 p-1"
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      >
        {options.map((opt) => {
          const active = opt.value === value
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(opt.value)}
              className={`min-h-10 cursor-pointer rounded-lg px-2 py-1.5 text-sm font-medium transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-moon ${
                active
                  ? 'bg-gold text-night shadow-xs'
                  : 'text-mist/90 hover:bg-dusk/75 hover:text-moon'
              }`}
            >
              {opt.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const QUALITY_OPTIONS: readonly Option<GraphicsQuality>[] = [
  { value: 'high', label: lore.ui.graphicsHigh },
  { value: 'medium', label: lore.ui.graphicsMedium },
]

const DIALOGUE_SIZE_OPTIONS: readonly Option<DialogueTextSize>[] = [
  { value: 'normal', label: lore.ui.dialogueNormal },
  { value: 'large', label: lore.ui.dialogueLarge },
  { value: 'xlarge', label: lore.ui.dialogueXLarge },
]

function importErrorMessage(error: SaveImportError): string {
  if (error === 'format') return lore.ui.saveCodeFormatError
  if (error === 'checksum') return lore.ui.saveCodeChecksumError
  return lore.ui.saveCodeInvalidError
}

export function PauseMenu() {
  const {
    setPaused,
    transition,
    setShakeIntensity,
    setLowPower,
    setGraphicsQuality,
    setReducedMotion,
    setDialogueTextSize,
    setAudioOffsetMs,
    setStory,
    applyImportedProgress,
  } = useGameStore.getState()
  const story = useGameStore((s) => isStory(s.progress))
  const shake = useGameStore((s) => s.shakeIntensity)
  const lowPower = useGameStore((s) => s.lowPower)
  const graphicsQuality = useGameStore((s) => s.graphicsQuality)
  const reducedMotion = useGameStore((s) => s.reducedMotion)
  const dialogueTextSize = useGameStore((s) => s.dialogueTextSize)
  const audioOffsetMs = useGameStore((s) => s.audioOffsetMs)

  const [transferMode, setTransferMode] = useState<'export' | 'import' | null>(null)
  const [exportedCode, setExportedCode] = useState('')
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [importText, setImportText] = useState('')
  const [importError, setImportError] = useState<string | null>(null)
  const exportRef = useRef<HTMLTextAreaElement>(null)

  const offsetLabel = `${audioOffsetMs > 0 ? '+' : ''}${audioOffsetMs} ms`

  const openExport = () => {
    setImportError(null)
    setCopyState('idle')
    if (transferMode === 'export') {
      setTransferMode(null)
      return
    }
    setExportedCode(exportSaveCode(useGameStore.getState().progress))
    setTransferMode('export')
  }

  const openImport = () => {
    setImportError(null)
    setCopyState('idle')
    setTransferMode(transferMode === 'import' ? null : 'import')
  }

  const handleCopy = async () => {
    if (!exportedCode) return
    try {
      await navigator.clipboard.writeText(exportedCode)
      setCopyState('copied')
    } catch {
      const area = exportRef.current
      if (area) {
        area.focus()
        area.select()
        try {
          if (document.execCommand('copy')) {
            setCopyState('copied')
            return
          }
        } catch {
          // Si falla el copiado automático, queda seleccionado para copiar manualmente.
        }
      }
      setCopyState('failed')
    }
  }

  const handleImport = () => {
    const result = importSaveCode(importText)
    if (!result.ok) {
      setImportError(importErrorMessage(result.error))
      return
    }
    setImportError(null)
    setImportText('')
    applyImportedProgress(result.progress)
  }

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="absolute inset-0 z-40 grid place-items-center bg-night/78 pt-[max(1rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] backdrop-blur-xs"
    >
      <div className="flex max-h-[calc(100dvh-2rem)] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-moon/15 bg-[#121833]/96 shadow-[0_24px_64px_rgba(4,6,20,0.75)]">
        <div className="flex items-center justify-between border-b border-moon/10 px-5 pt-4 pb-3">
          <h2 id="pause-title" className="font-story text-3xl text-moon">
            {lore.ui.paused}
          </h2>
        </div>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-5 pt-4 pb-5">
          {/* Audio */}
          <section className="flex flex-col gap-3">
            <h3 className="text-xs font-semibold tracking-widest text-gold/85 uppercase">
              {lore.ui.sectionAudio}
            </h3>
            <SoundControl wide />
            <label className="flex flex-col gap-1 text-mist">
              <span className="flex items-center justify-between gap-2 text-sm font-medium">
                <span>{lore.ui.audioOffset}</span>
                <span className="flex items-center gap-2 font-mono text-sm text-moon">
                  {offsetLabel}
                  {audioOffsetMs !== 0 && (
                    <button
                      type="button"
                      onClick={() => setAudioOffsetMs(0)}
                      className="cursor-pointer rounded px-1.5 py-0.5 text-xs text-gold underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-gold"
                    >
                      0 ms
                    </button>
                  )}
                </span>
              </span>
              <input
                type="range" min="-250" max="250" step="5" value={audioOffsetMs}
                onChange={(e) => setAudioOffsetMs(Number(e.target.value))}
                className="h-9 accent-gold"
              />
              <span className="text-xs text-mist/80">{lore.ui.audioOffsetHint}</span>
            </label>
          </section>

          {/* Imagen y confort */}
          <section className="flex flex-col gap-3.5 border-t border-moon/10 pt-4">
            <h3 className="text-xs font-semibold tracking-widest text-gold/85 uppercase">
              {lore.ui.sectionVisuals}
            </h3>

            <div className="flex flex-col gap-1">
              <SegmentedControl
                label={lore.ui.graphicsQuality}
                value={graphicsQuality}
                options={QUALITY_OPTIONS}
                onChange={setGraphicsQuality}
              />
              <p className="text-xs text-mist/80">{lore.ui.graphicsQualityHint}</p>
            </div>

            <SegmentedControl
              label={lore.ui.dialogueSize}
              value={dialogueTextSize}
              options={DIALOGUE_SIZE_OPTIONS}
              onChange={setDialogueTextSize}
            />

            <label className="flex flex-col gap-1 text-mist">
              <span className="text-sm font-medium">{lore.ui.shake}</span>
              <input
                type="range" min="0" max="1" step="0.1" value={shake}
                onChange={(e) => setShakeIntensity(Number(e.target.value))}
                className="h-9 accent-gold"
              />
            </label>

            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm text-mist">
              <input
                type="checkbox"
                checked={reducedMotion}
                onChange={(e) => setReducedMotion(e.target.checked)}
                className="mt-0.5 size-5 shrink-0 accent-gold"
              />
              <span>
                <span className="font-medium text-moon">{lore.ui.reducedMotion}</span>
                <span className="block text-xs text-mist/80">{lore.ui.reducedMotionHint}</span>
              </span>
            </label>

            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm text-mist">
              <input
                type="checkbox"
                checked={lowPower}
                onChange={(e) => setLowPower(e.target.checked)}
                className="mt-0.5 size-5 shrink-0 accent-gold"
              />
              <span>
                <span className="font-medium text-moon">{lore.ui.lowPower}</span>
                <span className="block text-xs text-mist/80">{lore.ui.lowPowerHint}</span>
              </span>
            </label>

            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm text-mist">
              <input
                type="checkbox"
                checked={story}
                onChange={(e) => setStory(e.target.checked)}
                className="mt-0.5 size-5 shrink-0 accent-gold"
              />
              <span>
                <span className="font-medium text-moon">{lore.ui.storyMode}</span>
                <span className="block text-xs text-mist/80">{lore.ui.storyHint}</span>
              </span>
            </label>
          </section>

          {/* Exportar / Importar partida */}
          <section className="flex flex-col gap-3 border-t border-moon/10 pt-4">
            <div className="flex flex-col gap-0.5">
              <h3 className="text-xs font-semibold tracking-widest text-gold/85 uppercase">
                {lore.ui.sectionSaveTransfer}
              </h3>
              <p className="text-xs text-mist/80">{lore.ui.saveTransferHint}</p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={openExport}
                aria-expanded={transferMode === 'export'}
                className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-moon sm:gap-2 sm:px-3 sm:text-sm ${
                  transferMode === 'export'
                    ? 'border-gold/70 bg-dusk text-gold'
                    : 'border-moon/16 bg-dusk/60 text-moon hover:bg-dusk'
                }`}
              >
                <Download aria-hidden="true" size={15} className="shrink-0" />
                <span>{lore.ui.exportSave}</span>
              </button>
              <button
                type="button"
                onClick={openImport}
                aria-expanded={transferMode === 'import'}
                className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-moon sm:gap-2 sm:px-3 sm:text-sm ${
                  transferMode === 'import'
                    ? 'border-gold/70 bg-dusk text-gold'
                    : 'border-moon/16 bg-dusk/60 text-moon hover:bg-dusk'
                }`}
              >
                <Upload aria-hidden="true" size={15} className="shrink-0" />
                <span>{lore.ui.importSave}</span>
              </button>
            </div>

            {transferMode === 'export' && (
              <div className="flex flex-col gap-2 rounded-xl border border-moon/12 bg-night/70 p-3">
                <textarea
                  ref={exportRef}
                  readOnly
                  rows={3}
                  value={exportedCode}
                  aria-label={lore.ui.exportSave}
                  onFocus={(e) => e.currentTarget.select()}
                  className="w-full resize-none rounded-lg border border-moon/15 bg-night px-2.5 py-2 font-mono text-xs break-all text-moon/95 focus-visible:outline-2 focus-visible:outline-gold"
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-gold px-3.5 py-1.5 text-sm font-semibold text-night hover:bg-moon focus-visible:outline-2 focus-visible:outline-moon"
                  >
                    {copyState === 'copied' ? (
                      <Check aria-hidden="true" size={15} />
                    ) : (
                      <Copy aria-hidden="true" size={15} />
                    )}
                    <span>{copyState === 'copied' ? lore.ui.codeCopied : lore.ui.copyCode}</span>
                  </button>
                  {copyState === 'failed' && (
                    <span role="status" className="text-xs text-gold">
                      {lore.ui.copyFailed}
                    </span>
                  )}
                </div>
              </div>
            )}

            {transferMode === 'import' && (
              <div className="flex flex-col gap-2 rounded-xl border border-moon/12 bg-night/70 p-3">
                <textarea
                  rows={3}
                  value={importText}
                  onChange={(e) => {
                    setImportText(e.target.value)
                    if (importError) setImportError(null)
                  }}
                  placeholder={lore.ui.pasteCodeHint}
                  aria-label={lore.ui.importSave}
                  className="w-full resize-none rounded-lg border border-moon/15 bg-night px-2.5 py-2 font-mono text-xs text-moon placeholder:text-mist/50 focus-visible:outline-2 focus-visible:outline-gold"
                />
                {importError && (
                  <p role="alert" className="text-xs text-ember">
                    {importError}
                  </p>
                )}
                <button
                  type="button"
                  disabled={importText.trim().length === 0}
                  onClick={handleImport}
                  className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg bg-gold px-4 py-1.5 text-sm font-semibold text-night transition-colors hover:bg-moon focus-visible:outline-2 focus-visible:outline-moon disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {lore.ui.loadCode}
                </button>
              </div>
            )}
          </section>
        </div>

        <div className="grid grid-cols-2 gap-2.5 border-t border-moon/10 bg-[#121833]/96 px-5 py-3.5">
          <button type="button" onClick={() => transition('MENU')} className="game-button-quiet px-4 text-base">
            {lore.ui.quit}
          </button>
          <button type="button" autoFocus onClick={() => setPaused(false)} className="game-button px-4 text-base font-semibold">
            {lore.ui.resume}
          </button>
        </div>
      </div>
    </motion.div>
  )
}
