import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { useGameStore } from '../store/gameStore'

export function Notice() {
  const notice = useGameStore((s) => s.notice)
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => useGameStore.setState({ notice: null }), 2600)
    return () => clearTimeout(timer)
  }, [notice])
  return (
    <div role="status" className="pointer-events-none absolute inset-x-0 top-20 flex justify-center">
      <AnimatePresence mode="wait">
        {notice && (
          <motion.p
            key={notice.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
            className="rounded-md bg-night/90 px-5 py-2 text-lg"
          >
            {notice.text}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
