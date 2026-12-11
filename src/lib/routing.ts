import { haversine, type LatLng } from './geo'
import airports from '../data/airports.json'

export interface Place extends LatLng {
  label: string
  sub?: string
  iata?: string
}

type Airport = [iata: string, name: string, city: string, country: string, lat: number, lon: number]
const AIRPORTS = airports as Airport[]

const airportPlace = ([iata, name, city, country, lat, lon]: Airport): Place => ({
  label: `${city} (${iata})`,
  sub: `${name}, ${country}`,
  iata, lat, lon,
})

/** Busiest Indian airports, shown before the user types anything. */
export const POPULAR_AIRPORTS = ['DEL', 'BOM', 'BLR', 'HYD', 'MAA', 'CCU']

export function airportByCode(code: string): Place | undefined {
  const a = AIRPORTS.find((x) => x[0] === code)
  return a && airportPlace(a)
}

export function searchAirports(q: string, limit = 6): Place[] {
  const s = q.trim().toLowerCase()
  if (!s) return []
  const scored: { p: Place; score: number }[] = []
  for (const a of AIRPORTS) {
    const [iata, name, city, country] = a
    let score = 0
    if (iata.toLowerCase() === s) score = 100
    else if (city.toLowerCase().startsWith(s)) score = 60
    else if (name.toLowerCase().includes(s) || city.toLowerCase().includes(s)) score = 30
    else if (country.toLowerCase().startsWith(s)) score = 10
    if (score) scored.push({ score, p: airportPlace(a) })
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.p)
}

interface GeoHit {
  name: string
  latitude: number
  longitude: number
  admin1?: string
  country?: string
}

interface NominatimHit {
  name?: string
  display_name: string
  lat: string
  lon: string
  address?: Record<string, string>
}

const cities = async (q: string, signal?: AbortSignal): Promise<Place[]> => {
  const res = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=en&format=json`,
    { signal },
  )
  if (!res.ok) throw new Error('City search failed')
  const data = (await res.json()) as { results?: GeoHit[] }
  return (data.results ?? []).map((r) => ({
    label: r.name,
    sub: [r.admin1, r.country].filter(Boolean).join(', '),
    lat: r.latitude,
    lon: r.longitude,
  }))
}

// Bus stands, stations, landmarks. Cities above handle half-typed words; this needs whole words.
const landmarks = async (q: string, signal?: AbortSignal): Promise<Place[]> => {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=jsonv2&addressdetails=1&limit=6&accept-language=en`,
    { signal },
  )
  if (!res.ok) throw new Error('Landmark search failed')
  return ((await res.json()) as NominatimHit[]).map((r) => {
    const a = r.address ?? {}
    const label = r.name || r.display_name.split(',')[0]
    const area = a.suburb ?? a.city_district ?? a.neighbourhood
    const place = a.city ?? a.town ?? a.village ?? a.county
    return {
      label,
      sub: [area !== label ? area : undefined, place !== label ? place : undefined, a.state].filter(Boolean).join(', '),
      lat: +r.lat,
      lon: +r.lon,
    }
  })
}

/** Browser key for Geoapify (free plan, restricted to our domains in their dashboard). Unset = free fallbacks only. */
export const GEOAPIFY_KEY = import.meta.env.VITE_GEOAPIFY_KEY as string | undefined

interface GeoapifyFeature {
  properties: { address_line1?: string; address_line2?: string; name?: string; lon: number; lat: number }
}

const geoapifySearch = async (q: string, signal?: AbortSignal, near?: LatLng | null): Promise<Place[]> => {
  const bias = near ? `&bias=proximity:${near.lon},${near.lat}` : ''
  const res = await fetch(
    `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(q)}&limit=8&lang=en${bias}&apiKey=${GEOAPIFY_KEY}`,
    { signal },
  )
  if (!res.ok) throw new Error('Geoapify search failed')
  const data = (await res.json()) as { features?: GeoapifyFeature[] }
  return (data.features ?? []).map(({ properties: p }) => ({
    label: p.name ?? p.address_line1 ?? '',
    sub: p.address_line2 ?? '',
    lat: p.lat,
    lon: p.lon,
  }))
}

/**
 * Place search: cities (Open-Meteo) plus local places (Nominatim).
 * `near` sorts closest first. shortcut: Nominatim's public server asks for light use and
 * no heavy autocomplete, so swap in a keyed geocoder (e.g. Geoapify) before promoting widely.
 */
export async function searchPlaces(q: string, signal?: AbortSignal, near?: LatLng | null): Promise<Place[]> {
  if (q.trim().length < 2) return []
  if (GEOAPIFY_KEY) {
    try {
      const hits = (await geoapifySearch(q, signal, near)).filter((p) => p.label)
      if (hits.length) return hits
    } catch {
      if (signal?.aborted) throw new Error('aborted')
      // quota used up or service down: fall through to the free services
    }
  }
  const [c, l] = await Promise.allSettled([cities(q, signal), q.trim().length >= 3 ? landmarks(q, signal) : []])
  if (c.status === 'rejected' && l.status === 'rejected') throw c.reason
  const all = [...(c.status === 'fulfilled' ? c.value : []), ...(l.status === 'fulfilled' ? l.value : [])]
  const places: Place[] = []
  for (const p of all) {
    const dup = places.some((x) => x.label.toLowerCase() === p.label.toLowerCase() && haversine(x, p) < 20)
    if (!dup) places.push(p)
  }
  if (near) places.sort((a, b) => haversine(near, a) - haversine(near, b))
  return places.slice(0, 8)
}

export interface RoadRoute {
  points: LatLng[]
  durationSec: number
  distanceKm: number
}

const geoapifyRoute = async (a: LatLng, b: LatLng): Promise<RoadRoute> => {
  const res = await fetch(
    `https://api.geoapify.com/v1/routing?waypoints=${a.lat},${a.lon}|${b.lat},${b.lon}&mode=drive&apiKey=${GEOAPIFY_KEY}`,
  )
  if (!res.ok) throw new Error('Geoapify routing failed')
  const f = ((await res.json()) as { features?: { geometry: { coordinates: [number, number][][] }; properties: { distance: number; time: number } }[] }).features?.[0]
  if (!f) throw new Error('No road route found')
  return {
    points: f.geometry.coordinates.flat().map(([lon, lat]) => ({ lat, lon })),
    durationSec: f.properties.time,
    distanceKm: f.properties.distance / 1000,
  }
}

export async function roadRoute(a: LatLng, b: LatLng): Promise<RoadRoute> {
  if (GEOAPIFY_KEY) {
    try {
      return await geoapifyRoute(a, b)
    } catch {
      // quota used up or service down: fall back to the free OSRM server
    }
  }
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
