import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { InstallHint } from '@/components/layout/install-hint'
import { LoginForm } from '@/components/layout/login-form'
import { hasOwnerSession } from '@/server/auth/guard'

export const metadata: Metadata = { title: 'Вхід' }

export default async function LoginPage() {
  if (await hasOwnerSession()) redirect('/diary')
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 p-6">
      <div>
        <h1 className="text-3xl font-bold text-primary">Порція</h1>
        <p className="mt-1 text-muted-foreground">Щоденник харчування</p>
      </div>
      <LoginForm />
      <InstallHint />
    </main>
  )
}
