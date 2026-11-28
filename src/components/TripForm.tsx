import PlaceInput from './PlaceInput'
import type { Place } from '../lib/routing'
import type { Mode, Prefer } from '../lib/sunside'

export interface TripInput {
  mode: Mode
  from: Place | null
  to: Place | null
  date: string
  start: string
  end: string
  prefer: Prefer
}

interface Props {
  value: TripInput
  onChange: (v: TripInput) => void
  onSubmit: () => void
  loading: boolean
}

const MODES: { id: Mode; label: string; icon: string }[] = [
  { id: 'bus', label: 'Bus', icon: '🚌' },
  { id: 'train', label: 'Train', icon: '🚆' },
  { id: 'flight', label: 'Flight', icon: '✈️' },
]

export default function TripForm({ value: v, onChange, onSubmit, loading }: Props) {
  const set = <K extends keyof TripInput>(k: K, val: TripInput[K]) => onChange({ ...v, [k]: val })
  const flight = v.mode === 'flight'
  const inputCls =
    'w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-base outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200'
  const labelCls = 'block text-xs font-semibold uppercase tracking-wide text-stone-500 mb-1'

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-stone-100 p-1">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => set('mode', m.id)}
            className={`rounded-xl py-2 text-sm font-semibold transition ${
              v.mode === m.id ? 'bg-white shadow text-stone-900' : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            <span className="mr-1">{m.icon}</span>
            {m.label}
          </button>
        ))}
      </div>

      <PlaceInput
        label="From"
        value={v.from}
        onChange={(p) => set('from', p)}
        airportsOnly={flight}
        placeholder={flight ? 'City or airport code, e.g. DEL' : 'City, bus stand or station'}
      />
      <div className="flex justify-center -my-2">
        <button
          type="button"
          title="Swap"
          onClick={() => onChange({ ...v, from: v.to, to: v.from })}
          className="rounded-full border border-stone-200 bg-white px-3 py-1 text-sm text-stone-500 hover:bg-stone-50"
        >
          ⇅
        </button>
      </div>
      <PlaceInput
        label="To"
        value={v.to}
        onChange={(p) => set('to', p)}
        airportsOnly={flight}
        placeholder={flight ? 'e.g. BOM' : 'Destination'}
      />

      <div className="grid grid-cols-2 gap-2">
        <div className="col-span-2">
          <label className={labelCls}>Date</label>
          <input type="date" className={inputCls} value={v.date} onChange={(e) => set('date', e.target.value)} required />
        </div>
        <div>
          <label className={labelCls}>Departs</label>
          <input type="time" className={inputCls} value={v.start} onChange={(e) => set('start', e.target.value)} required />
        </div>
        <div>
          <label className={labelCls}>Arrives <span className="normal-case font-normal">(optional)</span></label>
          <input type="time" className={inputCls} value={v.end} onChange={(e) => set('end', e.target.value)} />
        </div>
      </div>
      <p className="-mt-2 text-xs text-stone-500">
        Times are local at each end{flight ? ' (departure at origin, arrival at destination)' : ''}. Leave arrival empty to estimate it.
      </p>

      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-stone-100 p-1">
        {(['avoid', 'seek'] as Prefer[]).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => set('prefer', p)}
            className={`rounded-xl py-2 text-sm font-semibold transition ${
              v.prefer === p ? 'bg-white shadow text-stone-900' : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            {p === 'avoid' ? '😎 Avoid the sun' : '🌅 I want the sun'}
          </button>
        ))}
      </div>

      <button
        type="submit"
        disabled={loading || !v.from || !v.to}
        className="w-full rounded-2xl bg-amber-500 py-3 text-base font-bold text-white shadow-sm transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:bg-stone-300"
      >
        {loading ? 'Working out the sun…' : 'Find my side'}
      </button>
    </form>
  )
}
