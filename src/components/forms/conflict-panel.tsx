'use client'

import { Button } from '@/components/ui/button'

export type Difference = { label: string; saved: string; mine: string }

type Props = { title: string; differences: Difference[]; onKeepMine: () => void; onTakeSaved: () => void }

/** The record changed elsewhere. The owner sees the difference and decides before saving again. */
export function ConflictPanel({ title, differences, onKeepMine, onTakeSaved }: Props) {
  return (
    <section role="alert" className="flex flex-col gap-3 rounded-xl border border-destructive bg-card p-4">
      <h2 className="font-semibold">{title}</h2>
      {differences.length > 0 ? (
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-1 pr-2 font-normal">Поле</th>
              <th className="py-1 pr-2 font-normal">Збережено</th>
              <th className="py-1 font-normal">У формі</th>
            </tr>
          </thead>
          <tbody>
            {differences.map(({ label, saved, mine }, index) => (
              <tr key={index} className="border-t align-top">
                <th className="py-1.5 pr-2 text-left font-medium">{label}</th>
                <td className="py-1.5 pr-2">{saved}</td>
                <td className="py-1.5">{mine}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-sm">Введені значення збігаються зі збереженими.</p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" variant="outline" onClick={onTakeSaved}>
          Взяти збережене
        </Button>
        <Button type="button" variant="outline" onClick={onKeepMine}>
          Залишити моє й перевірити
        </Button>
      </div>
    </section>
  )
}
