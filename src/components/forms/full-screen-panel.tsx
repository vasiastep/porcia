'use client'

import { Dialog as DialogPrimitive } from 'radix-ui'
import { XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { usePanelGuard } from './discard'

type Props = {
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called after the panel has closed and given up the focus. */
  onClosed?: () => void
  children: React.ReactNode
}

/** Covers the whole phone screen, so the keyboard never hides the fields at the top. */
export function FullScreenPanel({ title, open, onOpenChange, onClosed, children }: Props) {
  const { ask, guard } = usePanelGuard()
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => (next ? onOpenChange(true) : ask(() => onOpenChange(false)))}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          // The recent items matter more than the keyboard, so the search field does not take the focus.
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus()
          }}
          onCloseAutoFocus={(event) => {
            if (!onClosed) return
            event.preventDefault()
            onClosed()
          }}
          className="fixed inset-0 z-50 flex h-dvh flex-col bg-background pt-[env(safe-area-inset-top,0px)] outline-none md:inset-x-0 md:top-8 md:mx-auto md:h-[calc(100dvh-4rem)] md:max-w-xl md:rounded-xl"
        >
          <div className="flex min-h-14 items-center justify-between gap-2 border-b pr-1 pl-4">
            <DialogPrimitive.Title className="text-lg font-semibold">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Закрити">
                <XIcon />
              </Button>
            </DialogPrimitive.Close>
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4">{guard(children)}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
