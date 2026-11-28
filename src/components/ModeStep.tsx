import { Bus, Check, ChevronRight, Plane, TrainFront } from 'lucide-react'
import type { Mode } from '../lib/sunside'

const MODES: { id: Mode; label: string; Icon: typeof Bus }[] = [
  { id: 'bus', label: 'Bus', Icon: Bus },
  { id: 'train', label: 'Train', Icon: TrainFront },
  { id: 'flight', label: 'Flight', Icon: Plane },
]

export default function ModeStep({ value, onPick }: { value: Mode | null; onPick: (m: Mode) => void }) {
  return (
    <div className="space-y-3">
      {MODES.map(({ id, label, Icon }) => {
        const on = value === id
        return (
          <button
            key={id}
            type="button"
            onClick={() => onPick(id)}
            className={`group flex w-full items-center gap-4 rounded-2xl border px-4 py-4 text-left transition active:scale-[0.99] ${
              on ? 'border-stone-900' : 'border-stone-200 hover:border-stone-300'
            }`}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
              <Icon size={22} strokeWidth={1.75} />
            </span>
            <span className="flex-1 text-lg font-medium">{label}</span>
            {on ? (
              <Check size={20} className="text-stone-900" />
            ) : (
              <ChevronRight size={20} className="text-stone-300 transition group-hover:translate-x-0.5 group-hover:text-stone-500" />
            )}
          </button>
        )
      })}
    </div>
  )
}
