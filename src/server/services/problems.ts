import 'server-only'
import type { Failure, SourceOption } from '@/domain/contract'
import type { ErrorCode } from '@/domain/types'
import { AppError } from '@/server/errors'

/** Collects the problems of all lines, so the form can mark every one of them at once. */
export class Problems {
  private code: ErrorCode | null = null
  private message = ''
  private readonly fields: Record<string, string> = {}
  private readonly sources: NonNullable<Failure['sources']> = []

  /** `list` is the name of the array in the request, `portions` or `ingredients`. */
  constructor(private readonly list: string) {}

  add(code: ErrorCode, path: string, message: string) {
    this.code ??= code
    this.message ||= message
    this.fields[path] ??= message
  }

  line(code: ErrorCode, index: number, message: string) {
    this.add(code, `${this.list}.${index}`, message)
  }

  changed(index: number, source: SourceOption) {
    const what = source.kind === 'product' ? `Продукт «${source.name}» змінився` : `Страва «${source.name}» змінилася`
    this.line('VERSION_CONFLICT', index, `${what}. Перевірте показники.`)
    if (!this.sources.some(({ line }) => line === index)) this.sources.push({ line: index, source })
  }

  throwIfAny() {
    if (!this.code) return
    const sources = this.sources.length > 0 ? { sources: this.sources } : {}
    throw new AppError(this.code, this.message, { fields: this.fields, ...sources })
  }
}
