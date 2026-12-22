import { AppNav } from '@/components/layout/app-nav'
import { forPage, requireOwner } from '@/server/auth/guard'

export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  await forPage(requireOwner)
  return (
    <>
      <AppNav />
      <main className="mx-auto w-full max-w-5xl">{children}</main>
    </>
  )
}
