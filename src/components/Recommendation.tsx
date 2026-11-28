import type { Mode, Prefer, Recommendation as Rec } from '../lib/sunside'
import { SIDE_COLOR } from './colors'

interface Props {
  rec: Rec
  mode: Mode
  prefer: Prefer
  note?: string
  summary: string
}

const HINT: Record<Mode, Record<'left' | 'right', string>> = {
  flight: {
    left: 'Window seat A (left side when facing the cockpit).',
    right: 'Window seat F / J / K, the last letter in the row (right side when facing the cockpit).',
  },
  bus: {
    left: 'Left side facing forward. In India this is usually the door side.',
    right: 'Right side facing forward. In India this is usually the driver side.',
  },
  train: {
    left: 'Left side in the direction of travel. If your seat faces backwards, take the opposite window.',
    right: 'Right side in the direction of travel. If your seat faces backwards, take the opposite window.',
  },
}

export default function Recommendation({ rec, mode, prefer, note, summary }: Props) {
  const color = rec.side ? SIDE_COLOR[rec.side] : '#57534e'
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
      <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">{summary}</div>
      <div className="mt-2 flex items-center gap-3">
        {rec.side && (
          <div
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-2xl font-black text-white"
            style={{ background: color }}
          >
            {rec.side === 'left' ? 'L' : 'R'}
          </div>
        )}
        <div>
          <div className="text-2xl font-extrabold leading-tight" style={{ color }}>{rec.headline}</div>
          <div className="text-sm text-stone-600">{rec.detail}</div>
        </div>
      </div>

      {rec.side && (
        <>
          <div className="mt-4">
            <div className="mb-1 flex justify-between text-xs text-stone-500">
              <span>Left side sun {Math.round(rec.leftShare * 100)}%</span>
              <span>Right side sun {Math.round(rec.rightShare * 100)}%</span>
            </div>
            <div className="flex h-3 overflow-hidden rounded-full bg-stone-100">
              <div style={{ width: `${rec.leftShare * 100}%`, background: SIDE_COLOR.left }} />
              <div style={{ width: `${rec.rightShare * 100}%`, background: SIDE_COLOR.right }} />
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs text-stone-600">
              <div className="rounded-lg bg-stone-50 py-1.5"><b className="block text-sm text-stone-900">{rec.leftMinutes}m</b>sun on left</div>
              <div className="rounded-lg bg-stone-50 py-1.5"><b className="block text-sm text-stone-900">{rec.rightMinutes}m</b>sun on right</div>
              <div className="rounded-lg bg-stone-50 py-1.5"><b className="block text-sm text-stone-900">{rec.daylightMinutes}m</b>daylight</div>
            </div>
          </div>
          <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            💺 {HINT[mode][rec.side]}
            {prefer === 'avoid' && rec.confidence === 'weak' && ' An aisle seat may be the safest choice.'}
          </p>
        </>
      )}
      {note && <p className="mt-3 text-xs text-stone-500">ⓘ {note}</p>}
    </div>
  )
}
