'use client'

import { useLayoutEffect, useRef } from 'react'

/** The fields cannot be changed while the form is being saved, otherwise a late edit would be lost without a word. */
export function FormContent({ locked, children }: { locked: boolean; children: React.ReactNode }) {
  const content = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const field = document.activeElement
    // In WebKit a field that already has the focus still accepts text inside of an inert element.
    if (locked && field instanceof HTMLElement && content.current?.contains(field)) field.blur()
  }, [locked])
  return (
    <div ref={content} inert={locked} className="contents">
      {children}
    </div>
  )
}
