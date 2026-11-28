import { getPosition } from 'suncalc'
import { Path, type LatLng } from './geo'

export type Mode = 'bus' | 'train' | 'flight'
export type Prefer = 'avoid' | 'seek'
export type SeatSide = 'left' | 'right'
export type Side = SeatSide | 'front' | 'back' | 'night'

export interface Sample {
  t: Date
  /** Distance along the route, km. */
  dist: number
  pos: LatLng
  heading: number // deg, clockwise from north
  sunAz: number // deg, clockwise from north
  sunAlt: number // deg above horizon
  rel: number // sun azimuth relative to heading, -180..180 (negative = left)
  side: Side
  /** 0..1, how strongly the sun hits a side window (low, side-on sun = 1). */
  intensity: number
}

/** Glare-weighted sun (intensity × minutes) on each side, plus minutes of daylight. */
export interface Totals {
  left: number
  right: number
  daylight: number
}

export interface Recommendation {
  side: SeatSide | null
  /** Share of all side sun that lands on the recommended side, 0..1. */
  share: number
  confidence: 'strong' | 'moderate' | 'weak' | 'none'
  headline: string
  detail: string
}

export interface SunEvent {
  t: Date
  kind: 'sunrise' | 'sunset'
  side: Side
}

export interface Analysis {
  samples: Sample[]
  totals: Totals
  rec: Recommendation
  events: SunEvent[]
}

/** Below this altitude the sun is considered down. At cruise altitude the horizon dips ~3°. */
export const nightThreshold = (mode: Mode) => (mode === 'flight' ? -3 : 0)

export function classify(rel: number, alt: number, mode: Mode): Side {
  if (alt <= nightThreshold(mode)) return 'night'
  const a = Math.abs(rel)
  if (a < 20) return 'front'
  if (a > 160) return 'back'
  return rel > 0 ? 'right' : 'left'
}

export function intensity(rel: number, alt: number, mode: Mode): number {
  if (alt <= nightThreshold(mode)) return 0
  const altC = Math.max(0, alt)
  return Math.cos((altC * Math.PI) / 180) * Math.abs(Math.sin((rel * Math.PI) / 180))
}

export function relAngle(sunAz: number, heading: number): number {
  let r = (sunAz - heading) % 360
  if (r > 180) r -= 360
  if (r < -180) r += 360
  return r
}

/** Is there noticeable sun on this side of the vehicle at this moment? */
export function sunOnSide(s: Sample, side: SeatSide): boolean {
  return s.side !== 'night' && s.intensity >= 0.1 && (side === 'left' ? s.rel < 0 : s.rel >= 0)
}

export function analyze(points: LatLng[], start: Date, end: Date, mode: Mode, prefer: Prefer = 'avoid'): Analysis {
  const path = new Path(points)
  const durMs = Math.max(60_000, end.getTime() - start.getTime())
  const durMin = durMs / 60000
  const stepMin = durMin <= 90 ? 1 : durMin <= 600 ? 2 : 5
  const n = Math.max(2, Math.ceil(durMin / stepMin))

  const samples: Sample[] = []
  for (let i = 0; i <= n; i++) {
    const f = i / n
    const t = new Date(start.getTime() + f * durMs)
    const dist = f * path.total
    const pos = path.at(dist)
    const heading = path.headingAt(dist, mode === 'flight' ? 20 : 0.6)
    const sun = getPosition(t, pos.lat, pos.lon)
    const rel = relAngle(sun.azimuth, heading)
    samples.push({
      t, dist, pos, heading,
      sunAz: sun.azimuth,
      sunAlt: sun.altitude,
      rel,
      side: classify(rel, sun.altitude, mode),
      intensity: intensity(rel, sun.altitude, mode),
    })
  }

  // Each sample stands for durMin / n minutes (half at the ends).
  const totals: Totals = { left: 0, right: 0, daylight: 0 }
  samples.forEach((s, i) => {
    const w = (i === 0 || i === n ? 0.5 : 1) * (durMin / n)
    if (s.side !== 'night') totals.daylight += w
    if (s.rel < 0) totals.left += s.intensity * w
    else totals.right += s.intensity * w
  })

  const th = nightThreshold(mode)
  const events: SunEvent[] = []
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i]
    if (a.sunAlt <= th && b.sunAlt > th) events.push({ t: b.t, kind: 'sunrise', side: classify(b.rel, th + 0.1, mode) })
    if (a.sunAlt > th && b.sunAlt <= th) events.push({ t: a.t, kind: 'sunset', side: classify(a.rel, th + 0.1, mode) })
  }

  return { samples, totals, rec: recommend(totals, prefer), events }
}

export function recommend(t: Totals, prefer: Prefer): Recommendation {
  const total = t.left + t.right
  if (t.daylight < 5) {
    return {
      side: null, share: 0, confidence: 'none',
      headline: 'No sun on this trip',
      detail: 'The sun is down the whole way, so any side works.',
    }
  }
  if (total < 3) {
    return {
      side: null, share: 0, confidence: 'none',
      headline: 'Any side works',
      detail: 'The sun stays ahead, behind or high overhead.',
    }
  }
  const shady: SeatSide = t.left <= t.right ? 'left' : 'right'
  const side: SeatSide = prefer === 'avoid' ? shady : shady === 'left' ? 'right' : 'left'
  const share = (side === 'left' ? t.left : t.right) / total
  const gap = Math.abs(t.left - t.right) / total
  const confidence = gap > 0.6 ? 'strong' : gap > 0.25 ? 'moderate' : 'weak'
  const detail =
    confidence === 'weak'
      ? 'Only slightly better. The sun switches sides.'
      : prefer === 'avoid'
        ? share < 0.1 ? 'Shade almost the whole way.' : 'Shade for most of the trip.'
        : share > 0.9 ? 'Sun almost the whole way.' : 'Sun for most of the trip.'
  return { side, share, confidence, headline: `Sit on the ${side}`, detail }
}
