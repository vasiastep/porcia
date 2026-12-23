import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'
import { ScriptError } from './environment'

export type Prompt = {
  ask(question: string, options?: { hidden?: boolean }): Promise<string>
  close(): void
}

/** Reads answers line by line. A hidden answer is not echoed to the terminal. */
export function createPrompt(): Prompt {
  let muted = false
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!muted) process.stdout.write(chunk, encoding as BufferEncoding)
      done()
    },
  })
  const reader = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY === true })
  const lines = reader[Symbol.asyncIterator]()
  let closed = false
  reader.once('close', () => {
    closed = true
  })

  return {
    async ask(question, { hidden = false } = {}) {
      // The reader draws the line again while the answer is typed, so it has to know the question.
      reader.setPrompt(question)
      // Answers from a pipe end before the last question. The lines that were read are still there.
      if (closed) process.stdout.write(question)
      else reader.prompt()
      muted = hidden
      const { value, done } = await lines.next()
      muted = false
      if (hidden) process.stdout.write('\n')
      if (done) throw new ScriptError('Введення перервано, нічого не змінено.')
      return value
    },
    close: () => reader.close(),
  }
}
