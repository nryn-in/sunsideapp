import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import type { Analysis, Sample } from '../lib/sunside'
import { fmtTime } from '../lib/time'
import { SIDE_COLOR } from './colors'

interface Props {
  analysis: Analysis
  tz: string
  index: number
  onIndex: Dispatch<SetStateAction<number>>
}

const PLAY_SECONDS = 12

function describe(s: Sample): string {
  if (s.side === 'night') return 'Sun down'
  if (s.side === 'front') return 'Sun ahead'
  if (s.side === 'back') return 'Sun behind'
  const level = s.intensity > 0.7 ? 'strong' : s.intensity > 0.35 ? 'some' : 'mild'
  return `Sun on the ${s.side}, ${level}`
}

function Strip({ samples, side }: { samples: Sample[]; side: 'left' | 'right' }) {
  return (
    <div className="flex h-2.5 overflow-hidden rounded-full bg-stone-100">
      {samples.map((s, i) => {
        const night = s.side === 'night'
        const hit = !night && (side === 'left' ? s.rel < 0 : s.rel >= 0)
        return (
          <div
            key={i}
            className="h-full flex-1"
            style={{
              background: night ? 'var(--color-stone-300)' : hit ? SIDE_COLOR[side] : 'transparent',
              opacity: night ? 0.6 : hit ? 0.15 + 0.85 * s.intensity : 1,
            }}
          />
        )
      })}
    </div>
  )
}

export default function SunTimeline({ analysis, tz, index, onIndex }: Props) {
  const { samples, events } = analysis
  const last = samples.length - 1
  const s = samples[Math.min(index, last)]
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => onIndex((i) => Math.min(i + 1, last)), Math.max(16, (PLAY_SECONDS * 1000) / samples.length))
    return () => clearInterval(id)
  }, [playing, samples.length, last, onIndex])

  useEffect(() => {
    if (playing && index >= last) setPlaying(false)
  }, [playing, index, last])

  useEffect(() => setPlaying(false), [analysis])

  const toggle = () => {
    if (!playing && index >= last) onIndex(0)
    setPlaying((p) => !p)
  }

  return (
    <div className="space-y-3 px-1">
      <div className="flex items-center gap-3">
        <button
          onClick={toggle}
          aria-label={playing ? 'Pause' : 'Play the journey'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-stone-300 text-[11px] text-stone-700 hover:bg-stone-100"
        >
          {playing ? '❚❚' : '▶'}
        </button>
        <div className="grid flex-1 grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1">
          <span className="text-[10px] font-medium text-stone-400">L</span>
          <div className="relative row-span-2 col-start-2 space-y-1">
            <Strip samples={samples} side="left" />
            <Strip samples={samples} side="right" />
            <div
              className="pointer-events-none absolute -top-1 -bottom-1 w-0.5 rounded bg-stone-900"
              style={{ left: `${(index / last) * 100}%` }}
            />
            <input
              type="range"
              min={0}
              max={last}
              value={index}
              onChange={(e) => {
                setPlaying(false)
                onIndex(Number(e.target.value))
              }}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              aria-label="Journey time"
            />
          </div>
          <span className="text-[10px] font-medium text-stone-400">R</span>
        </div>
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
        <div>
          <span className="font-semibold tabular-nums">{fmtTime(s.t, tz)}</span>
          <span className="text-stone-500"> · {describe(s)}</span>
        </div>
        <div className="flex gap-3 text-xs text-stone-500">
          {events.map((e, i) => (
            <button
              key={i}
              className="hover:text-stone-900"
              onClick={() => {
                setPlaying(false)
                onIndex(samples.findIndex((x) => x.t.getTime() >= e.t.getTime()))
              }}
            >
              {e.kind === 'sunrise' ? 'Sunrise' : 'Sunset'} {fmtTime(e.t, tz)}
            </button>
          ))}
          <span className="tabular-nums">
            {fmtTime(samples[0].t, tz)}–{fmtTime(samples[last].t, tz)}
          </span>
        </div>
      </div>
    </div>
  )
}
