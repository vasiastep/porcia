import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'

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

  return {
    async ask(question, { hidden = false } = {}) {
      process.stdout.write(question)
      muted = hidden
      const { value, done } = await lines.next()
      muted = false
      if (hidden) process.stdout.write('\n')
      if (done) throw new Error('Input was closed')
      return value
    },
    close: () => reader.close(),
  }
}
