import { useState } from 'react'
import TripForm, { type TripInput } from './components/TripForm'
import RouteMap from './components/RouteMap'
import SunTimeline from './components/SunTimeline'
import Recommendation from './components/Recommendation'
import { analyze, type Analysis } from './lib/sunside'
import { greatCircle, haversine, type LatLng } from './lib/geo'
import { roadRoute, searchAirports, type Place } from './lib/routing'
import { fmtDuration, fmtTime, todayISO, tzAt, zonedToUtc } from './lib/time'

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
    label: '🚌 Bhubaneswar → Kolkata, 07:00',
    input: {
      mode: 'bus', start: '07:00', end: '',
      from: { label: 'Bhubaneswar', sub: 'Odisha, India', lat: 20.2961, lon: 85.8245 },
      to: { label: 'Kolkata', sub: 'West Bengal, India', lat: 22.5726, lon: 88.3639 },
    },
  },
  { label: '✈️ DEL → BOM, 17:30', input: { mode: 'flight', start: '17:30', end: '', from: airport('DEL'), to: airport('BOM') } },
  {
    label: '🚆 Delhi → Jaipur, 06:05',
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

  return (
    <div className="mx-auto max-w-6xl px-4 pb-12">
      <header className="flex items-center justify-between py-5">
        <div className="flex items-center gap-2">
          <span className="text-3xl">☀️</span>
          <div>
            <h1 className="text-xl font-black tracking-tight">SunSide</h1>
            <p className="text-xs text-stone-500">Pick the shady side of your bus, train or flight</p>
          </div>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
        <div className="space-y-5">
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <TripForm value={input} onChange={setInput} onSubmit={() => run()} loading={loading} />
            {error && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          </div>
          {!result && (
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">Try an example</div>
              {EXAMPLES.map((ex) => (
                <button
                  key={ex.label}
                  onClick={() => {
                    const next = { ...input, ...ex.input }
                    setInput(next)
                    run(next)
                  }}
                  className="block w-full rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-left text-sm hover:border-amber-400"
                >
                  {ex.label}
                </button>
              ))}
            </div>
          )}
          {result && (
            <Recommendation
              rec={result.analysis.rec}
              mode={result.input.mode}
              prefer={result.input.prefer}
              note={result.note}
              summary={summary}
            />
          )}
        </div>

        <div className="space-y-5">
          <div className="h-[360px] overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm lg:h-[440px]">
            <RouteMap
              points={result?.points ?? null}
              samples={result?.analysis.samples ?? null}
              index={index}
              from={result?.input.from}
              to={result?.input.to}
            />
          </div>
          {result ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <SunTimeline analysis={result.analysis} tz={result.tzFrom} index={index} onIndex={setIndex} />
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">
              Enter a trip to see where the sun will be, minute by minute.
            </div>
          )}
        </div>
      </div>

      <footer className="mt-10 text-center text-xs text-stone-400">
        Sun position by SunCalc · Maps &amp; places © OpenStreetMap contributors · Routing by OSRM · Search by Photon
      </footer>
    </div>
  )
}
