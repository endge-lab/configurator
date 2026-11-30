import type { ResourceUsageRequest, ResourceUsageResponse, UsageDocument, UsageSource } from './resource-usage.types'

import { ResourceUsageAnalysis } from './resource-usage-analysis'
import { usageDocumentKey } from './resource-usage.types'

const analysis = new ResourceUsageAnalysis()
const sources = new Map<string, UsageSource>()
let currentId = 0
let pending: {
  id: number
  finish: (response: Extract<ResourceUsageRequest, { kind: 'sources' }>) => void
  cancel: () => void
} | undefined

function send(message: ResourceUsageResponse): void {
  globalThis.postMessage(message)
}

globalThis.onmessage = (event: MessageEvent<ResourceUsageRequest>) => {
  const message = event.data
  if (message.kind === 'sources') {
    if (pending?.id === message.id) {
      pending.finish(message)
    }
    return
  }
  currentId = message.id
  pending?.cancel()
  pending = undefined
  if (message.kind === 'analyze') {
    void run(message)
  }
}

async function run({ id, input }: Extract<ResourceUsageRequest, { kind: 'analyze' }>): Promise<void> {
  let lastYield = performance.now()
  const assertCurrent = () => {
    if (id !== currentId) {
      throw new DOMException('Obsolete analysis', 'AbortError')
    }
  }
  function checkpoint(): Promise<void> | undefined {
    assertCurrent()
    if (performance.now() - lastYield < 10) {
      return
    }
    return new Promise<void>(resolve => setTimeout(resolve, 0)).then(() => {
      lastYield = performance.now()
      assertCurrent()
    })
  }
  async function read(documents: UsageDocument[]): Promise<Map<string, UsageSource>> {
    const loaded = new Map<string, UsageSource>()
    for (let start = 0; start < documents.length; start += 16) {
      assertCurrent()
      const batch = documents.slice(start, start + 16)
      const reply = await new Promise<Extract<ResourceUsageRequest, { kind: 'sources' }>>((resolve, reject) => {
        pending = {
          id,
          finish: resolve,
          cancel: () => reject(new DOMException('Obsolete analysis', 'AbortError')),
        }
        send({ kind: 'read', id, documents: batch })
      })
      assertCurrent()
      pending = undefined
      for (const source of reply.sources) {
        sources.set(usageDocumentKey(source), source)
      }
      for (const document of reply.omitted) {
        sources.delete(usageDocumentKey(document))
      }
      for (const document of batch) {
        const key = usageDocumentKey(document)
        const source = sources.get(key)
        if (source) {
          loaded.set(key, source)
        }
      }
    }
    return loaded
  }

  try {
    const result = await analysis.run(input, read, checkpoint)
    assertCurrent()
    send({ kind: 'result', id, result })
  }
  catch {
    if (id === currentId) {
      send({ kind: 'error', id })
    }
  }
}
