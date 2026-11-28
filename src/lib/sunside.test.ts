import { describe, expect, it } from 'vitest'
import { analyze, recommend, relAngle, sunOnSide } from './sunside'
import { addDaysISO, zonedToUtc } from './time'
import { Path, greatCircle } from './geo'

const north = [{ lat: 28.6, lon: 77.2 }, { lat: 29.6, lon: 77.2 }]
const south = [{ lat: 29.6, lon: 77.2 }, { lat: 28.6, lon: 77.2 }]
const tz = 'Asia/Kolkata'

describe('time', () => {
  it('converts IST wall time to UTC', () => {
    expect(zonedToUtc('2026-03-20', '08:00', tz).toISOString()).toBe('2026-03-20T02:30:00.000Z')
  })
})

describe('relAngle', () => {
  it('normalises to -180..180', () => {
    expect(relAngle(90, 0)).toBe(90)
    expect(relAngle(270, 0)).toBe(-90)
    expect(relAngle(10, 350)).toBe(20)
  })
})

describe('analyze', () => {
  it('morning heading north → sun on the right, sit left', () => {
    const a = analyze(north, zonedToUtc('2026-03-20', '08:00', tz), zonedToUtc('2026-03-20', '09:30', tz), 'bus')
    expect(a.samples.every((s) => s.side === 'right')).toBe(true)
    expect(a.rec.side).toBe('left')
    expect(a.rec.confidence).toBe('strong')
  })

  it('evening heading south → sun on the right (west), sit left', () => {
    const a = analyze(south, zonedToUtc('2026-03-20', '16:30', tz), zonedToUtc('2026-03-20', '17:45', tz), 'bus')
    expect(a.rec.side).toBe('left')
  })

  it('seek mode flips the side', () => {
    const a = analyze(north, zonedToUtc('2026-03-20', '08:00', tz), zonedToUtc('2026-03-20', '09:30', tz), 'bus', 'seek')
    expect(a.rec.side).toBe('right')
  })

  it('night trip → no recommendation', () => {
    const a = analyze(north, zonedToUtc('2026-03-20', '23:00', tz), zonedToUtc('2026-03-21', '02:00', tz), 'bus')
    expect(a.rec.side).toBeNull()
    expect(a.rec.confidence).toBe('none')
  })

  it('marks the sunny side per sample, and samples carry distance along the route', () => {
    const a = analyze(north, zonedToUtc('2026-03-20', '08:00', tz), zonedToUtc('2026-03-20', '09:30', tz), 'bus')
    const mid = a.samples[Math.floor(a.samples.length / 2)]
    expect(sunOnSide(mid, 'right')).toBe(true)
    expect(sunOnSide(mid, 'left')).toBe(false)
    expect(a.samples[0].dist).toBe(0)
    expect(a.samples[a.samples.length - 1].dist).toBeCloseTo(111.2, 0)
  })

  it('evening DEL→BOM flight (heading SW) sees sunset on the right', () => {
    const path = greatCircle({ lat: 28.556, lon: 77.1 }, { lat: 19.09, lon: 72.866 }, 100)
    const a = analyze(path, zonedToUtc('2026-11-28', '16:30', tz), zonedToUtc('2026-11-28', '18:45', tz), 'flight')
    expect(a.rec.side).toBe('left')
    expect(a.events.some((e) => e.kind === 'sunset')).toBe(true)
  })
})

describe('recommend', () => {
  const totals = { left: 5, right: 95, daylight: 120 }

  it('flips the side between shade and sun without re-running the analysis', () => {
    expect(recommend(totals, 'avoid').side).toBe('left')
    expect(recommend(totals, 'seek').side).toBe('right')
    expect(recommend(totals, 'avoid').share).toBeCloseTo(0.05)
  })

  it('calls a near-even split weak', () => {
    expect(recommend({ left: 48, right: 52, daylight: 120 }, 'avoid').confidence).toBe('weak')
  })
})

describe('Path.slice', () => {
  const path = new Path([
    { lat: 0, lon: 0 },
    { lat: 0, lon: 1 },
    { lat: 1, lon: 1 },
  ])

  it('returns the inner points plus interpolated ends', () => {
    const half = path.cum[1] / 2
    const s = path.slice(half, path.cum[1] + half)
    expect(s).toHaveLength(3)
    expect(s[0].lon).toBeCloseTo(0.5)
    expect(s[1]).toEqual({ lat: 0, lon: 1 })
    expect(s[2].lat).toBeCloseTo(0.5)
  })

  it('covers the whole path end to end', () => {
    const s = path.slice(0, path.total)
    expect(s[0]).toEqual({ lat: 0, lon: 0 })
    expect(s[s.length - 1]).toEqual({ lat: 1, lon: 1 })
  })
})

describe('dates', () => {
  it('adds days across month ends', () => {
    expect(addDaysISO('2026-11-30', 1)).toBe('2026-12-01')
  })
})
