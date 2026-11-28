import { getPosition } from 'suncalc'
import { Path, type LatLng } from './geo'

export type Mode = 'bus' | 'train' | 'flight'
export type Prefer = 'avoid' | 'seek'
export type Side = 'left' | 'right' | 'front' | 'back' | 'night'

export interface Sample {
  t: Date
  pos: LatLng
  heading: number // deg, clockwise from north
  sunAz: number // deg, clockwise from north
  sunAlt: number // deg above horizon
  rel: number // sun azimuth relative to heading, -180..180 (negative = left)
  side: Side
  /** 0..1 — how strongly the sun hits a side window (low, side-on sun = 1). */
  intensity: number
}

export interface Recommendation {
  side: 'left' | 'right' | null
  /** Share of side-window sun that lands on each side, 0..1 (sums to 1 when there is any sun). */
  leftShare: number
  rightShare: number
  /** Minutes with noticeable sun on each side. */
  leftMinutes: number
  rightMinutes: number
  daylightMinutes: number
  confidence: 'strong' | 'moderate' | 'weak' | 'none'
  headline: string
  detail: string
}

export interface Analysis {
  samples: Sample[]
  rec: Recommendation
  events: { t: Date; kind: 'sunrise' | 'sunset'; side: Side }[]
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
    const d = f * path.total
    const pos = path.at(d)
    const heading = path.headingAt(d, mode === 'flight' ? 20 : 0.6)
    const sun = getPosition(t, pos.lat, pos.lon)
    const rel = relAngle(sun.azimuth, heading)
    samples.push({
      t, pos, heading,
      sunAz: sun.azimuth,
      sunAlt: sun.altitude,
      rel,
      side: classify(rel, sun.altitude, mode),
      intensity: intensity(rel, sun.altitude, mode),
    })
  }

  // Each sample stands for `stepMin` minutes (half at the ends).
  let L = 0, Rt = 0, lMin = 0, rMin = 0, dayMin = 0
  samples.forEach((s, i) => {
    const w = (i === 0 || i === n ? 0.5 : 1) * (durMin / n)
    if (s.side !== 'night') dayMin += w
    if (s.rel < 0) L += s.intensity * w
    else Rt += s.intensity * w
    if (s.intensity > 0.15) {
      if (s.rel < 0) lMin += w
      else rMin += w
    }
  })

  const events: Analysis['events'] = []
  for (let i = 1; i < samples.length; i++) {
    const th = nightThreshold(mode)
    const a = samples[i - 1], b = samples[i]
    if (a.sunAlt <= th && b.sunAlt > th) events.push({ t: b.t, kind: 'sunrise', side: classify(b.rel, th + 0.1, mode) })
    if (a.sunAlt > th && b.sunAlt <= th) events.push({ t: a.t, kind: 'sunset', side: classify(a.rel, th + 0.1, mode) })
  }

  return { samples, rec: recommend(L, Rt, lMin, rMin, dayMin, prefer), events }
}

export function recommend(L: number, Rt: number, lMin: number, rMin: number, dayMin: number, prefer: Prefer): Recommendation {
  const total = L + Rt
  const base = { leftMinutes: Math.round(lMin), rightMinutes: Math.round(rMin), daylightMinutes: Math.round(dayMin) }
  if (total < 3 || dayMin < 5) {
    return {
      ...base, side: null, leftShare: 0, rightShare: 0, confidence: 'none',
      headline: dayMin < 5 ? 'No sun on this trip' : 'Barely any side sun',
      detail: dayMin < 5
        ? 'The sun is below the horizon for the whole journey. Sit on whichever side you like.'
        : 'The sun stays mostly ahead, behind or high overhead. Either side is fine.',
    }
  }
  const leftShare = L / total
  const rightShare = Rt / total
  const shady: 'left' | 'right' = L <= Rt ? 'left' : 'right'
  const side = prefer === 'avoid' ? shady : shady === 'left' ? 'right' : 'left'
  const gap = Math.abs(leftShare - rightShare)
  const confidence = gap > 0.6 ? 'strong' : gap > 0.25 ? 'moderate' : 'weak'
  const pct = Math.round((side === 'left' ? leftShare : rightShare) * 100)
  const sideName = side.toUpperCase()
  const headline =
    confidence === 'weak'
      ? `Slightly better: ${sideName}`
      : `Sit on the ${sideName} side`
  const detail =
    prefer === 'avoid'
      ? `The ${side} side gets only ${pct}% of the side sun on this trip.` +
        (confidence === 'weak' ? ' The sun switches sides, so expect some sun either way.' : '')
      : `The ${side} side gets ${pct}% of the side sun, good for views and warmth.`
  return { ...base, side, leftShare, rightShare, confidence, headline, detail }
}
