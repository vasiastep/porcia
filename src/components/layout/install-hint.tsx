/** Safari gives no event for the installation, so the page only explains it. The installed app hides the hint. */
export function InstallHint() {
  return (
    <details className="rounded-xl border bg-card text-sm md:hidden [@media(display-mode:standalone)]:hidden">
      <summary className="flex min-h-11 cursor-pointer items-center px-4 font-medium">Як додати на Початковий екран</summary>
      <ol className="list-decimal space-y-1 pr-4 pb-4 pl-9 text-muted-foreground">
        <li>Відкрийте цю сторінку в Safari на iPhone.</li>
        <li>Натисніть «Поширити», потім «На Початковий екран».</li>
        <li>Якщо є перемикач «Відкрити як вебпрограму», увімкніть його.</li>
        <li>Натисніть «Додати» й відкрийте «Порцію» з іконки.</li>
      </ol>
    </details>
  )
}
