import { spawnSync } from 'node:child_process'
import { TEST_URI } from '../support/database'
import { EMAIL } from './support'

/** Uses the real scripts, so the run also proves that they work on an empty database. */
export default function globalSetup() {
  const run = (script: string, input: string) => {
    const env = { ...process.env, MONGODB_URI: TEST_URI, MONGODB_DB: process.env.E2E_DB }
    const result = spawnSync('npm', ['run', '--silent', script], { env, input, encoding: 'utf8' })
    if (result.status !== 0) throw new Error(`${script} failed: ${result.stdout}${result.stderr}`)
  }
  run('db:setup', '')
  const password = process.env.E2E_PASSWORD
  run('owner:create', `${EMAIL}\n${password}\n${password}\n`)
}
