'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useToday } from '@/components/layout/device-clock'
import Loading from '@/app/(private)/loading'
import { diaryHref } from './links'

/** The server does not know the local calendar day, so the browser opens it. */
export function OpenToday() {
  const router = useRouter()
  const today = useToday()
  useEffect(() => {
    if (today) router.replace(diaryHref(today, today))
  }, [router, today])
  return <Loading />
}
