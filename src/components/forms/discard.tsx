'use client'

import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

type Action = () => void

/** Asks whether the entered data may be lost. */
export function DiscardDialog({ open, onKeep, onDiscard }: { open: boolean; onKeep: Action; onDiscard: Action }) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onKeep()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Відкинути зміни?</AlertDialogTitle>
          <AlertDialogDescription>Введені дані ще не записано.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Продовжити редагування</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDiscard}>
            Відкинути зміни
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

type Panel = { report: (dirty: boolean) => void; ask: (leave: Action) => void }
const PanelContext = createContext<Panel | null>(null)

/** A form in a panel reports its changes, so that closing the panel does not lose them without a question. */
export function useReportDirty(dirty: boolean) {
  const panel = useContext(PanelContext)
  useEffect(() => {
    panel?.report(dirty)
    return () => panel?.report(false)
  }, [panel, dirty])
}

/** Leaves the form inside of a panel, for example back to the search. */
export function useAskInPanel(): Panel['ask'] {
  const panel = useContext(PanelContext)
  return panel ? panel.ask : (leave) => leave()
}

export function usePanelGuard() {
  const dirty = useRef(false)
  const [leave, setLeave] = useState<Action | null>(null)
  const panel = useMemo<Panel>(
    () => ({
      report: (next) => {
        dirty.current = next
      },
      ask: (next) => {
        if (dirty.current) setLeave(() => next)
        else next()
      },
    }),
    [],
  )
  const guard = (children: React.ReactNode) => (
    <PanelContext value={panel}>
      {children}
      <DiscardDialog
        open={leave !== null}
        onKeep={() => setLeave(null)}
        onDiscard={() => {
          setLeave(null)
          leave?.()
        }}
      />
    </PanelContext>
  )
  return { ask: panel.ask, guard }
}
