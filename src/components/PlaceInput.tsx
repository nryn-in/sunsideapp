import { useEffect, useRef, useState } from 'react'
import { inputCls, labelCls } from './ui'
import { searchAirports, searchPlaces, type Place } from '../lib/routing'

interface Props {
  label: string
  value: Place | null
  onChange: (p: Place | null) => void
  airportsOnly?: boolean
  placeholder?: string
}

export default function PlaceInput({ label, value, onChange, airportsOnly, placeholder }: Props) {
  const [text, setText] = useState(value?.label ?? '')
  const [items, setItems] = useState<Place[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [busy, setBusy] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => setText(value?.label ?? ''), [value])

  useEffect(() => {
    if (!open || text === value?.label) return
    const local = searchAirports(text, airportsOnly ? 8 : 3)
    setItems(local)
    if (airportsOnly || text.trim().length < 2) return
    const ctl = new AbortController()
    const timer = setTimeout(async () => {
      setBusy(true)
      try {
        const remote = await searchPlaces(text, ctl.signal)
        setItems([...remote, ...local])
        setActive(0)
      } catch {
        /* keep local results */
      } finally {
        setBusy(false)
      }
    }, 300)
    return () => {
      clearTimeout(timer)
      ctl.abort()
    }
  }, [text, open, airportsOnly, value])

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const pick = (p: Place) => {
    onChange(p)
    setText(p.label)
    setOpen(false)
  }

  return (
    <div className="relative" ref={boxRef}>
      <label className={labelCls}>{label}</label>
      <input
        className={inputCls}
        value={text}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setText(e.target.value)
          setOpen(true)
          if (value) onChange(null)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
          if (e.key === 'Enter' && open && items[active]) { e.preventDefault(); pick(items[active]) }
          if (e.key === 'Escape') setOpen(false)
        }}
      />
      {busy && <span className="absolute right-3 top-9 text-xs text-stone-400">searching…</span>}
      {open && items.length > 0 && (
        <ul className="absolute z-[1000] mt-1 max-h-72 w-full overflow-auto rounded-lg border border-stone-200 bg-surface shadow-lg">
          {items.map((p, i) => (
            <li
              key={`${p.label}-${p.lat}-${p.lon}`}
              onMouseDown={(e) => { e.preventDefault(); pick(p) }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-2 ${i === active ? 'bg-stone-100' : ''}`}
            >
              <div className="text-sm font-medium">{p.label}</div>
              {p.sub && <div className="text-xs text-stone-500">{p.sub}</div>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
