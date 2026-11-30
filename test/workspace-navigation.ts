import assert from 'node:assert/strict'
import type { WorkspaceSnapshot } from '../src/shared/workspace-inspector'

function workspaceSnapshot(...directories: string[]): WorkspaceSnapshot {
  return {
    roots: directories.map((directory, index) => ({
      id: String(index),
      name: directory,
      directory,
      branch: null,
      isRepo: true,
      unavailable: false,
      partial: false,
      changes: []
    }))
  }
}

async function main(): Promise<void> {
  Object.assign(globalThis, {
    document: { documentElement: { dataset: { platform: 'linux' } } },
    window: { roxy: {} }
  })
  const { resolveWorkspaceFile } = await import('../src/renderer/src/lib/workspace-navigation')
  const snapshot = workspaceSnapshot('/repo/a', '/repo/a/nested', '/repo/b')
  assert.deepEqual(await resolveWorkspaceFile('session', '/repo', 'a/nested/file.ts', snapshot), {
    rootId: '1',
    path: 'file.ts'
  })
  assert.deepEqual(await resolveWorkspaceFile('session', '/repo', '/repo/b/file.ts', snapshot), {
    rootId: '2',
    path: 'file.ts'
  })
  assert.equal(await resolveWorkspaceFile('session', '/repo', 'A/file.ts', snapshot), null)
  assert.equal(await resolveWorkspaceFile('session', '/repo', '../outside', snapshot), null)
  assert.equal(await resolveWorkspaceFile('session', '/repo', '/outside/file.ts', snapshot), null)
  const single = workspaceSnapshot('/resolved/repo')
  assert.deepEqual(await resolveWorkspaceFile('session', '/repo', './src/file.ts', single), {
    rootId: '0',
    path: 'src/file.ts'
  })
  document.documentElement.dataset.platform = 'win32'
  assert.deepEqual(
    await resolveWorkspaceFile(
      'session',
      'C:\\Repo',
      'c:\\repo\\a\\file.ts',
      workspaceSnapshot('C:/Repo/a')
    ),
    { rootId: '0', path: 'file.ts' }
  )
  console.log(
    'WORKSPACE NAVIGATION OK: nested repositories, containment, case sensitivity and Windows paths'
  )
}
void main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
