import type { ReactNode } from 'react'
import { ArrowLeft, LoaderCircle, Moon, Sun, SunMoon } from 'lucide-react'
import type { Direction } from '../lib/steps'
import type { ThemePref } from '../lib/theme'

const THEMES: Record<ThemePref, { Icon: typeof Sun; label: string; next: ThemePref }> = {
  system: { Icon: SunMoon, label: 'Auto', next: 'light' },
  light: { Icon: Sun, label: 'Light', next: 'dark' },
  dark: { Icon: Moon, label: 'Dark', next: 'system' },
}

export function ThemeButton({ value, onChange }: { value: ThemePref; onChange: (t: ThemePref) => void }) {
  const { Icon, label, next } = THEMES[value]
  return (
    <button
      type="button"
      onClick={() => onChange(next)}
      title={`Theme: ${label}`}
      aria-label={`Theme: ${label}. Switch to ${THEMES[next].label}`}
      className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-stone-400 transition hover:bg-stone-100 hover:text-stone-900"
    >
      <Icon size={18} />
    </button>
  )
}

export function PrimaryButton({
  children, onClick, loading, disabled,
}: { children: ReactNode; onClick: () => void; loading?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-stone-900 text-base font-medium text-stone-50 transition active:scale-[0.99] disabled:opacity-40"
    >
      {loading && <LoaderCircle size={18} className="animate-spin" />}
      {children}
    </button>
  )
}

interface Props {
  step: number
  total: number
  dir: Direction
  onBack?: () => void
  theme: ThemePref
  onTheme: (t: ThemePref) => void
  eyebrow?: ReactNode
  title: string
  subtitle?: ReactNode
  children: ReactNode
  footer?: ReactNode
}

/** One full-height question screen: top bar, big title, content, and a pinned bottom action. */
export default function StepShell({ step, total, dir, onBack, theme, onTheme, eyebrow, title, subtitle, children, footer }: Props) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 md:pt-8">
      <header className="grid grid-cols-[40px_1fr_40px] items-center pt-[env(safe-area-inset-top)]">
        <div className="flex h-14 items-center">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="-ml-2 flex h-10 w-10 items-center justify-center rounded-full text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
            >
              <ArrowLeft size={20} />
            </button>
          )}
        </div>
        <div className="flex justify-center gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1} aria-label={`Step ${step + 1} of ${total}`}>
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={`h-1 rounded-full transition-all duration-300 ${i === step ? 'w-6 bg-stone-900' : i < step ? 'w-3 bg-stone-900' : 'w-3 bg-stone-200'}`}
            />
          ))}
        </div>
        <div className="flex justify-end">
          <ThemeButton value={theme} onChange={onTheme} />
        </div>
      </header>

      <main key={step} className={`flex flex-1 flex-col pt-8 ${dir === 'fwd' ? 'step-in-fwd' : 'step-in-back'}`}>
        {eyebrow}
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight">{title}</h1>
        {subtitle && <p className="mt-2 text-[15px] text-stone-500">{subtitle}</p>}
        <div className="mt-7 flex-1">{children}</div>
        {footer && (
          <div className="sticky bottom-0 -mx-5 bg-page px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </main>
    </div>
  )
}
