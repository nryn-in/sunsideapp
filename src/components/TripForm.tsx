import PlaceInput from './PlaceInput'
import { inputCls, labelCls } from './ui'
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

function Segmented<T extends string>({ options, value, onChange }: { options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-4 text-sm">
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          className={`pb-0.5 transition ${value === id ? 'border-b-2 border-stone-900 font-medium text-stone-900' : 'text-stone-400 hover:text-stone-700'}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}


export default function TripForm({ value: v, onChange, onSubmit, loading }: Props) {
  const set = <K extends keyof TripInput>(k: K, val: TripInput[K]) => onChange({ ...v, [k]: val })
  const flight = v.mode === 'flight'

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <Segmented<Mode>
        options={[['bus', 'Bus'], ['train', 'Train'], ['flight', 'Flight']]}
        value={v.mode}
        onChange={(m) => set('mode', m)}
      />

      <div className="relative space-y-2">
        <PlaceInput label="From" value={v.from} onChange={(p) => set('from', p)} airportsOnly={flight}
          placeholder={flight ? 'Airport or code' : 'City or stop'} />
        <PlaceInput label="To" value={v.to} onChange={(p) => set('to', p)} airportsOnly={flight}
          placeholder={flight ? 'Airport or code' : 'City or stop'} />
        <button
          type="button"
          title="Swap"
          aria-label="Swap from and to"
          onClick={() => onChange({ ...v, from: v.to, to: v.from })}
          className="absolute right-2 top-[62px] z-10 rounded-full bg-surface px-1.5 text-stone-400 hover:text-stone-900"
        >
          ⇅
        </button>
      </div>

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
          <label className={labelCls}>Arrives (optional)</label>
          <input type="time" className={inputCls} value={v.end} onChange={(e) => set('end', e.target.value)} />
        </div>
      </div>

      <Segmented<Prefer>
        options={[['avoid', 'Avoid sun'], ['seek', 'Want sun']]}
        value={v.prefer}
        onChange={(p) => set('prefer', p)}
      />

      <button
        type="submit"
        disabled={loading || !v.from || !v.to}
        className="w-full rounded-lg bg-stone-900 py-2.5 text-[15px] font-medium text-stone-50 transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-30"
      >
        {loading ? 'Calculating…' : 'Find my side'}
      </button>
    </form>
  )
}
