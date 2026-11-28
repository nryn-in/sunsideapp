import type { Analysis, Sample } from '../lib/sunside'
import { fmtTime } from '../lib/time'
import { SIDE_COLOR, SIDE_LABEL } from './colors'

interface Props {
  analysis: Analysis
  tz: string
  index: number
  onIndex: (i: number) => void
}

const cardinal = (deg: number) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8]

function Row({ samples, side, label }: { samples: Sample[]; side: 'left' | 'right'; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="w-14 shrink-0 text-right text-xs font-semibold text-stone-500">{label}</div>
      <div className="flex h-7 flex-1 overflow-hidden rounded-lg bg-stone-100">
        {samples.map((s, i) => {
          const hit = s.side !== 'night' && (side === 'left' ? s.rel < 0 : s.rel >= 0)
          const bg = s.side === 'night' ? '#1e293b' : hit ? SIDE_COLOR[side] : 'transparent'
          const op = s.side === 'night' ? 0.85 : hit ? 0.12 + 0.88 * s.intensity : 1
          return <div key={i} className="h-full flex-1" style={{ background: bg, opacity: op }} />
        })}
      </div>
    </div>
  )
}

export default function SunTimeline({ analysis, tz, index, onIndex }: Props) {
  const { samples, events } = analysis
  const s = samples[index]
  const first = samples[0].t.getTime()
  const span = samples[samples.length - 1].t.getTime() - first || 1
  const ticks = 5

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">Sun timeline</h2>
        <div className="flex flex-wrap gap-3 text-xs text-stone-600">
          <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: SIDE_COLOR.left }} />Sun on left</span>
          <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: SIDE_COLOR.right }} />Sun on right</span>
          <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: SIDE_COLOR.night }} />Night</span>
          <span className="text-stone-400">Darker = stronger glare</span>
        </div>
      </div>

      <div className="relative space-y-1.5">
        <Row samples={samples} side="left" label="Left" />
        <Row samples={samples} side="right" label="Right" />
        <div
          className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-stone-900"
          style={{ left: `calc(3.5rem + 0.5rem + (100% - 4rem) * ${index / (samples.length - 1)})` }}
        />
      </div>

      <div className="pl-16">
        <input
          type="range"
          min={0}
          max={samples.length - 1}
          value={index}
          onChange={(e) => onIndex(Number(e.target.value))}
          className="w-full accent-amber-500"
          aria-label="Journey time"
        />
        <div className="flex justify-between text-[11px] text-stone-500">
          {Array.from({ length: ticks }, (_, i) => (
            <span key={i}>{fmtTime(new Date(first + (span * i) / (ticks - 1)), tz)}</span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-xl bg-stone-50 p-3 text-sm sm:grid-cols-4">
        <div>
          <div className="text-xs text-stone-500">Time</div>
          <div className="font-semibold">{fmtTime(s.t, tz)}</div>
        </div>
        <div>
          <div className="text-xs text-stone-500">Sun</div>
          <div className="font-semibold" style={{ color: SIDE_COLOR[s.side] === '#a8a29e' ? undefined : SIDE_COLOR[s.side] }}>
            {SIDE_LABEL[s.side]}
          </div>
        </div>
        <div>
          <div className="text-xs text-stone-500">Sun height</div>
          <div className="font-semibold">{s.sunAlt.toFixed(0)}° {s.sunAlt > 0 && s.sunAlt < 25 ? '· low glare' : ''}</div>
        </div>
        <div>
          <div className="text-xs text-stone-500">Heading</div>
          <div className="font-semibold">{cardinal(s.heading)} ({s.heading.toFixed(0)}°)</div>
        </div>
      </div>

      {events.length > 0 && (
        <ul className="flex flex-wrap gap-2 text-sm">
          {events.map((e, i) => (
            <li key={i} className="rounded-full bg-amber-50 px-3 py-1 text-amber-900">
              {e.kind === 'sunrise' ? '🌄 Sunrise' : '🌇 Sunset'} ~{fmtTime(e.t, tz)} · {SIDE_LABEL[e.side].replace('Sun ', '').toLowerCase()}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
