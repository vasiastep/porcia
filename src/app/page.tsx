import { redirect } from 'next/navigation'
import { hasOwnerSession } from '@/server/auth/guard'

export default async function StartPage() {
  redirect((await hasOwnerSession()) ? '/diary' : '/login')
}
