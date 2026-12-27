import { parentPort, Worker } from 'node:worker_threads'
import { computeFileDiagnostics } from './file-diagnostics'

if (parentPort) {
  parentPort.on('message', (args: Parameters<typeof computeFileDiagnostics>) => {
    try {
      parentPort!.postMessage({ diagnostics: computeFileDiagnostics(...args) })
    } catch (error) {
      parentPort!.postMessage({ error: error instanceof Error ? error.message : String(error) })
    }
  })
}

// electron-vite replaces `?nodeWorker` imports with its own Worker factory at
// build time. This default keeps the module resolvable for plain bundlers
// (smoke tests) and the dev server, where the real factory is unused.
export default function createDiagnosticsWorker(): Worker {
  return new Worker(new URL('./file-diagnostics-worker.ts', import.meta.url).href)
}
