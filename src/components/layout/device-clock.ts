'use client'

import { useSyncExternalStore } from 'react'
import { localDate } from '@/domain/dates'

const never = () => () => {}

/** `false` on the server and during hydration. Local dates and ids exist only after that. */
export function useHydrated(): boolean {
  return useSyncExternalStore(never, () => true, () => false)
}

function watchClock(onChange: () => void) {
  const timer = setInterval(onChange, 30_000)
  document.addEventListener('visibilitychange', onChange)
  window.addEventListener('focus', onChange)
  window.addEventListener('pageshow', onChange)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onChange)
    window.removeEventListener('focus', onChange)
    window.removeEventListener('pageshow', onChange)
  }
}

/** Today by the calendar of the device, `null` until hydration. Changes after midnight. */
export function useToday(): string | null {
  return useSyncExternalStore<string | null>(watchClock, () => localDate(new Date()), () => null)
}
