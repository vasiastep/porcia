'use client'

import { useEffect } from 'react'
import { usePathname, type useRouter } from 'next/navigation'

type Router = ReturnType<typeof useRouter>

let visited = 0

export function useVisitCounter() {
  const pathname = usePathname()
  useEffect(() => {
    visited += 1
  }, [pathname])
}

/** Returns to the previous page of the application with its filters and scroll position. */
export function goBack(router: Router, fallback: string) {
  const canGoBack = 'navigation' in window ? window.navigation.canGoBack : visited > 1
  if (canGoBack) router.back()
  else router.replace(fallback)
}
