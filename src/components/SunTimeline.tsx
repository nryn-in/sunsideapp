import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { Pause, Play, Sunrise, Sunset } from 'lucide-react'
import { sunOnSide, type Analysis, type Sample, type SeatSide } from '../lib/sunside'
import { fmtTime } from '../lib/time'

interface Props {
  analysis: Analysis
  tz: string
  index: number
  onIndex: Dispatch<SetStateAction<number>>
  /** The recommended side, used to phrase things as "your side". */
  side: SeatSide | null
}

const PLAY_SECONDS = 12 // a whole trip plays in about this long

function describe(s: Sample, side: SeatSide | null): string {
  if (s.side === 'night') return 'Sun is down'
  if (s.side === 'front') return 'Sun is ahead'
  if (s.side === 'back') return 'Sun is behind'
  const level = s.intensity > 0.7 ? 'strong' : s.intensity > 0.35 ? 'moderate' : 'mild'
  if (!side) return `Sun on the ${s.side}, ${level}`
  return s.side === side ? `Sun on your side, ${level}` : 'Your side is in shade'
}

function Bar({ samples, side }: { samples: Sample[]; side: SeatSide }) {
  return (
    <div className="flex h-2.5 overflow-hidden rounded-full bg-stone-100">
      {samples.map((s, i) => {
        const sun = sunOnSide(s, side)
        return (
          <div
            key={i}
            className="h-full flex-1"
            style={{
              background: sun ? 'var(--color-sun)' : s.side === 'night' ? 'var(--color-stone-300)' : undefined,
              opacity: sun ? 0.2 + 0.8 * s.intensity : 1,
            }}
          />
        )
      })}
    </div>
  )
}

export default function SunTimeline({ analysis, tz, index, onIndex, side }: Props) {
  const { samples, events } = analysis
  const last = samples.length - 1
  const s = samples[Math.min(index, last)]
  const [playing, setPlaying] = useState(false)
  const track = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => onIndex((i) => Math.min(i + 1, last)), Math.max(16, (PLAY_SECONDS * 1000) / samples.length))
    return () => clearInterval(id)
  }, [playing, samples.length, last, onIndex])

  useEffect(() => {
    if (playing && index >= last) setPlaying(false)
  }, [playing, index, last])

  useEffect(() => setPlaying(false), [analysis])

  const scrubTo = (clientX: number) => {
    const r = track.current!.getBoundingClientRect()
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width))
    onIndex(Math.round(f * last))
  }

  const jump = (i: number) => {
    setPlaying(false)
    onIndex(Math.min(last, Math.max(0, i)))
  }

  const label = (sd: SeatSide) => (
    <span className={`h-2.5 text-[10px] leading-[10px] ${side === sd ? 'font-semibold text-stone-900' : 'text-stone-400'}`}>
      {sd === 'left' ? 'L' : 'R'}
    </span>
  )

  return (
    <div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (!playing && index >= last) onIndex(0)
            setPlaying((p) => !p)
          }}
          aria-label={playing ? 'Pause' : 'Play the journey'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-900 text-stone-50 transition active:scale-95"
        >
          {playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" className="ml-0.5" />}
        </button>

        <div className="flex flex-col gap-1.5">
          {label('left')}
          {label('right')}
        </div>

        <div
          ref={track}
          role="slider"
          tabIndex={0}
          aria-label="Journey time"
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={index}
          aria-valuetext={`${fmtTime(s.t, tz)}, ${describe(s, side)}`}
          className="relative -my-2 flex-1 cursor-pointer touch-none rounded-md py-2 outline-none focus-visible:ring-2 focus-visible:ring-stone-300"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            setPlaying(false)
            scrubTo(e.clientX)
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) scrubTo(e.clientX)
          }}
          onKeyDown={(e) => {
            const big = Math.max(1, Math.round(last / 20))
            if (e.key === 'ArrowRight') jump(index + (e.shiftKey ? big : 1))
            else if (e.key === 'ArrowLeft') jump(index - (e.shiftKey ? big : 1))
            else if (e.key === 'Home') jump(0)
            else if (e.key === 'End') jump(last)
            else return
            e.preventDefault()
          }}
        >
          <div className="space-y-1.5">
            <Bar samples={samples} side="left" />
            <Bar samples={samples} side="right" />
          </div>
          <div
            className="pointer-events-none absolute top-1 h-[34px] w-0.5 -translate-x-1/2 rounded-full bg-stone-900"
            style={{ left: `${(index / last) * 100}%` }}
          />
        </div>
      </div>

      <div className="mt-1 flex justify-between pl-[60px] text-[10px] tabular-nums text-stone-400">
        <span>{fmtTime(samples[0].t, tz)}</span>
        <span>{fmtTime(samples[last].t, tz)}</span>
      </div>

      <div className="mt-2 flex items-center justify-between gap-3 text-sm">
        <div className="min-w-0 truncate">
          <span className="font-semibold tabular-nums">{fmtTime(s.t, tz)}</span>
          <span className="text-stone-500"> · {describe(s, side)}</span>
        </div>
        {events.length > 0 && (
          <div className="flex shrink-0 gap-3">
            {events.map((e, i) => (
              <button
                key={i}
                type="button"
                title={`Jump to ${e.kind}`}
                onClick={() => jump(samples.findIndex((x) => x.t.getTime() >= e.t.getTime()))}
                className="flex items-center gap-1 text-xs tabular-nums text-stone-500 transition hover:text-stone-900"
              >
                {e.kind === 'sunrise' ? <Sunrise size={14} /> : <Sunset size={14} />}
                {fmtTime(e.t, tz)}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
