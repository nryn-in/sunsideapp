import { useRef, type ReactNode } from 'react'
import { CalendarDays, Clock, Flag, X } from 'lucide-react'
import { fmtDay } from '../lib/time'

interface RowProps {
  icon: ReactNode
  label: string
  display: string
  muted?: boolean
  type: 'date' | 'time'
  value: string
  onChange: (v: string) => void
  onClear?: () => void
}

/** A large tappable row; the native date/time picker sits invisibly on top of it. */
function PickerRow({ icon, label, display, muted, type, value, onChange, onClear }: RowProps) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="relative flex h-16 items-center gap-3 rounded-2xl bg-stone-100 px-4 transition focus-within:ring-1 focus-within:ring-stone-300 hover:bg-stone-200/60">
      <span className="text-stone-500">{icon}</span>
      <span className="text-[15px] text-stone-500">{label}</span>
      <span className={`ml-auto text-[17px] tabular-nums ${muted ? 'text-stone-400' : 'font-medium text-stone-900'}`}>{display}</span>
      <input
        ref={ref}
        type={type}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        onClick={() => {
          try {
            ref.current?.showPicker()
          } catch {
            /* older browsers open the picker on tap anyway */
          }
        }}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none text-base opacity-0"
      />
      {onClear && (
        <button
          type="button"
          onClick={onClear}
          aria-label={`Clear ${label.toLowerCase()}`}
          className="relative z-10 -mr-2 flex h-9 w-9 items-center justify-center rounded-full text-stone-400 transition hover:bg-stone-200 hover:text-stone-700"
        >
          <X size={16} />
        </button>
      )}
    </div>
  )
}

interface Props {
  date: string
  start: string
  end: string
  onChange: (patch: { date?: string; start?: string; end?: string }) => void
}

export default function WhenStep({ date, start, end, onChange }: Props) {
  return (
    <div>
      <div className="space-y-3">
        <PickerRow
          icon={<CalendarDays size={20} />}
          label="Date"
          display={fmtDay(date)}
          type="date"
          value={date}
          onChange={(v) => v && onChange({ date: v })}
        />
        <PickerRow
          icon={<Clock size={20} />}
          label="Departs"
          display={start}
          type="time"
          value={start}
          onChange={(v) => v && onChange({ start: v })}
        />
        <PickerRow
          icon={<Flag size={20} />}
          label="Arrives"
          display={end || 'Optional'}
          muted={!end}
          type="time"
          value={end}
          onChange={(v) => onChange({ end: v })}
          onClear={end ? () => onChange({ end: '' }) : undefined}
        />
      </div>
      <p className="mt-4 px-1 text-sm leading-relaxed text-stone-500">
        Use local times, as on your ticket. Leave arrival empty and we&rsquo;ll estimate it.
      </p>
    </div>
  )
}
