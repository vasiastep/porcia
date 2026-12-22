import { Badge } from '@/components/ui/badge'
import type { DishStatus } from '@/domain/types'

const NAMES: Record<DishStatus, string> = { cooking: 'Готується', available: 'У наявності', finished: 'Закінчилася' }

export function DishStatusBadge({ status }: { status: DishStatus }) {
  return <Badge variant={status === 'available' ? 'default' : 'secondary'}>{NAMES[status]}</Badge>
}
