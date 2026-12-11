/** Google Analytics 4 (Firebase Analytics for web). Does nothing until VITE_GA_ID is set. */
const ID = import.meta.env.VITE_GA_ID as string | undefined

declare global {
  interface Window {
    dataLayer: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

export function initAnalytics() {
  if (!ID || window.gtag) return
  window.dataLayer = window.dataLayer || []
  // gtag.js reads the `arguments` object itself, so a rest-args arrow function would not work.
  window.gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer.push(arguments)
  }
  window.gtag('js', new Date())
  // Screens change without the URL changing, so we send our own step_view events instead.
  window.gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false })
  const s = document.createElement('script')
  s.async = true
  s.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`
  document.head.appendChild(s)
}

/** Event params are modes, buckets and screen numbers only: never place names or times. */
export const track = (name: string, params?: Record<string, string | number>) => window.gtag?.('event', name, params)

/** Rough trip length, so trips can be grouped without recording exact routes. */
export const kmBucket = (km: number) => (km < 100 ? '<100' : km < 300 ? '100-300' : km < 700 ? '300-700' : km < 1500 ? '700-1500' : '1500+')
