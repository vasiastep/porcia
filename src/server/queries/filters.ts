import 'server-only'
import { searchPattern } from '@/domain/rules'

/** The text is matched literally, it never becomes a MongoDB expression. */
export function nameFilter(query: string): { name?: { $regex: string; $options: string } } {
  const pattern = searchPattern(query)
  return pattern ? { name: { $regex: pattern, $options: 'i' } } : {}
}
