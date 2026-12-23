'use client'

import { useEffect } from 'react'
import { usePathname, type useRouter } from 'next/navigation'

type Router = ReturnType<typeof useRouter>

let visited = 0
/** The key of the history entry where a step was stopped. The key stays when the page is replaced. */
let stoppedOn: string | null = null

export function useVisitCounter() {
  const pathname = usePathname()
  useEffect(() => {
    visited += 1
  }, [pathname])
}

/** Returns to the previous page of the application with its filters and scroll position. */
export function goBack(router: Router, fallback: string) {
  if (!('navigation' in window)) return visited > 1 ? router.back() : router.replace(fallback)
  const { canGoBack, currentEntry } = window.navigation
  if (!canGoBack || !currentEntry) return router.replace(fallback)
  if (currentEntry.key !== stoppedOn) return router.back()
  replaceWith(router, window.navigation.entries()[currentEntry.index - 1]?.url ?? fallback)
}

/**
 * Stops a step through the history and returns how to make it after all.
 *
 * WebKit moves its history pointer even when the page stops the step. The next gesture and `router.back()` then
 * start from the previous page: they go one page too far, or nowhere when that page was the first one.
 * So until the entry changes, the previous page is opened by its address.
 */
export function stopStep(event: NavigateEvent, router: Router) {
  event.preventDefault()
  const key = window.navigation.currentEntry?.key ?? null
  const repeated = key !== null && key === stoppedOn
  stoppedOn = key
  const { url } = event.destination
  return () => (repeated ? goBack(router, '/diary') : replaceWith(router, url))
}

function replaceWith(router: Router, url: string) {
  stoppedOn = null
  const { pathname, search } = new URL(url, window.location.origin)
  router.replace(pathname + search)
}
