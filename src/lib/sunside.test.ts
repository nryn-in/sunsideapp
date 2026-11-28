import { describe, expect, it } from 'vitest'
import { analyze, relAngle } from './sunside'
import { zonedToUtc } from './time'
import { greatCircle } from './geo'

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

  it('evening DEL→BOM flight (heading SW) sees sunset on the right', () => {
    const path = greatCircle({ lat: 28.556, lon: 77.1 }, { lat: 19.09, lon: 72.866 }, 100)
    const a = analyze(path, zonedToUtc('2026-11-28', '16:30', tz), zonedToUtc('2026-11-28', '18:45', tz), 'flight')
    expect(a.rec.side).toBe('left')
    expect(a.events.some((e) => e.kind === 'sunset')).toBe(true)
  })
})
