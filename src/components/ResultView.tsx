import { useCallback, useMemo, useRef, type Dispatch, type SetStateAction } from 'react'
import { ArrowLeft, RotateCcw } from 'lucide-react'
import RouteMap, { type FitPadding } from './RouteMap'
import SunTimeline from './SunTimeline'
import { recommend, type Mode, type Prefer } from '../lib/sunside'
import type { Place } from '../lib/routing'
import { MODE_LABEL, SEAT_HINT, type TripResult } from '../lib/trip'
import { fmtDay, fmtDuration } from '../lib/time'

interface Props {
  mode: Mode
  from: Place
  to: Place
  date: string
  result: TripResult
  prefer: Prefer
  onPrefer: (p: Prefer) => void
  index: number
  onIndex: Dispatch<SetStateAction<number>>
  onBack: () => void
  onNew: () => void
}

/** Final screen: the route on a full-screen map, with the suggestion in a sheet over it. */
export default function ResultView({ mode, from, to, date, result, prefer, onPrefer, index, onIndex, onBack, onNew }: Props) {
  const sheet = useRef<HTMLElement>(null)
  const rec = useMemo(() => recommend(result.analysis.totals, prefer), [result, prefer])

  // Keep the route clear of the sheet: below it on phones, beside it on wide screens.
  const getPadding = useCallback((): FitPadding => {
    const r = sheet.current?.getBoundingClientRect()
    if (!r) return { tl: [32, 32], br: [32, 32] }
    if (window.innerWidth >= 768) return { tl: [r.right + 32, 40], br: [40, 40] }
    return { tl: [32, 80], br: [32, window.innerHeight - r.top + 32] }
  }, [])

  const dur = fmtDuration(result.end.getTime() - result.start.getTime())

  return (
    <div className="fade-in fixed inset-0 overflow-hidden bg-stone-100">
      <RouteMap
        className="absolute inset-0"
        points={result.points}
        samples={result.analysis.samples}
        index={index}
        side={rec.side}
        from={from}
        to={to}
        getPadding={getPadding}
      />

      <button
        type="button"
        onClick={onBack}
        aria-label="Edit trip"
        className="absolute left-4 top-[max(1rem,env(safe-area-inset-top))] z-[1000] flex h-11 w-11 items-center justify-center rounded-full bg-surface text-stone-700 shadow-md transition active:scale-95"
      >
        <ArrowLeft size={20} />
      </button>

      <section
        ref={sheet}
        className="sheet-in absolute inset-x-0 bottom-0 z-[1000] rounded-t-[28px] bg-surface px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-12px_40px_-16px_rgba(0,0,0,0.3)] md:inset-x-auto md:bottom-5 md:left-5 md:w-[400px] md:rounded-[28px] md:pb-5 md:shadow-xl"
      >
        <div className="truncate text-sm font-medium text-stone-500">
          {from.label} → {to.label}
        </div>
        <div className="mt-0.5 text-xs text-stone-400">
          {MODE_LABEL[mode]} · {fmtDay(date)} · {result.estimated ? '≈ ' : ''}{dur}
        </div>

        <h2 className="mt-4 text-[30px] font-semibold leading-tight tracking-tight">
          {rec.side ? (
            <>
              Sit on the <span className="rounded-xl bg-stone-900 px-2 text-stone-50">{rec.side}</span>
            </>
          ) : (
            rec.headline
          )}
        </h2>
        <p className="mt-2 text-[15px] leading-snug text-stone-500">
          {rec.detail}
          {rec.side && ` ${SEAT_HINT[mode][rec.side]}`}
        </p>

        <div className="mt-5">
          <SunTimeline analysis={result.analysis} tz={result.tzFrom} index={index} onIndex={onIndex} side={rec.side} />
        </div>

        <div className="mt-5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm text-stone-400">I want</span>
            <div className="inline-flex rounded-full bg-stone-100 p-1 text-sm" role="radiogroup" aria-label="I want">
              {(['avoid', 'seek'] as Prefer[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={prefer === p}
                  onClick={() => onPrefer(p)}
                  className={`rounded-full px-3.5 py-1.5 transition ${
                    prefer === p ? 'bg-surface font-medium text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-900'
                  }`}
                >
                  {p === 'avoid' ? 'Shade' : 'Sun'}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={onNew}
            className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
          >
            <RotateCcw size={14} /> New trip
          </button>
        </div>

        {result.note && <p className="mt-3 text-xs text-stone-400">{result.note}</p>}
      </section>
    </div>
  )
}
