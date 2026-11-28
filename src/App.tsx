import { useState } from 'react'
import TripForm, { type TripInput } from './components/TripForm'
import RouteMap from './components/RouteMap'
import SunTimeline from './components/SunTimeline'
import Recommendation from './components/Recommendation'
import { analyze, type Analysis } from './lib/sunside'
import { greatCircle, haversine, type LatLng } from './lib/geo'
import { roadRoute, searchAirports, type Place } from './lib/routing'
import { fmtDuration, fmtTime, todayISO, tzAt, zonedToUtc } from './lib/time'
import { useTheme, type ThemePref } from './lib/theme'

const THEMES: { id: ThemePref; icon: string; label: string; short: string }[] = [
  { id: 'system', icon: '◐', label: 'System theme', short: 'Auto' },
  { id: 'light', icon: '○', label: 'Light theme', short: 'Light' },
  { id: 'dark', icon: '●', label: 'Dark theme', short: 'Dark' },
]

interface Result {
  input: TripInput
  points: LatLng[]
  analysis: Analysis
  tzFrom: string
  start: Date
  end: Date
  distanceKm: number
  note?: string
}

const airport = (code: string): Place => searchAirports(code, 1)[0]

const EXAMPLES: { label: string; input: Partial<TripInput> }[] = [
  {
    label: 'Bhubaneswar → Kolkata, bus 07:00',
    input: {
      mode: 'bus', start: '07:00', end: '',
      from: { label: 'Bhubaneswar', sub: 'Odisha, India', lat: 20.2961, lon: 85.8245 },
      to: { label: 'Kolkata', sub: 'West Bengal, India', lat: 22.5726, lon: 88.3639 },
    },
  },
  { label: 'DEL → BOM, flight 17:30', input: { mode: 'flight', start: '17:30', end: '', from: airport('DEL'), to: airport('BOM') } },
  {
    label: 'Delhi → Jaipur, train 06:05',
    input: {
      mode: 'train', start: '06:05', end: '10:40',
      from: { label: 'New Delhi', sub: 'Delhi, India', lat: 28.6428, lon: 77.2190 },
      to: { label: 'Jaipur', sub: 'Rajasthan, India', lat: 26.9196, lon: 75.7878 },
    },
  },
]

export default function App() {
  const [input, setInput] = useState<TripInput>({
    mode: 'bus', from: null, to: null, date: todayISO(), start: '08:00', end: '', prefer: 'avoid',
  })
  const [result, setResult] = useState<Result | null>(null)
  const [index, setIndex] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [theme, setTheme] = useTheme()

  async function run(inp: TripInput = input) {
    if (!inp.from || !inp.to) return
    setLoading(true)
    setError(null)
    try {
      const { from, to, mode } = inp
      const tzFrom = tzAt(from)
      const tzTo = tzAt(to)
      let points: LatLng[]
      let estMs: number
      let distanceKm: number
      let note: string | undefined

      if (mode === 'flight') {
        distanceKm = haversine(from, to)
        points = greatCircle(from, to, Math.max(50, Math.round(distanceKm / 10)))
        estMs = (distanceKm / 800 + 0.5) * 3600_000
        note = 'Flight path is the shortest great-circle route. Real routes and climb/descent vary a little.'
      } else {
        try {
          const r = await roadRoute(from, to)
          points = r.points
          distanceKm = r.distanceKm
          estMs = r.durationSec * 1000 * (mode === 'bus' ? 1.3 : 1.1)
          if (mode === 'train') note = 'Train track is approximated by the road route, which usually runs in the same general direction.'
        } catch {
          distanceKm = haversine(from, to)
          points = greatCircle(from, to, 100)
          estMs = (distanceKm / (mode === 'bus' ? 45 : 60)) * 3600_000
          note = 'No road route found, so a straight line is used. Treat the result as a rough guide.'
        }
      }

      const start = zonedToUtc(inp.date, inp.start, tzFrom)
      let end: Date
      if (inp.end) {
        end = zonedToUtc(inp.date, inp.end, tzTo)
        while (end.getTime() <= start.getTime()) end = new Date(end.getTime() + 86400_000) // overnight
      } else {
        end = new Date(start.getTime() + estMs)
        note = [note, `Arrival estimated at ${fmtTime(end, tzTo)}. Enter it for better accuracy.`].filter(Boolean).join(' ')
      }

      const analysis = analyze(points, start, end, mode, inp.prefer)
      setResult({ input: inp, points, analysis, tzFrom, start, end, distanceKm, note })
      const firstDay = analysis.samples.findIndex((s) => s.intensity > 0.2)
      setIndex(Math.max(0, firstDay))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  const summary = result
    ? `${result.input.from!.label} → ${result.input.to!.label} · ${Math.round(result.distanceKm)} km · ${fmtDuration(
        result.end.getTime() - result.start.getTime(),
      )}`
    : ''

  const nextTheme = THEMES[(THEMES.findIndex((t) => t.id === theme) + 1) % THEMES.length]
  const currentTheme = THEMES.find((t) => t.id === theme)!

  return (
    <div className="mx-auto max-w-5xl px-4 pb-10">
      <header className="flex items-center justify-between py-6">
        <h1 className="text-base font-semibold tracking-tight">SunSide</h1>
        <button
          onClick={() => setTheme(nextTheme.id)}
          title={`${currentTheme.label}. Switch to ${nextTheme.label.toLowerCase()}`}
          aria-label={`${currentTheme.label}. Switch to ${nextTheme.label.toLowerCase()}`}
          className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs text-stone-500 hover:bg-stone-100 hover:text-stone-900"
        >
          <span className="text-sm leading-none">{currentTheme.icon}</span>
          {currentTheme.short}
        </button>
      </header>

      <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
        <div className="space-y-8">
          <TripForm value={input} onChange={setInput} onSubmit={() => run()} loading={loading} />
          {error && <p className="text-sm text-red-600">{error}</p>}
          {result ? (
            <Recommendation rec={result.analysis.rec} mode={result.input.mode} note={result.note} summary={summary} />
          ) : (
            <div className="space-y-1.5 text-sm">
              <div className="text-xs text-stone-400">Examples</div>
              {EXAMPLES.map((ex) => (
                <button
                  key={ex.label}
                  onClick={() => {
                    const next = { ...input, ...ex.input }
                    setInput(next)
                    run(next)
                  }}
                  className="block text-left text-stone-600 underline decoration-stone-300 underline-offset-4 hover:text-stone-900"
                >
                  {ex.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="h-[340px] overflow-hidden rounded-2xl bg-stone-100 lg:h-[480px]">
            <RouteMap
              points={result?.points ?? null}
              samples={result?.analysis.samples ?? null}
              index={index}
              from={result?.input.from}
              to={result?.input.to}
            />
          </div>
          {result && <SunTimeline analysis={result.analysis} tz={result.tzFrom} index={index} onIndex={setIndex} />}
        </div>
      </div>

      <footer className="mt-12 text-[11px] text-stone-400">
        SunCalc · OpenStreetMap · OSRM · Photon
      </footer>
    </div>
  )
}
