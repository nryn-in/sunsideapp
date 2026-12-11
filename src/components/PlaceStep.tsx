import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { History, LoaderCircle, MapPin, Plane, Search, X } from 'lucide-react'
import type { LatLng } from '../lib/geo'
import type { Mode } from '../lib/sunside'
import { POPULAR_AIRPORTS, airportByCode, searchAirports, searchPlaces, type Place } from '../lib/routing'
import { track } from '../lib/analytics'
import { addRecent, getRecent, samePlace } from '../lib/recent'

interface Props {
  mode: Mode
  value: Place | null
  onPick: (p: Place) => void
  onClear: () => void
  /** Rank places near this point higher (the trip's start, when picking the destination). */
  near?: LatLng | null
  /** The other end of the trip, left out of the suggestions. */
  exclude?: Place | null
  placeholder: string
}

function Row({ place, Icon, onPick }: { place: Place; Icon: typeof MapPin; onPick: (p: Place) => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onPick(place)}
        className="group flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-stone-100 active:bg-stone-100"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-500 transition group-hover:bg-stone-200">
          <Icon size={18} strokeWidth={1.75} />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-medium">{place.label}</span>
          {place.sub && <span className="block truncate text-sm text-stone-500">{place.sub}</span>}
        </span>
      </button>
    </li>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-4">
      <div className="px-3 pb-1 text-xs font-medium text-stone-400">{title}</div>
      <ul>{children}</ul>
    </div>
  )
}

const key = (p: Place) => `${p.label}|${p.lat.toFixed(4)}|${p.lon.toFixed(4)}`

export default function PlaceStep({ mode, value, onPick, onClear, near, exclude, placeholder }: Props) {
  const flight = mode === 'flight'
  const [text, setText] = useState(value?.label ?? '')
  const [results, setResults] = useState<Place[]>([])
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => inputRef.current?.focus({ preventScroll: true }), [])

  const query = text.trim()
  const searching = query.length > 0 && query !== value?.label

  useEffect(() => {
    setFailed(false)
    if (!searching) {
      setResults([])
      setBusy(false)
      return
    }
    if (flight) {
      setResults(searchAirports(query, 8))
      return
    }
    if (query.length < 2) {
      setResults([])
      return
    }
    const ctl = new AbortController()
    setBusy(true)
    const timer = setTimeout(async () => {
      try {
        setResults(await searchPlaces(query, ctl.signal, near))
      } catch {
        if (!ctl.signal.aborted) {
          setResults([])
          setFailed(true)
          track('search_failed', { mode })
        }
      } finally {
        if (!ctl.signal.aborted) setBusy(false)
      }
    }, 500)
    return () => {
      clearTimeout(timer)
      ctl.abort()
    }
  }, [query, searching, flight, near])

  const recent = useMemo(
    () => getRecent().filter((p) => (flight ? !!p.iata : !p.iata) && !(exclude && samePlace(p, exclude))),
    [flight, exclude],
  )
  const popular = useMemo(
    () =>
      flight
        ? POPULAR_AIRPORTS.map(airportByCode).filter(
            (p): p is Place => !!p && !recent.some((r) => samePlace(r, p)) && !(exclude && samePlace(p, exclude)),
          )
        : [],
    [flight, recent, exclude],
  )

  const pick = (p: Place) => {
    addRecent(p)
    setText(p.label)
    onPick(p)
  }

  const minChars = flight ? 1 : 2

  return (
    <div>
      <div className="relative">
        <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" />
        <input
          ref={inputRef}
          value={text}
          placeholder={placeholder}
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label={placeholder}
          onChange={(e) => {
            setText(e.target.value)
            if (value && e.target.value.trim() !== value.label) onClear()
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && searching && results[0]) {
              e.preventDefault()
              pick(results[0])
            }
          }}
          className="h-14 w-full rounded-2xl bg-stone-100 pl-12 pr-12 text-[17px] outline-none transition placeholder:text-stone-400 focus:bg-surface focus:ring-1 focus:ring-stone-300"
        />
        <span className="absolute right-2 top-1/2 -translate-y-1/2">
          {busy ? (
            <LoaderCircle size={18} className="m-2.5 animate-spin text-stone-400" />
          ) : (
            text && (
              <button
                type="button"
                aria-label="Clear"
                onClick={() => {
                  setText('')
                  if (value) onClear()
                  inputRef.current?.focus()
                }}
                className="flex h-10 w-10 items-center justify-center rounded-full text-stone-400 transition hover:bg-stone-200 hover:text-stone-700"
              >
                <X size={18} />
              </button>
            )
          )}
        </span>
      </div>

      <div className="-mx-3 mt-4">
        {searching ? (
          results.length > 0 ? (
            <ul>
              {results.map((p) => (
                <Row key={key(p)} place={p} Icon={p.iata ? Plane : MapPin} onPick={pick} />
              ))}
            </ul>
          ) : (
            !busy &&
            query.length >= minChars && (
              <p className="px-3 py-2 text-sm text-stone-500">
                {failed ? "Couldn't search right now. Check your connection." : 'No matches. Try another spelling.'}
              </p>
            )
          )
        ) : (
          <>
            {recent.length > 0 && (
              <Section title="Recent">
                {recent.map((p) => (
                  <Row key={key(p)} place={p} Icon={History} onPick={pick} />
                ))}
              </Section>
            )}
            {popular.length > 0 && (
              <Section title="Popular">
                {popular.map((p) => (
                  <Row key={key(p)} place={p} Icon={Plane} onPick={pick} />
                ))}
              </Section>
            )}
          </>
        )}
      </div>
    </div>
  )
}
