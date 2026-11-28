import type { Place } from './routing'

const KEY = 'sunside-recent'
const MAX = 8

const isPlace = (p: unknown): p is Place =>
  !!p && typeof p === 'object' &&
  typeof (p as Place).label === 'string' &&
  typeof (p as Place).lat === 'number' &&
  typeof (p as Place).lon === 'number'

export const samePlace = (a: Place, b: Place) =>
  a.label === b.label && Math.abs(a.lat - b.lat) < 1e-4 && Math.abs(a.lon - b.lon) < 1e-4

/** Places this browser picked before, newest first. Empty when storage is unavailable. */
export function getRecent(): Place[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter(isPlace) : []
  } catch {
    return []
  }
}

export function addRecent(p: Place) {
  try {
    const list = [p, ...getRecent().filter((x) => !samePlace(x, p))].slice(0, MAX)
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    /* storage unavailable: recents are a convenience only */
  }
}
