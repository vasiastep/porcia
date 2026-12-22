import { AppError, logUnexpected } from '@/server/errors'
import { searchSources } from '@/server/queries/search'

const PRIVATE = { 'Cache-Control': 'private, no-store' }
const STATUS: Partial<Record<string, number>> = { UNAUTHENTICATED: 401, INVALID_INPUT: 400 }

export async function GET(request: Request) {
  try {
    const params = Object.fromEntries(new URL(request.url).searchParams)
    return Response.json(await searchSources(params), { headers: PRIVATE })
  } catch (error) {
    if (error instanceof AppError) {
      const { code, message } = error
      return Response.json({ code, message }, { status: STATUS[code] ?? 400, headers: PRIVATE })
    }
    logUnexpected('search', error)
    return Response.json({ code: 'UNAVAILABLE', message: 'Пошук недоступний.' }, { status: 503, headers: PRIVATE })
  }
}
