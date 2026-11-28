import { useEffect, useRef } from 'react'
import L from 'leaflet'
import type { Sample } from '../lib/sunside'
import type { LatLng } from '../lib/geo'
import { SIDE_COLOR } from './colors'

interface Props {
  points: LatLng[] | null
  samples: Sample[] | null
  index: number
  from?: LatLng | null
  to?: LatLng | null
}

function markerHtml(s: Sample) {
  const day = s.side !== 'night'
  // Sun dot sits on a ring in the direction of the sun's azimuth (map is north-up).
  const r = 30
  const a = (s.sunAz * Math.PI) / 180
  const sx = 40 + r * Math.sin(a)
  const sy = 40 - r * Math.cos(a)
  return `
  <svg width="80" height="80" viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
    <circle cx="40" cy="40" r="${r}" fill="none" stroke="rgba(0,0,0,.12)" stroke-dasharray="3 3"/>
    ${day ? `<line x1="40" y1="40" x2="${sx}" y2="${sy}" stroke="#f59e0b" stroke-width="2" stroke-dasharray="2 3"/>
    <circle cx="${sx}" cy="${sy}" r="8" fill="#fbbf24" stroke="#fff" stroke-width="2"/>` :
    `<text x="${sx}" y="${sy + 5}" font-size="14" text-anchor="middle">🌙</text>`}
    <g transform="rotate(${s.heading} 40 40)">
      <path d="M40 24 L50 50 L40 45 L30 50 Z" fill="#111827" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
    </g>
  </svg>`
}

export default function RouteMap({ points, samples, index, from, to }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const routeLayer = useRef<L.LayerGroup | null>(null)
  const marker = useRef<L.Marker | null>(null)

  useEffect(() => {
    if (!el.current || map.current) return
    const m = L.map(el.current, { zoomControl: true, worldCopyJump: true }).setView([22.5, 80], 4)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(m)
    routeLayer.current = L.layerGroup().addTo(m)
    map.current = m
    return () => {
      m.remove()
      map.current = null
    }
  }, [])

  // Draw the route, coloured by which side the sun is on.
  useEffect(() => {
    const m = map.current, layer = routeLayer.current
    if (!m || !layer) return
    layer.clearLayers()
    marker.current = null
    if (!points?.length) return
    const ll = points.map((p) => [p.lat, p.lon] as [number, number])
    L.polyline(ll, { color: '#000', weight: 7, opacity: 0.15 }).addTo(layer)
    if (samples?.length) {
      for (let i = 1; i < samples.length; i++) {
        const a = samples[i - 1], b = samples[i]
        L.polyline([[a.pos.lat, a.pos.lon], [b.pos.lat, b.pos.lon]], {
          color: SIDE_COLOR[a.side],
          weight: 5,
          opacity: 0.35 + 0.65 * Math.max(a.intensity, a.side === 'night' ? 0.6 : 0.2),
        }).addTo(layer)
      }
    }
    const dot = (p: LatLng, c: string) =>
      L.circleMarker([p.lat, p.lon], { radius: 7, color: '#fff', weight: 2, fillColor: c, fillOpacity: 1 }).addTo(layer)
    if (from) dot(from, '#16a34a')
    if (to) dot(to, '#dc2626')
    m.fitBounds(L.latLngBounds(ll), { padding: [30, 30] })
  }, [points, samples, from, to])

  // Move the vehicle + sun marker as the timeline is scrubbed.
  useEffect(() => {
    const layer = routeLayer.current
    const s = samples?.[index]
    if (!layer || !s) return
    const icon = L.divIcon({ className: 'sun-marker', html: markerHtml(s), iconSize: [80, 80], iconAnchor: [40, 40] })
    if (!marker.current) marker.current = L.marker([s.pos.lat, s.pos.lon], { icon, interactive: false }).addTo(layer)
    else marker.current.setLatLng([s.pos.lat, s.pos.lon]).setIcon(icon)
  }, [samples, index])

  return <div ref={el} className="h-full min-h-[320px] w-full rounded-2xl" />
}
