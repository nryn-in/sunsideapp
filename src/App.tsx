import { useEffect, useState } from 'react'
import { Sun } from 'lucide-react'
import StepShell, { PrimaryButton } from './components/StepShell'
import ModeStep from './components/ModeStep'
import PlaceStep from './components/PlaceStep'
import WhenStep from './components/WhenStep'
import ResultView from './components/ResultView'
import { planTrip, type TripInput, type TripResult } from './lib/trip'
import type { Mode, Prefer } from './lib/sunside'
import { useSteps } from './lib/steps'
import { useTheme } from './lib/theme'
import { nextQuarterHour, todayISO } from './lib/time'
import { kmBucket, track } from './lib/analytics'

const QUESTIONS = 4 // mode, from, to, when; the map comes after

const freshTrip = (): TripInput => ({
  mode: null, from: null, to: null, date: todayISO(), start: nextQuarterHour(), end: '',
})

export default function App() {
  const [theme, setTheme] = useTheme()
  const { step, dir, go, back, restart } = useSteps()
  const [trip, setTrip] = useState<TripInput>(freshTrip)
  const [result, setResult] = useState<TripResult | null>(null)
  const [prefer, setPrefer] = useState<Prefer>('avoid')
  const [index, setIndex] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /** Any change to the trip invalidates the last result. */
  const update = (patch: Partial<TripInput>) => {
    setTrip((t) => ({ ...t, ...patch }))
    setResult(null)
    setError(null)
  }

  // Never show a screen whose earlier answers are missing (e.g. after browser "forward").
  const reachable = !trip.mode ? 0 : !trip.from ? 1 : !trip.to ? 2 : !result ? 3 : 4
  const current = Math.min(step, reachable)

  // One event per screen: this is the funnel (0 mode, 1 from, 2 to, 3 when, 4 result).
  useEffect(() => track('step_view', { step: current }), [current])

  const pickMode = (m: Mode) => {
    // Airports and road places don't mix, so switching to or from flights clears the places.
    const kindChanged = trip.mode !== null && (m === 'flight') !== (trip.mode === 'flight')
    update(kindChanged ? { mode: m, from: null, to: null } : { mode: m })
    go(1)
  }

  async function showResult() {
    setLoading(true)
    setError(null)
    try {
      const r = await planTrip(trip)
      setResult(r)
      track('trip_planned', { mode: trip.mode ?? '', km: kmBucket(r.distanceKm), side: r.analysis.rec.side ?? 'none' })
      setIndex(Math.max(0, r.analysis.samples.findIndex((s) => s.intensity > 0.2)))
      go(4)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.')
      track('trip_failed', { mode: trip.mode ?? '' })
    } finally {
      setLoading(false)
    }
  }

  if (current === 4 && result && trip.mode && trip.from && trip.to) {
    return (
      <ResultView
        mode={trip.mode}
        from={trip.from}
        to={trip.to}
        date={trip.date}
        result={result}
        prefer={prefer}
        onPrefer={(p) => {
          setPrefer(p)
          track('prefer_changed', { prefer: p })
        }}
        index={index}
        onIndex={setIndex}
        onBack={back}
        onNew={() => {
          setTrip(freshTrip())
          setResult(null)
          setError(null)
          restart()
        }}
      />
    )
  }

  const shell = {
    step: current,
    total: QUESTIONS,
    dir,
    onBack: current > 0 ? back : undefined,
    theme,
    onTheme: setTheme,
  }
  const flight = trip.mode === 'flight'

  if (current === 0) {
    return (
      <StepShell
        {...shell}
        eyebrow={
          <div className="mb-4 flex items-center gap-2 text-sm font-medium text-stone-500">
            <Sun size={16} className="text-amber-500" /> SunSide
          </div>
        }
        title="How are you travelling?"
        subtitle="We'll tell you which side of your seat stays out of the sun."
      >
        <ModeStep value={trip.mode} onPick={pickMode} />
      </StepShell>
    )
  }

  if (current === 1 && trip.mode) {
    return (
      <StepShell
        {...shell}
        title="Where from?"
        footer={trip.from && <PrimaryButton onClick={() => go(2)}>Continue</PrimaryButton>}
      >
        <PlaceStep
          mode={trip.mode}
          value={trip.from}
          onPick={(p) => {
            update({ from: p })
            go(2)
          }}
          onClear={() => update({ from: null })}
          exclude={trip.to}
          placeholder={flight ? 'City or airport code' : 'City, bus stand or station'}
        />
      </StepShell>
    )
  }

  if (current === 2 && trip.mode) {
    return (
      <StepShell
        {...shell}
        title="Where to?"
        subtitle={trip.from && <>From {trip.from.label}</>}
        footer={trip.to && <PrimaryButton onClick={() => go(3)}>Continue</PrimaryButton>}
      >
        <PlaceStep
          mode={trip.mode}
          value={trip.to}
          near={trip.from}
          exclude={trip.from}
          onPick={(p) => {
            update({ to: p })
            go(3)
          }}
          onClear={() => update({ to: null })}
          placeholder={flight ? 'City or airport code' : 'Destination'}
        />
      </StepShell>
    )
  }

  return (
    <StepShell
      {...shell}
      title="When do you leave?"
      subtitle={trip.from && trip.to && <>{trip.from.label} → {trip.to.label}</>}
      footer={
        <>
          {error && <p className="mb-3 text-center text-sm text-red-600">{error}</p>}
          <PrimaryButton onClick={showResult} loading={loading}>
            {loading ? 'Finding your side…' : 'Show my side'}
          </PrimaryButton>
        </>
      }
    >
      <WhenStep date={trip.date} start={trip.start} end={trip.end} onChange={update} />
    </StepShell>
  )
}
