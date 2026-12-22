/** `today=1` marks a day that was not chosen explicitly and moves on after midnight. */
export function diaryHref(date: string, today: string | null): string {
  return date === today ? `/diary?date=${date}&today=1` : `/diary?date=${date}`
}
