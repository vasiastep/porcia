'use client'

import Link from 'next/link'
import { unstable_rethrow, usePathname } from 'next/navigation'
import { AppleIcon, BookOpenIcon, ChartColumnIcon, CircleUserRoundIcon, CookingPotIcon, LogOutIcon } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { logout } from '@/server/actions/auth'
import { useVisitCounter } from './history'

const SECTIONS = [
  { href: '/diary', label: 'Щоденник', icon: BookOpenIcon, paths: ['/diary'] },
  { href: '/dishes', label: 'Страви', icon: CookingPotIcon, paths: ['/dishes', '/recipes'] },
  { href: '/products', label: 'Продукти', icon: AppleIcon, paths: ['/products'] },
  { href: '/stats', label: 'Статистика', icon: ChartColumnIcon, paths: ['/stats'] },
]

/** A record page has its own header and save bar, so the phone menu is hidden there. */
export function AppNav() {
  const pathname = usePathname()
  useVisitCounter()
  const isSection = SECTIONS.some(({ href }) => href === pathname)

  const links = (className: string, activeClassName: string) =>
    SECTIONS.map(({ href, label, icon: Icon, paths }) => {
      const active = paths.some((path) => pathname === path || pathname.startsWith(`${path}/`))
      return (
        <Link
          key={href}
          href={href}
          aria-current={active ? 'page' : undefined}
          className={cn(className, active && activeClassName)}
        >
          <Icon className="size-5" aria-hidden />
          {label}
        </Link>
      )
    })

  return (
    <>
      <header className={cn('bg-primary text-primary-foreground', !isSection && 'hidden md:block')}>
        <div className="mx-auto flex h-12 max-w-5xl items-center justify-between gap-6 pr-1 pl-4 md:h-14">
          <span className="text-lg font-bold">Порція</span>
          <nav aria-label="Розділи" className="hidden flex-1 gap-1 md:flex">
            {links('flex h-11 items-center gap-2 rounded-lg px-3 hover:bg-white/10', 'bg-white/15 font-semibold')}
          </nav>
          <AccountMenu />
        </div>
      </header>
      {isSection && (
        <nav
          aria-label="Розділи"
          className="safe-bottom fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t bg-card pt-1 md:hidden"
        >
          {links(
            'flex min-h-12 flex-col items-center justify-center gap-0.5 text-xs text-muted-foreground',
            'font-semibold text-primary',
          )}
        </nav>
      )}
    </>
  )
}

async function signOut() {
  try {
    await logout()
  } catch (error) {
    // A successful logout also rejects, with the redirect to the login page.
    unstable_rethrow(error)
    toast.error('Не вдалося вийти. Перевірте зв’язок і повторіть')
  }
}

function AccountMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Обліковий запис" className="hover:bg-white/10 hover:text-white aria-expanded:bg-white/10 aria-expanded:text-white">
          <CircleUserRoundIcon className="size-6" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem className="min-h-11 text-base" onSelect={() => void signOut()}>
          <LogOutIcon /> Вийти
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
