import type { Mode, Recommendation as Rec } from '../lib/sunside'
import { SIDE_COLOR } from './colors'

interface Props {
  rec: Rec
  mode: Mode
  note?: string
  summary: string
}

const HINT: Record<Mode, Record<'left' | 'right', string>> = {
  flight: { left: 'Window seat A', right: 'Window seat F / K' },
  bus: { left: 'Door side in India', right: 'Driver side in India' },
  train: { left: 'Facing forward', right: 'Facing forward' },
}

export default function Recommendation({ rec, mode, note, summary }: Props) {
  return (
    <div className="space-y-3">
      <div className="text-xs text-stone-500">{summary}</div>
      {rec.side ? (
        <div className="text-4xl font-semibold tracking-tight">
          Sit <span style={{ color: SIDE_COLOR[rec.side] }}>{rec.side}</span>
        </div>
      ) : (
        <div className="text-2xl font-semibold tracking-tight">{rec.headline}</div>
      )}
      <p className="text-sm text-stone-500">
        {rec.detail}
        {rec.side && <> {HINT[mode][rec.side]}.</>}
      </p>
      {rec.side && (
        <div>
          <div className="flex h-1.5 overflow-hidden rounded-full bg-stone-100">
            <div style={{ width: `${rec.leftShare * 100}%`, background: SIDE_COLOR.left }} />
            <div style={{ width: `${rec.rightShare * 100}%`, background: SIDE_COLOR.right }} />
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-stone-400">
            <span>Left {Math.round(rec.leftShare * 100)}%</span>
            <span>Right {Math.round(rec.rightShare * 100)}%</span>
          </div>
        </div>
      )}
      {note && <p className="text-[11px] leading-relaxed text-stone-400">{note}</p>}
    </div>
  )
}
