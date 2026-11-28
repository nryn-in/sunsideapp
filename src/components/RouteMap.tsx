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

const S = 150 // marker size (px)
const C = S / 2

/** Vehicle arrow + sunlight drawn in map space (north-up): sun, rays and a glow on the lit side. */
function markerHtml(s: Sample) {
  const day = s.side !== 'night'
  const a = (s.sunAz * Math.PI) / 180
  const ux = Math.sin(a), uy = -Math.cos(a) // towards the sun
  const px = -uy, py = ux
  const alt = Math.max(0, s.sunAlt)
  const dist = 34 + 34 * Math.cos((alt * Math.PI) / 180) // high sun sits closer
  const sx = C + ux * dist, sy = C + uy * dist
  const strength = 0.25 + 0.75 * s.intensity

  let sun = ''
  if (day) {
    const rays = [-2, -1, 0, 1, 2]
      .map((k) => {
        const ox = px * k * 9, oy = py * k * 9
        const x1 = sx + ox - ux * 10, y1 = sy + oy - uy * 10
        const x2 = C + ox + ux * 14, y2 = C + oy + uy * 14
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" stroke-dasharray="4 5" opacity="${strength}"><animate attributeName="stroke-dashoffset" from="9" to="0" dur="0.6s" repeatCount="indefinite"/></line>`
      })
      .join('')
    sun = `
      <circle cx="${C + ux * 9}" cy="${C + uy * 9}" r="20" fill="url(#glow)" opacity="${strength}"/>
      ${rays}
      <circle cx="${sx}" cy="${sy}" r="9" fill="#fbbf24" stroke="#fff" stroke-width="2"/>`
  } else {
    sun = `<circle cx="${sx}" cy="${sy}" r="6" fill="#cbd5e1" stroke="#fff" stroke-width="1.5"/>`
  }

  return `
  <svg width="${S}" height="${S}" viewBox="0 0 ${S} ${S}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="glow"><stop offset="0%" stop-color="#fbbf24" stop-opacity=".9"/><stop offset="100%" stop-color="#fbbf24" stop-opacity="0"/></radialGradient>
    </defs>
    ${sun}
    <g transform="rotate(${s.heading} ${C} ${C})">
      <path d="M${C} ${C - 13} L${C + 9} ${C + 10} L${C} ${C + 5} L${C - 9} ${C + 10} Z" fill="var(--color-stone-900)" stroke="var(--color-surface)" stroke-width="2" stroke-linejoin="round"/>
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
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, worldCopyJump: true }).setView([22.5, 80], 4)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '© OpenStreetMap',
    }).addTo(m)
    m.attributionControl.setPrefix(false)
    routeLayer.current = L.layerGroup().addTo(m)
    map.current = m
    return () => {
      m.remove()
      map.current = null
    }
  }, [])

  // Route, coloured by which side the sun is on.
  useEffect(() => {
    const m = map.current, layer = routeLayer.current
    if (!m || !layer) return
    layer.clearLayers()
    marker.current = null
    if (!points?.length) return
    const ll = points.map((p) => [p.lat, p.lon] as [number, number])
    if (samples?.length) {
      for (let i = 1; i < samples.length; i++) {
        const a = samples[i - 1], b = samples[i]
        L.polyline([[a.pos.lat, a.pos.lon], [b.pos.lat, b.pos.lon]], {
          color: SIDE_COLOR[a.side],
          weight: 4,
          opacity: a.side === 'night' ? 0.5 : 0.3 + 0.7 * a.intensity,
          lineCap: 'round',
        }).addTo(layer)
      }
    } else {
      L.polyline(ll, { color: '#78716c', weight: 3 }).addTo(layer)
    }
    const dot = (p: LatLng) =>
      L.circleMarker([p.lat, p.lon], { radius: 4, color: '#78716c', weight: 2, fillColor: '#fff', fillOpacity: 1 }).addTo(layer)
    if (from) dot(from)
    if (to) dot(to)
    m.fitBounds(L.latLngBounds(ll), { padding: [40, 40] })
  }, [points, samples, from, to])

  // Vehicle + sunlight at the scrubbed moment; the map dims when the sun is down.
  useEffect(() => {
    const m = map.current, layer = routeLayer.current
    const s = samples?.[index]
    if (!m || !layer) return
    m.getPane('tilePane')!.classList.toggle('is-night', !!s && s.side === 'night')
    if (!s) return
    const icon = L.divIcon({ className: 'sun-marker', html: markerHtml(s), iconSize: [S, S], iconAnchor: [C, C] })
    if (!marker.current) marker.current = L.marker([s.pos.lat, s.pos.lon], { icon, interactive: false }).addTo(layer)
    else marker.current.setLatLng([s.pos.lat, s.pos.lon]).setIcon(icon)
  }, [samples, index])

  return <div ref={el} className="h-full w-full" />
}
