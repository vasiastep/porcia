'use client'

import { useActionState, useState } from 'react'
import { EyeIcon, EyeOffIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { login, type LoginState } from '@/server/actions/auth'

const INITIAL: LoginState = { error: null, email: '' }

export function LoginForm() {
  const [state, action, pending] = useActionState(login, INITIAL)
  const [visible, setVisible] = useState(false)

  return (
    <form action={action} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Електронна пошта</Label>
        <Input
          key={state.email}
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          defaultValue={state.email}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Пароль</Label>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={visible ? 'text' : 'password'}
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            className="pr-12"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute top-0 right-0"
            aria-label={visible ? 'Приховати пароль' : 'Показати пароль'}
            aria-pressed={visible}
            onClick={() => setVisible((value) => !value)}
          >
            {visible ? <EyeOffIcon /> : <EyeIcon />}
          </Button>
        </div>
      </div>
      <p role="alert" className="text-sm text-destructive empty:hidden">
        {state.error}
      </p>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? 'Перевіряю…' : 'Увійти'}
      </Button>
    </form>
  )
}
