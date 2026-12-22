'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Input } from '@/components/ui/input'

/** Keeps the query in the address, so it survives a visit to a card. */
export function SearchBox({ label }: { label: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const query = params.get('q') ?? ''
  const [text, setText] = useState(query)
  const [shown, setShown] = useState(query)
  /** Queries that this field put into the address and that have not come back yet. */
  const [sent, setSent] = useState<string[]>([])
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  if (query !== shown) {
    // A link such as «Очистити пошук» changed the address, so the field follows it.
    const own = sent.lastIndexOf(query)
    setShown(query)
    setSent(own < 0 ? [] : sent.slice(own + 1))
    if (own < 0) setText(query)
  }

  function change(value: string) {
    setText(value)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      const next = new URLSearchParams(params)
      if (value.trim()) next.set('q', value)
      else next.delete('q')
      setSent((queries) => [...queries, next.get('q') ?? ''])
      router.replace(`${pathname}?${next}`, { scroll: false })
    }, 250)
  }
  return (
    <Input
      type="search"
      aria-label={label}
      placeholder={label}
      value={text}
      onChange={(event) => change(event.target.value)}
      enterKeyHint="search"
      autoComplete="off"
    />
  )
}
