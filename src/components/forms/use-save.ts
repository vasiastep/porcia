'use client'

import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Failure } from '@/domain/contract'

const TIMEOUT_MS = 25_000
const UNCONFIRMED: Failure = {
  ok: false,
  code: 'SAVE_UNCONFIRMED',
  message: 'Не вдалося підтвердити запис. Перевірте зв’язок і повторіть: дублю не буде.',
}

/**
 * Sends one request at a time. When the answer is lost the draft stays in the form,
 * and the server compares the repeated request with what it already stored.
 * An answer that comes after the form was left is ignored: the owner is already doing something else.
 */
export function useSave() {
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)
  const busy = useRef(false)
  const open = useRef(true)
  useEffect(() => {
    open.current = true
    return () => {
      open.current = false
    }
  }, [])

  async function run<R extends { ok: true }>(call: () => Promise<R | Failure>): Promise<R | Failure | null> {
    if (busy.current) return null
    busy.current = true
    setPending(true)
    setFailure(null)
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<Failure>((resolve) => {
      timer = setTimeout(() => resolve(UNCONFIRMED), TIMEOUT_MS)
    })
    const result = await Promise.race([call(), timeout]).catch(() => UNCONFIRMED)
    clearTimeout(timer)
    if (!open.current) return null
    busy.current = false
    setPending(false)
    // The form can leave the page right away, so `UnsavedGuard` has to know at once that nothing is unsaved.
    if (result.ok) flushSync(() => setDone(true))
    else setFailure(result.code === 'SAVE_UNCONFIRMED' ? UNCONFIRMED : result)
    return result
  }

  return { pending, done, failure, setFailure, run }
}
