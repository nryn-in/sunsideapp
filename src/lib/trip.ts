import { analyze, type Analysis, type Mode, type SeatSide } from './sunside'
import { greatCircle, haversine, type LatLng } from './geo'
import { roadRoute, type Place } from './routing'
import { tzAt, zonedToUtc } from './time'

export interface TripInput {
  mode: Mode | null
  from: Place | null
  to: Place | null
  date: string // YYYY-MM-DD, local at the start
  start: string // HH:MM, local at the start
  end: string // HH:MM, local at the destination; empty = estimate
}

export interface TripResult {
  points: LatLng[]
  analysis: Analysis
  tzFrom: string
  start: Date
  end: Date
  distanceKm: number
  /** True when the arrival time was estimated rather than entered. */
  estimated: boolean
  note?: string
}

export const MODE_LABEL: Record<Mode, string> = { bus: 'Bus', train: 'Train', flight: 'Flight' }

export const SEAT_HINT: Record<Mode, Record<SeatSide, string>> = {
  bus: {
    left: 'Door side on most Indian buses.',
    right: 'Driver side on most Indian buses.',
  },
  train: {
    left: 'Left when facing the direction of travel.',
    right: 'Right when facing the direction of travel.',
  },
  flight: {
    left: 'Window seat A.',
    right: 'Right window, seat F on most domestic jets.',
  },
}

interface Route {
  points: LatLng[]
  distanceKm: number
  estMs: number
  note?: string
}

async function route(mode: Mode, from: LatLng, to: LatLng): Promise<Route> {
  if (mode === 'flight') {
    const distanceKm = haversine(from, to)
    return {
      points: greatCircle(from, to, Math.max(50, Math.round(distanceKm / 10))),
      distanceKm,
      estMs: (distanceKm / 800 + 0.5) * 3_600_000,
    }
  }
  try {
    const r = await roadRoute(from, to)
    return {
      points: r.points,
      distanceKm: r.distanceKm,
      estMs: r.durationSec * 1000 * (mode === 'bus' ? 1.3 : 1.1),
      note: mode === 'train' ? 'Train track approximated by the road route.' : undefined,
    }
  } catch {
    const distanceKm = haversine(from, to)
    return {
      points: greatCircle(from, to, 100),
      distanceKm,
      estMs: (distanceKm / (mode === 'bus' ? 45 : 60)) * 3_600_000,
      note: 'No road route found, so a straight line was used. Treat this as a rough guide.',
    }
  }
}

export async function planTrip(inp: TripInput): Promise<TripResult> {
  const { mode, from, to } = inp
  if (!mode || !from || !to) throw new Error('Choose how you travel, where from and where to.')
  if (!inp.date || !inp.start) throw new Error('Pick a date and a departure time.')
  if (haversine(from, to) < 1) throw new Error('Start and destination are the same place.')

  const tzFrom = tzAt(from)
  const r = await route(mode, from, to)
  const start = zonedToUtc(inp.date, inp.start, tzFrom)
  let end: Date
  if (inp.end) {
    end = zonedToUtc(inp.date, inp.end, tzAt(to))
    while (end.getTime() <= start.getTime()) end = new Date(end.getTime() + 86_400_000) // overnight
  } else {
    end = new Date(start.getTime() + r.estMs)
  }

  return {
    points: r.points,
    analysis: analyze(r.points, start, end, mode),
    tzFrom,
    start,
    end,
    distanceKm: r.distanceKm,
    estimated: !inp.end,
    note: r.note,
  }
}
