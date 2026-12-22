import { spawn } from 'node:child_process'
import { chmodSync, closeSync, mkdirSync, mkdtempSync, openSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { localDate, localTime } from '@/domain/dates'
import { ScriptError } from './environment'

const PRIVATE_COLLECTIONS = ['sessions', 'loginAttempts']
const pad = (value: number) => String(value).padStart(2, '0')

/**
 * `mongodump` gets the database by `--db`, and it refuses an address with another name in its path.
 * The path is also the default `authSource`, so that meaning is kept. Atlas sends its own one through DNS.
 */
export function addressWithoutDatabase(uri: string): string {
  const parts = /^(mongodb(?:\+srv)?:\/\/)([^/?]+)(?:\/([^?]*))?(?:\?(.*))?$/.exec(uri)
  if (!parts) throw new ScriptError('MONGODB_URI має неправильний формат.')
  const [, scheme, hosts, path = '', query = ''] = parts
  const options = query ? query.split('&') : []
  const hasSource = options.some((option) => /^authSource=/i.test(option))
  if (path && hosts!.includes('@') && scheme === 'mongodb://' && !hasSource) options.push(`authSource=${path}`)
  return `${scheme}${hosts}/${options.length > 0 ? `?${options.join('&')}` : ''}`
}

/** Writes one compressed archive that only its owner can read, and returns its path. */
export async function backupDatabase(uri: string, dbName: string, directory: string, now = new Date()): Promise<string> {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  chmodSync(directory, 0o700)
  const time = `${localTime(now).replace(':', '-')}-${pad(now.getSeconds())}`
  const file = join(directory, `${dbName}-${localDate(now)}-${time}.archive.gz`)
  const unfinished = `${file}.partial`
  // Arguments are visible in the list of processes, so the address goes through a private file.
  const secrets = mkdtempSync(join(tmpdir(), 'porciia-backup-'))
  // The terminal sends an interruption to mongodump as well. This process has to stay and remove the files.
  const wait = () => {}
  process.on('SIGINT', wait).on('SIGTERM', wait)
  try {
    const config = join(secrets, 'mongodump.yaml')
    writeFileSync(config, `uri: ${JSON.stringify(addressWithoutDatabase(uri))}\n`, { mode: 0o600 })
    closeSync(openSync(unfinished, 'wx', 0o600))
    await runMongodump([
      `--config=${config}`,
      `--db=${dbName}`,
      ...PRIVATE_COLLECTIONS.map((name) => `--excludeCollection=${name}`),
      '--gzip',
      `--archive=${unfinished}`,
    ])
    renameSync(unfinished, file)
    return file
  } finally {
    rmSync(secrets, { recursive: true, force: true })
    rmSync(unfinished, { force: true })
    process.off('SIGINT', wait).off('SIGTERM', wait)
  }
}

/** The messages of mongodump can contain the address, so they are not shown. */
function runMongodump(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn('mongodump', args, { stdio: 'ignore' })
    child.on('error', (error: NodeJS.ErrnoException) =>
      reject(
        error.code === 'ENOENT'
          ? new ScriptError('Не знайдено mongodump. Встановіть MongoDB Database Tools: brew install mongodb-database-tools.')
          : error,
      ),
    )
    child.on('close', (code) =>
      code === 0 ? resolve() : reject(new ScriptError('mongodump не зміг створити копію. Перевірте з’єднання з базою.')),
    )
  })
}
