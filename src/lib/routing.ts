import type { LatLng } from './geo'
import airports from '../data/airports.json'

export interface Place extends LatLng {
  label: string
  sub?: string
  iata?: string
}

type Airport = [iata: string, name: string, city: string, country: string, lat: number, lon: number]
const AIRPORTS = airports as Airport[]

export function searchAirports(q: string, limit = 6): Place[] {
  const s = q.trim().toLowerCase()
  if (!s) return []
  const scored: { p: Place; score: number }[] = []
  for (const [iata, name, city, country, lat, lon] of AIRPORTS) {
    const code = iata.toLowerCase()
    let score = 0
    if (code === s) score = 100
    else if (city.toLowerCase().startsWith(s)) score = 60
    else if (name.toLowerCase().includes(s) || city.toLowerCase().includes(s)) score = 30
    else if (country.toLowerCase().startsWith(s)) score = 10
    if (score) scored.push({ score, p: { label: `${city} (${iata})`, sub: `${name}, ${country}`, iata, lat, lon } })
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.p)
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] }
  properties: { name?: string; city?: string; state?: string; country?: string; osm_value?: string }
}

export async function searchPlaces(q: string, signal?: AbortSignal): Promise<Place[]> {
  if (q.trim().length < 2) return []
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lang=en`
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error('Place search failed')
  const data = (await res.json()) as { features: PhotonFeature[] }
  const seen = new Set<string>()
  return data.features
    .map((f) => {
      const p = f.properties
      const sub = [p.city !== p.name ? p.city : undefined, p.state, p.country].filter(Boolean).join(', ')
      return { label: p.name ?? sub, sub, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }
    })
    .filter((p) => {
      const k = `${p.label}|${p.sub}`
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
}

export interface RoadRoute {
  points: LatLng[]
  durationSec: number
  distanceKm: number
}

export async function roadRoute(a: LatLng, b: LatLng): Promise<RoadRoute> {
  const url = `https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=full&geometries=geojson`
  const res = await fetch(url)
  if (!res.ok) throw new Error('Routing service unavailable')
  const data = await res.json()
  if (data.code !== 'Ok' || !data.routes?.length) throw new Error('No road route found')
  const r = data.routes[0]
  return {
    points: (r.geometry.coordinates as [number, number][]).map(([lon, lat]) => ({ lat, lon })),
    durationSec: r.duration,
    distanceKm: r.distance / 1000,
  }
}
