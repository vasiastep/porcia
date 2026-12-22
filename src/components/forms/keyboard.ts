'use client'

import { useEffect, type RefObject } from 'react'

const GAP = 12

/**
 * With `interactive-widget=resizes-content` the keyboard makes the page smaller and the save bar moves above it.
 * The browser does not know that the bar can cover the focused field, so the field is moved here.
 */
export function useFieldAboveBar(bar: RefObject<HTMLElement | null>) {
  useEffect(() => {
    let timers: number[] = []
    const stop = () => timers.forEach((timer) => window.clearTimeout(timer))
    const reveal = () => {
      const field = document.activeElement
      if (!(field instanceof HTMLInputElement) || !bar.current || !bar.current.parentElement?.contains(field)) return
      const hidden = field.getBoundingClientRect().bottom + GAP - bar.current.getBoundingClientRect().top
      if (hidden > 0) field.scrollIntoView({ block: 'center' })
    }
    const onResize = () => {
      stop()
      // Safari moves the bar about half a second after the size has changed.
      timers = [50, 300, 700, 1200].map((delay) => window.setTimeout(reveal, delay))
    }
    window.addEventListener('resize', onResize)
    window.visualViewport?.addEventListener('resize', onResize)
    // The owner scrolls on their own now.
    document.addEventListener('touchstart', stop, { passive: true })
    return () => {
      stop()
      window.removeEventListener('resize', onResize)
      window.visualViewport?.removeEventListener('resize', onResize)
      document.removeEventListener('touchstart', stop)
    }
  }, [bar])
}
