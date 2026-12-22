/** Round axis marks from 0 up to a mark that is not below the highest value. */
export function axisMarks(highest: number): number[] {
  if (!(highest > 0)) return [0, 1]
  const rough = highest / 3
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((size) => size >= rough * (1 - 1e-9))!
  const count = Math.ceil(highest / step - 1e-9)
  return Array.from({ length: count + 1 }, (_, index) => index * step)
}

/** A week has all labels, a longer period at most five. They are counted back from the last day. */
export function hasLabel(index: number, total: number): boolean {
  const limit = total <= 7 ? 7 : 5
  return (total - 1 - index) % Math.ceil(total / limit) === 0
}
