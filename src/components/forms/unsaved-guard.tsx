'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { goBack } from '@/components/layout/history'
import { DiscardDialog, useReportDirty } from './discard'

/**
 * Asks before links, the back button and the back gesture leave a changed form.
 * The gesture can be stopped only where the browser supports the Navigation API.
 */
export function UnsavedGuard({ dirty }: { dirty: boolean }) {
  const router = useRouter()
  const [leave, setLeave] = useState<(() => void) | null>(null)
  const leaving = useRef(false)
  useReportDirty(dirty)

  useEffect(() => {
    if (!dirty) return
    const ask = (event: Event, next: () => void) => {
      event.preventDefault()
      event.stopPropagation()
      setLeave(() => next)
    }
    const onClick = (event: MouseEvent) => {
      // With a form in a panel over a changed page two guards are active, and only one of them asks.
      if (event.defaultPrevented) return
      if (leaving.current || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return
      if (!(event.target instanceof Element)) return
      const back = event.target.closest<HTMLElement>('[data-back]')
      if (back) return ask(event, () => goBack(router, back.dataset.back ?? '/diary'))
      const link = event.target.closest<HTMLAnchorElement>('a[href]')
      if (link && link.target !== '_blank') ask(event, () => router.push(link.pathname + link.search))
    }
    const onUnload = (event: BeforeUnloadEvent) => {
      if (!leaving.current) event.preventDefault()
    }
    const onNavigate = (event: NavigateEvent) => {
      if (leaving.current || event.navigationType !== 'traverse' || !event.cancelable || event.defaultPrevented) return
      const target = new URL(event.destination.url)
      event.preventDefault()
      // WebKit moves its history pointer even when the step is stopped, so repeating the step would go too far.
      setLeave(() => () => router.replace(target.pathname + target.search))
    }
    const navigation = 'navigation' in window ? window.navigation : null
    // The capture phase on `window` runs before the handlers of React.
    window.addEventListener('click', onClick, true)
    window.addEventListener('beforeunload', onUnload)
    navigation?.addEventListener('navigate', onNavigate)
    return () => {
      window.removeEventListener('click', onClick, true)
      window.removeEventListener('beforeunload', onUnload)
      navigation?.removeEventListener('navigate', onNavigate)
    }
  }, [dirty, router])

  return (
    <DiscardDialog
      open={leave !== null}
      onKeep={() => setLeave(null)}
      onDiscard={() => {
        leaving.current = true
        setLeave(null)
        leave?.()
      }}
    />
  )
}
