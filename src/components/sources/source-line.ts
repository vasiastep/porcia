import type { Failure, SourceOption } from '@/domain/contract'
import { parseDecimal, tidyGrams, toDecimalInput } from '@/domain/numbers'
import { forGrams, gramsForPieces } from '@/domain/nutrition'
import { canRefresh } from '@/domain/rules'
import type { Nutrition } from '@/domain/types'

/** A line with a source in an open form: a portion, an ingredient or a recipe item. */
export type SourceLine = {
  key: string
  kind: 'product' | 'dish'
  existingLineId: string | null
  sourceId: string
  name: string
  per100: Nutrition
  grams: string
  pieces: string
  preparedOn: string | null
  cookedWeightG: number | null
  /** The source as it is now. A new line always has it. */
  current: SourceOption | null
  refreshed: boolean
  finish: boolean
  /** Energy per 100 g before the source changed. */
  changedFromKcal: number | null
}
type OtherLine = { key: string; kind: 'oneOff' }
type WithLines<L> = { lines: L[] }

export function sourceLine(source: SourceOption, per100: Nutrition, grams: number | null): SourceLine {
  return {
    key: crypto.randomUUID(),
    kind: source.kind,
    existingLineId: null,
    sourceId: source.id,
    name: source.name,
    per100,
    grams: toDecimalInput(grams),
    pieces: '',
    preparedOn: source.kind === 'dish' ? source.preparedOn : null,
    cookedWeightG: source.kind === 'dish' ? source.cookedWeightG : null,
    current: source,
    refreshed: false,
    finish: false,
    changedFromKcal: null,
  }
}

export function changeLine<L extends SourceLine | OtherLine, D extends WithLines<L>>(draft: D, key: string, part: Partial<SourceLine>): D {
  return { ...draft, lines: draft.lines.map((line) => (line.key === key && line.kind !== 'oneOff' ? { ...line, ...part } : line)) }
}

export function removeLine<L extends { key: string }, D extends WithLines<L>>(draft: D, key: string): D {
  return { ...draft, lines: draft.lines.filter((line) => line.key !== key) }
}

export const unitWeight = ({ current }: SourceLine): number | null =>
  current?.kind === 'product' ? current.unitWeightG : null

/** Pieces are optional, but a wrong number must not leave the old weight without a word. */
export const piecesError = ({ pieces }: SourceLine): string | null =>
  pieces.trim() !== '' && parseDecimal(pieces) === null ? 'Введіть число від 0' : null

/** Pieces only fill the weight, which stays the value that is saved. */
export function piecesToGrams(pieces: string, unitWeightG: number): Partial<SourceLine> {
  const count = parseDecimal(pieces)
  return count === null ? { pieces } : { pieces, grams: toDecimalInput(tidyGrams(gramsForPieces(count, unitWeightG))) }
}

export function sourceNutrition({ per100, grams }: SourceLine): Nutrition | null {
  const weight = parseDecimal(grams)
  return weight === null ? null : forGrams(per100, weight)
}

export function isRefreshable(line: SourceLine): boolean {
  return line.existingLineId !== null && !line.refreshed && canRefresh(line.per100, line.current?.per100)
}

/** Takes the current values of the source. The grams stay. */
export function refreshLine(line: SourceLine, source: SourceOption | null = line.current): Partial<SourceLine> {
  if (!source?.per100) return {}
  return {
    name: source.name,
    per100: source.per100,
    preparedOn: source.kind === 'dish' ? source.preparedOn : null,
    cookedWeightG: source.kind === 'dish' ? source.cookedWeightG : null,
    current: source,
    refreshed: line.existingLineId !== null,
  }
}

type Stored = { key: string; kind: string; name: string; sourceId?: string }

/**
 * Finds the stored line of every line in the form. A line that the form added can be stored too, when the answer to the
 * first attempt was lost. Then it is recognised by its source, and a one-off portion by its name.
 */
export function matchStored<L extends Stored & { existingLineId: string | null }>(lines: L[], stored: L[], openedLineIds: string[]): Map<string, L> {
  const matched = new Map<string, L>()
  const free = new Map(stored.map((line) => [line.key, line]))
  const take = (line: L, now: L | undefined) => {
    if (!now) return
    matched.set(line.key, now)
    free.delete(now.key)
  }
  for (const line of lines) if (line.existingLineId !== null) take(line, free.get(line.existingLineId))
  for (const line of lines) {
    if (matched.has(line.key)) continue
    take(
      line,
      [...free.values()].find(
        (now) =>
          !openedLineIds.includes(now.key) &&
          now.kind === line.kind &&
          (line.kind === 'oneOff' ? now.name === line.name : now.sourceId === line.sourceId),
      ),
    )
  }
  return matched
}

/** A line that was removed elsewhere is added again from its source. Without an available source it cannot stay. */
export function asNewLine(line: SourceLine): SourceLine | null {
  const source = line.current
  if (!source?.per100 || (source.kind === 'dish' && source.status !== 'available')) return null
  return {
    ...sourceLine(source, source.per100, null),
    key: line.key,
    grams: line.grams,
    pieces: line.pieces,
    finish: line.finish,
    changedFromKcal: canRefresh(line.per100, source.per100) ? line.per100.kcal : null,
  }
}

/** Sources that changed under the form. Nothing is saved until the owner has seen the new values. */
export function applyChangedSources<L extends SourceLine | OtherLine, D extends WithLines<L>>(
  draft: D,
  sources: NonNullable<Failure['sources']>,
): D {
  return {
    ...draft,
    lines: draft.lines.map((line, index) => {
      const source = sources.find((changed) => changed.line === index)?.source
      if (!source || line.kind === 'oneOff') return line
      const usesCurrent = line.existingLineId === null || line.refreshed
      return usesCurrent
        ? { ...line, changedFromKcal: line.per100.kcal, ...refreshLine(line, source) }
        : { ...line, current: source }
    }),
  }
}
