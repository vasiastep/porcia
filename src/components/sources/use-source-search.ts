'use client'

import { useCallback, useEffect, useState } from 'react'
import type { SourceOption } from '@/domain/contract'

export type SearchContext = 'meal' | 'ingredient' | 'copyDish'
export type SearchKind = 'all' | 'product' | 'dish'
type Page = { items: SourceOption[]; nextCursor?: string }
type State = Page & { key: string; problem: 'none' | 'network' | 'login' }

class LoginNeeded extends Error {}

async function fetchPage(address: string, cursor: string, signal?: AbortSignal): Promise<Page> {
  const response = await fetch(`${address}&cursor=${cursor}`, { signal, cache: 'no-store' })
  if (response.status === 401) throw new LoginNeeded()
  if (!response.ok) throw new Error('Search failed')
  return response.json()
}

const problemOf = (error: unknown) => (error instanceof LoginNeeded ? 'login' : 'network')

/** An answer to an older text is aborted and ignored. */
export function useSourceSearch(context: SearchContext, kind: SearchKind, query: string) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<State | null>(null)
  const address = `/api/search?${new URLSearchParams({ context, kind, q: query })}`
  const key = `${attempt} ${address}`

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const page = await fetchPage(address, '0', controller.signal)
        if (!controller.signal.aborted) setState({ ...page, key, problem: 'none' })
      } catch (error) {
        if (!controller.signal.aborted) setState({ items: [], key, problem: problemOf(error) })
      }
    }, query ? 250 : 0)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [address, key, query])

  const loadMore = useCallback(async () => {
    if (!state?.nextCursor) return
    try {
      const page = await fetchPage(address, state.nextCursor)
      setState((now) => (now?.key === state.key ? { ...page, items: [...now.items, ...page.items], key: now.key, problem: 'none' } : now))
    } catch (error) {
      setState((now) => (now?.key === state.key ? { ...now, problem: problemOf(error) } : now))
    }
  }, [address, state])

  return {
    items: state?.items ?? [],
    loading: state?.key !== key,
    problem: state?.key === key ? state.problem : 'none',
    hasMore: state?.key === key && state.nextCursor !== undefined,
    loadMore,
    retry: () => setAttempt((value) => value + 1),
  }
}
