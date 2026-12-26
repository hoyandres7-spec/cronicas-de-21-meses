import type { ItemId } from '../store/items'

const ART: Record<ItemId, React.ReactNode> = {
  cafe: <><path d="M12 24h26v10a10 10 0 0 1-10 10h-6a10 10 0 0 1-10-10z" fill="#f3f0ff" /><path d="M38 27h4a5 5 0 0 1 0 11h-5" fill="none" stroke="#f3f0ff" strokeWidth="3" /><ellipse cx="25" cy="24" rx="13" ry="4" fill="#5a3426" /><path d="M20 16q-4-4 0-8M29 16q-4-4 0-8" fill="none" stroke="#b9c3e2" strokeWidth="2.5" strokeLinecap="round" /></>,
  helado: <><path d="M17 28h22l-11 24z" fill="#c98f55" /><path d="M20 33l12 10M36 33l-11 11" stroke="#93613b" strokeWidth="1.5" /><circle cx="22" cy="23" r="9" fill="#e59a8b" /><circle cx="34" cy="23" r="9" fill="#a9c86a" /><circle cx="28" cy="14" r="9" fill="#f7e3b5" /></>,
  pasta: <><ellipse cx="28" cy="36" rx="22" ry="11" fill="#f3f0ff" /><ellipse cx="28" cy="33" rx="16" ry="7" fill="#f4c66a" /><path d="M14 32q7-10 14 0t14-1M18 28q8-8 18 1" fill="none" stroke="#d99a3f" strokeWidth="2" /><circle cx="28" cy="26" r="5" fill="#c9584f" /><path d="M31 22l5-4" stroke="#55783f" strokeWidth="3" strokeLinecap="round" /></>,
  pasiflora: <><path d="M20 20h16v24a5 5 0 0 1-5 5h-6a5 5 0 0 1-5-5z" fill="#7a5aa6" /><path d="M22 34h12v9h-12z" fill="#e8dcff" /><path d="M23 8h10v12h-10z" fill="#27304f" stroke="#b9c3e2" strokeWidth="1.5" /><path d="M28 36q4 4 0 6q-4-2 0-6" fill="#7a5aa6" /></>,
  bolsa: <><path d="M15 18h26q5 14 1 31h-28q-4-17 1-31" fill="#c9584f" /><path d="M22 8h12v10h-12z" fill="#97403f" /><path d="M20 26h16M20 33h16M20 40h16" stroke="#e59a8b" strokeWidth="2.5" strokeLinecap="round" /></>,
}

export function ItemIcon({ id, className = 'size-14' }: { id: ItemId; className?: string }) {
  return <svg viewBox="0 0 56 56" aria-hidden="true" className={className}>{ART[id]}</svg>
}
