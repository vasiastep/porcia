import 'server-only'
import { requireOwner } from '@/server/auth/guard'

export async function readDay(date: string) {
  await requireOwner()
  return { date }
}
