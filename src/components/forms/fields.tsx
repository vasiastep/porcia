'use client'

import { cn } from 'cn'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type FieldProps = Omit<React.ComponentProps<typeof Input>, 'onChange' | 'value'> & {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  hint?: string
}

export function Field({ id, label, value, onChange, error, hint, className, ...input }: FieldProps) {
  const described = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ')
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={described || undefined}
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  )
}

/** Weights and nutrients: the decimal keyboard, a comma or a point. */
export function NumberField(props: FieldProps) {
  return <Field type="text" inputMode="decimal" autoComplete="off" enterKeyHint="done" {...props} />
}

export function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  )
}

/** Shows the field under the header and above the keyboard. */
export function focusField(id: string, { select = false } = {}) {
  const element = document.getElementById(id)
  if (!element) return
  element.scrollIntoView({ block: 'center' })
  element.focus({ preventScroll: true })
  if (select && element instanceof HTMLInputElement) element.select()
}

/** Moves to the first field with an error, in the order of the page. Ids are the paths of the fields after `prefix`. */
export function focusFirstError(fields: Record<string, string>, prefix = '') {
  requestAnimationFrame(() => {
    const invalid = Object.keys(fields)
      .flatMap((path) => document.getElementById(prefix + path) ?? [])
      .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    if (invalid[0]) focusField(invalid[0].id)
  })
}
