import { useCallback, useEffect, useRef, useState } from 'react'

export type Direction = 'fwd' | 'back'

/**
 * Step navigation backed by browser history, so the phone's back gesture and the
 * browser's back button move between screens like pages.
 */
export function useSteps() {
  const [state, setState] = useState<{ step: number; dir: Direction }>({ step: 0, dir: 'fwd' })
  const current = useRef(0)

  useEffect(() => {
    history.replaceState({ step: 0 }, '')
    const onPop = (e: PopStateEvent) => {
      const s = typeof e.state?.step === 'number' ? e.state.step : 0
      if (s === current.current) return
      setState({ step: s, dir: s > current.current ? 'fwd' : 'back' })
      current.current = s
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const go = useCallback((s: number) => {
    current.current = s
    setState({ step: s, dir: 'fwd' })
    history.pushState({ step: s }, '')
  }, [])

  const back = useCallback(() => history.back(), [])

  /** Jump back to the first screen, unwinding the history entries we added. */
  const restart = useCallback(() => {
    const n = current.current
    current.current = 0
    setState({ step: 0, dir: 'back' })
    if (n > 0) history.go(-n)
  }, [])

  return { ...state, go, back, restart }
}
