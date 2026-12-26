import { useState } from 'react'
import { lore } from '../data/lore'
import { useGameStore } from '../store/gameStore'
import { ITEM_IDS, ITEM_RULES, isUseful } from '../store/items'
import { MAX_ENERGY } from '../store/save'
import { ItemIcon } from './ItemIcon'

export function Inventory() {
  const inventory = useGameStore((s) => s.progress.inventory)
  const mamoncillos = useGameStore((s) => s.progress.mamoncillos)
  const energy = useGameStore((s) => s.progress.energy)
  const [selected, setSelected] = useState<(typeof ITEM_IDS)[number] | null>(null)
  const owned = ITEM_IDS.filter((id) => (inventory[id] ?? 0) > 0)
  const current = selected && owned.includes(selected) ? selected : owned[0]
  const item = current && lore.items[current]

  return (
    <div className="flex flex-col gap-5">
      <ul className="grid grid-cols-5 gap-2">
        {ITEM_IDS.map((id) => {
          const amount = inventory[id] ?? 0
          return (
            <li key={id}>
              {amount > 0 ? (
                <button
                  type="button" aria-pressed={id === current} aria-label={`${lore.items[id]?.name}: ${amount}`}
                  onClick={() => setSelected(id)} onFocus={() => setSelected(id)}
                  className={`relative grid aspect-square w-full cursor-pointer place-items-center rounded-lg border-2 bg-dusk ${id === current ? 'border-gold' : 'border-transparent'}`}
                >
                  <ItemIcon id={id} />
                  <span className="absolute right-2 bottom-1">{amount}</span>
                </button>
              ) : <div className="aspect-square rounded-lg border-2 border-dashed border-dusk" />}
            </li>
          )
        })}
      </ul>
      {current && item ? (
        <div className="min-h-36">
          <h3 className="font-story text-2xl">{item.name}</h3>
          <p className="mt-1 text-lg text-mist">{item.description}</p>
          <p className="mt-2">{item.effect}</p>
          {ITEM_RULES[current].consumable && (
            <button
              type="button" disabled={!isUseful(current, energy, MAX_ENERGY)} onClick={() => useGameStore.getState().useItem(current)}
              className="game-button mt-4 disabled:cursor-not-allowed disabled:bg-dusk disabled:text-mist"
            >
              {lore.ui.use}
            </button>
          )}
        </div>
      ) : <p className="text-lg text-mist">{lore.ui.inventoryEmpty}</p>}
      <p className="flex items-center gap-2 border-t border-dusk pt-4">
        <span aria-hidden="true" className="size-4 rounded-full border-2 border-leaf-dark bg-leaf" />
        {lore.ui.mamoncillos}: {mamoncillos}
      </p>
    </div>
  )
}
