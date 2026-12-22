/** At least the height of the screen, so the save bar of a short form also stays at the bottom. */
export function RecordPage({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-4 px-4 md:min-h-0 md:pb-8">{children}</div>
}
