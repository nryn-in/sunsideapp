export interface LatLng {
  lat: number
  lon: number
}

const R = 6371 // km
export const toRad = (d: number) => (d * Math.PI) / 180
export const toDeg = (r: number) => (r * 180) / Math.PI

/** Great-circle distance in km. */
export function haversine(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Initial bearing from a to b, degrees clockwise from north (0..360). */
export function bearing(a: LatLng, b: LatLng): number {
  const φ1 = toRad(a.lat)
  const φ2 = toRad(b.lat)
  const Δλ = toRad(b.lon - a.lon)
  const y = Math.sin(Δλ) * Math.cos(φ2)
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ)
  return (toDeg(Math.atan2(y, x)) + 360) % 360
}

/** Points along the great circle from a to b (inclusive), n segments. */
export function greatCircle(a: LatLng, b: LatLng, n = 200): LatLng[] {
  const φ1 = toRad(a.lat), λ1 = toRad(a.lon)
  const φ2 = toRad(b.lat), λ2 = toRad(b.lon)
  const d = haversine(a, b) / R
  if (d === 0) return [a, b]
  const out: LatLng[] = []
  for (let i = 0; i <= n; i++) {
    const f = i / n
    const A = Math.sin((1 - f) * d) / Math.sin(d)
    const B = Math.sin(f * d) / Math.sin(d)
    const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2)
    const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2)
    const z = A * Math.sin(φ1) + B * Math.sin(φ2)
    out.push({ lat: toDeg(Math.atan2(z, Math.hypot(x, y))), lon: toDeg(Math.atan2(y, x)) })
  }
  return out
}

/** A path with precomputed cumulative distances for fast lookup by distance. */
export class Path {
  readonly cum: number[]
  readonly total: number
  constructor(readonly points: LatLng[]) {
    this.cum = [0]
    for (let i = 1; i < points.length; i++) {
      this.cum.push(this.cum[i - 1] + haversine(points[i - 1], points[i]))
    }
    this.total = this.cum[this.cum.length - 1]
  }

  /** Position at distance d km from the start (linear interpolation). */
  at(d: number): LatLng {
    const { points, cum } = this
    if (d <= 0) return points[0]
    if (d >= this.total) return points[points.length - 1]
    let lo = 0, hi = cum.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (cum[mid] <= d) lo = mid
      else hi = mid
    }
    const seg = cum[hi] - cum[lo]
    const f = seg === 0 ? 0 : (d - cum[lo]) / seg
    return {
      lat: points[lo].lat + (points[hi].lat - points[lo].lat) * f,
      lon: points[lo].lon + (points[hi].lon - points[lo].lon) * f,
    }
  }

  /** The stretch of path between distances d0 and d1 (km), with interpolated ends. */
  slice(d0: number, d1: number): LatLng[] {
    const { cum, points } = this
    let lo = 0, hi = cum.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (cum[mid] <= d0) lo = mid + 1
      else hi = mid
    }
    const out: LatLng[] = [this.at(d0)]
    for (let k = lo; k < cum.length && cum[k] < d1; k++) out.push(points[k])
    out.push(this.at(d1))
    return out
  }

  /** Heading at distance d, smoothed over a small window (km) to ignore tiny wiggles. */
  headingAt(d: number, window = 0.6): number {
    const a = Math.max(0, Math.min(d - window / 2, this.total - window))
    const b = Math.min(this.total, a + window)
    return bearing(this.at(a), this.at(b))
  }
}
