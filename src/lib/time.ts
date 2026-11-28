import tzlookup from 'tz-lookup'
import type { LatLng } from './geo'

export function tzAt(p: LatLng): string {
  try {
    return tzlookup(p.lat, p.lon)
  } catch {
    return 'UTC'
  }
}

/** Offset (ms) of a timezone from UTC at a given instant. */
function tzOffset(tz: string, instant: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(instant))
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value)
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
  return asUtc - Math.floor(instant / 1000) * 1000
}

/** Convert a wall-clock date ("YYYY-MM-DD") + time ("HH:MM") in a timezone to a real instant. */
export function zonedToUtc(date: string, time: string, tz: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  const guess = Date.UTC(y, m - 1, d, hh, mm)
  let ts = guess - tzOffset(tz, guess)
  ts = guess - tzOffset(tz, ts) // second pass handles DST edges
  return new Date(ts)
}

export function fmtTime(d: Date, tz: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(d)
}

export function fmtDuration(ms: number): string {
  const min = Math.round(ms / 60000)
  const h = Math.floor(min / 60)
  const m = min % 60
  return h ? `${h}h ${m.toString().padStart(2, '0')}m` : `${m}m`
}

const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const fromISO = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function todayISO(): string {
  return toISO(new Date())
}

export function addDaysISO(iso: string, days: number): string {
  const d = fromISO(iso)
  d.setDate(d.getDate() + days)
  return toISO(d)
}

/** "Today, 29 Nov", "Tomorrow, 30 Nov" or "Mon 1 Dec". */
export function fmtDay(iso: string): string {
  const d = fromISO(iso)
  const short = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(d)
  const today = todayISO()
  if (iso === today) return `Today, ${short}`
  if (iso === addDaysISO(today, 1)) return `Tomorrow, ${short}`
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(d)
}

/** Current local time rounded up to the next quarter hour, as "HH:MM". */
export function nextQuarterHour(): string {
  const now = new Date()
  let mins = Math.ceil((now.getHours() * 60 + now.getMinutes() + 1) / 15) * 15
  if (mins >= 24 * 60) mins = 24 * 60 - 15
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`
}
