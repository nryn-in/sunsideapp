import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { sunOnSide, type Sample, type SeatSide } from '../lib/sunside'
import { Path, type LatLng } from '../lib/geo'
import { GEOAPIFY_KEY } from '../lib/routing'

/** Map padding (px) that keeps the route clear of UI drawn over the map. */
export interface FitPadding {
  tl: [number, number]
  br: [number, number]
}

interface Props {
  points: LatLng[]
  samples: Sample[]
  index: number
  /** Recommended side: stretches where the sun falls on it are drawn in amber. */
  side: SeatSide | null
  from: LatLng
  to: LatLng
  getPadding?: () => FitPadding
  className?: string
}

const S = 150 // marker size (px)
const C = S / 2

/** Vehicle arrow plus sunlight, drawn north-up: the sun, rays falling on the vehicle and a glow on the lit side. */
function markerHtml(s: Sample) {
  const day = s.side !== 'night'
  const a = (s.sunAz * Math.PI) / 180
  const ux = Math.sin(a), uy = -Math.cos(a) // towards the sun
  const px = -uy, py = ux
  const alt = Math.max(0, s.sunAlt)
  const dist = 34 + 34 * Math.cos((alt * Math.PI) / 180) // a high sun sits closer
  const sx = C + ux * dist, sy = C + uy * dist
  const strength = 0.25 + 0.75 * s.intensity

  let sun: string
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
      <circle cx="${C + ux * 9}" cy="${C + uy * 9}" r="20" fill="url(#sun-glow)" opacity="${strength}"/>
      ${rays}
      <circle cx="${sx}" cy="${sy}" r="9" fill="#fbbf24" stroke="#fff" stroke-width="2"/>`
  } else {
    sun = `<circle cx="${sx}" cy="${sy}" r="6" fill="#cbd5e1" stroke="#fff" stroke-width="1.5"/>`
  }

  return `
  <svg width="${S}" height="${S}" viewBox="0 0 ${S} ${S}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="sun-glow"><stop offset="0%" stop-color="#fbbf24" stop-opacity=".9"/><stop offset="100%" stop-color="#fbbf24" stop-opacity="0"/></radialGradient>
    </defs>
    ${sun}
    <g transform="rotate(${s.heading} ${C} ${C})">
      <path class="marker-arrow" d="M${C} ${C - 13} L${C + 9} ${C + 10} L${C} ${C + 5} L${C - 9} ${C + 10} Z" stroke-width="2" stroke-linejoin="round"/>
    </g>
  </svg>`
}

export default function RouteMap({ points, samples, index, side, from, to, getPadding, className }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const routeLayer = useRef<L.LayerGroup | null>(null)
  const marker = useRef<L.Marker | null>(null)
  const padding = useRef(getPadding)
  padding.current = getPadding

  useEffect(() => {
    const m = L.map(el.current!, { zoomControl: false, worldCopyJump: true })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: GEOAPIFY_KEY ? '© OpenStreetMap · <a href="https://www.geoapify.com" target="_blank" rel="noopener">Geoapify</a>' : '© OpenStreetMap',
    }).addTo(m)
    m.attributionControl.setPrefix(false).setPosition('topright')
    routeLayer.current = L.layerGroup().addTo(m)
    map.current = m
    return () => {
      m.remove()
      map.current = null
      marker.current = null
    }
  }, [])

  // Route: plain where your side is shaded, amber where the sun reaches it, dotted at night.
  useEffect(() => {
    const layer = routeLayer.current
    if (!layer) return
    layer.clearLayers()
    const path = new Path(points)
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1], b = samples[i]
      const night = a.side === 'night'
      const sun = !night && side !== null && sunOnSide(a, side)
      L.polyline(
        path.slice(a.dist, b.dist).map((p) => [p.lat, p.lon] as [number, number]),
        {
          className: night ? 'route-night' : sun ? 'route-sun' : 'route-shade',
          weight: sun ? 6 : 4,
          opacity: sun ? 0.3 + 0.7 * a.intensity : 0.9,
          dashArray: night ? '1 8' : undefined,
          lineCap: 'round',
          lineJoin: 'round',
          interactive: false,
        },
      ).addTo(layer)
    }
    const stop = (p: LatLng, end: boolean) =>
      L.circleMarker([p.lat, p.lon], {
        radius: 5,
        weight: 2.5,
        fillOpacity: 1,
        className: end ? 'route-stop route-stop-end' : 'route-stop',
        interactive: false,
      }).addTo(layer)
    stop(from, false)
    stop(to, true)
  }, [points, samples, side, from, to])

  // Fit the whole route on screen, and again when the window changes size.
  useEffect(() => {
    const m = map.current
    if (!m || !points.length) return
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lon] as [number, number]))
    const fit = () => {
      const pad = padding.current?.() ?? { tl: [32, 32], br: [32, 32] }
      m.fitBounds(bounds, { paddingTopLeft: pad.tl, paddingBottomRight: pad.br, maxZoom: 14, animate: false })
    }
    fit()
    let timer: number | undefined
    const onResize = () => {
      clearTimeout(timer)
      timer = window.setTimeout(fit, 150)
    }
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      clearTimeout(timer)
    }
  }, [points])

  // Vehicle and sunlight at the chosen moment; the map dims while the sun is down.
  useEffect(() => {
    const m = map.current
    const s = samples[index]
    if (!m || !s) return
    m.getPane('tilePane')?.classList.toggle('is-night', s.side === 'night')
    const icon = L.divIcon({ className: 'sun-marker', html: markerHtml(s), iconSize: [S, S], iconAnchor: [C, C] })
    if (!marker.current) {
      marker.current = L.marker([s.pos.lat, s.pos.lon], { icon, interactive: false, keyboard: false, zIndexOffset: 1000 }).addTo(m)
    } else {
      marker.current.setLatLng([s.pos.lat, s.pos.lon]).setIcon(icon)
    }
  }, [samples, index])

  return <div ref={el} className={className} />
}
