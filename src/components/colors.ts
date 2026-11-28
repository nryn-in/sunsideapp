import type { Side } from '../lib/sunside'

export const SIDE_COLOR: Record<Side, string> = {
  left: '#f97316', // orange
  right: '#2563eb', // blue
  front: '#a8a29e',
  back: '#a8a29e',
  night: '#334155',
}

export const SIDE_LABEL: Record<Side, string> = {
  left: 'Sun on LEFT',
  right: 'Sun on RIGHT',
  front: 'Sun ahead',
  back: 'Sun behind',
  night: 'Sun down',
}
