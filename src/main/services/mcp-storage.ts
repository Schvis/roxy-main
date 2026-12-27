import { app, safeStorage } from 'electron'
import { createHash } from 'node:crypto'
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { configureMcpStorage } from './mcp-oauth'

export function initMcpStorage(): void {
  const file = (id: string) =>
    join(app.getPath('userData'), `mcp-${createHash('sha256').update(id).digest('hex')}.oauth`)
  const available = () =>
    safeStorage.isEncryptionAvailable() &&
    (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text')
  configureMcpStorage({
    read(id) {
      try {
        if (!available()) return
        const plain = safeStorage.decryptString(readFileSync(file(id)))
        JSON.parse(plain)
        return plain
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT')
          console.warn('Could not restore MCP login')
        return
      }
    },
    write(id, value) {
      const target = file(id)
      try {
        if (!available()) return
        writeFileSync(target + '.tmp', safeStorage.encryptString(value), { mode: 0o600 })
        renameSync(target + '.tmp', target)
      } catch {
        console.warn('Could not persist MCP login')
      }
    },
    remove(id) {
      rmSync(file(id), { force: true })
    }
  })
}
