import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

import process from 'node:process'
import { defineConfig, mergeConfig } from 'vite'

import applicationConfig from '../../../vite.config'

// Управляемый REST-источник словаря для ручной приёмки ETag/IndexedDB в Configurator.
// GET  /__vocab-fixture/vocabs/airlines — { items } + ETag; совпавший If-None-Match даёт 304 без тела.
// POST /__vocab-fixture/control       — { items?, revision?, status?, reset? } меняет данные, тег или ответ.
// POST /__vocab-fixture/next          — следующая ревизия с добавленной авиакомпанией.
// GET  /__vocab-fixture/requests      — журнал запросов: If-None-Match и фактический статус.
// GET  /__vocab-fixture/payload/<slug> — те же записи в формате Payload { docs } с limit/page.
// GET  /__vocab-fixture               — текущее состояние fixture.
// GET  /__vocab-fixture/slot/vocabs    — один GET со списками stations и jurisdictionRules и общим ETag
//                                        (приёмка Composition `.cache(...)`); If-None-Match даёт 304.
// POST /__vocab-fixture/slot/next      — следующая ревизия Slot: оба списка и тег меняются.

interface FixtureState {
  revision: number
  items: Array<Record<string, unknown>>
  // Принудительный HTTP-статус (например 401/503) вместо обычного ответа.
  status: number | null
}

const INITIAL_ITEMS = [
  { code: 'SU', name: 'Аэрофлот' },
  { code: 'S7', name: 'S7 Airlines' },
  { code: 'U6', name: 'Уральские авиалинии' },
]
const EXTRA_ITEMS = [
  { code: 'DP', name: 'Победа' },
  { code: 'FV', name: 'Россия' },
  { code: 'UT', name: 'ЮТэйр' },
]

function initialState(): FixtureState {
  return { revision: 1, items: INITIAL_ITEMS.map(item => ({ ...item })), status: null }
}

const SLOT_STATIONS = ['SVO', 'LED', 'KZN', 'AER']
const SLOT_RULES = ['RU-GEN', 'RU-INTL', 'RU-SEC', 'RU-CUS']

// Ревизия r: первые r+1 станций и r правил — изменение fixture меняет оба списка и тег.
function slotBody(revision: number) {
  return {
    stations: SLOT_STATIONS.slice(0, Math.min(SLOT_STATIONS.length, revision + 1)).map(code => ({ code })),
    jurisdictionRules: SLOT_RULES.slice(0, Math.min(SLOT_RULES.length, revision)).map(code => ({ code })),
  }
}

function etag(state: FixtureState): string {
  return `"airlines-r${state.revision}"`
}

function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => {
      body += String(chunk)
    })
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) as Record<string, unknown> : {})
      }
      catch (error) {
        reject(error)
      }
    })
  })
}

function json(res: ServerResponse, status: number, value: unknown, headers: Record<string, string> = {}): void {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  for (const [name, header] of Object.entries(headers)) {
    res.setHeader(name, header)
  }
  res.end(JSON.stringify(value))
}

const vocabFixture: Plugin = {
  name: 'vocab-rest-fixture-api',
  configureServer(server) {
    let state = initialState()
    let slotRevision = 1
    const requests: Array<Record<string, unknown>> = []

    server.middlewares.use('/__vocab-fixture', (req, res, next) => {
      // CORS позволяет использовать fixture и с другого origin: условный заголовок и ETag разрешены явно.
      res.setHeader('Access-Control-Allow-Origin', req.headers.origin ?? '*')
      res.setHeader('Access-Control-Allow-Credentials', 'true')
      res.setHeader('Access-Control-Allow-Headers', 'Accept, Authorization, Content-Type, If-None-Match')
      res.setHeader('Access-Control-Expose-Headers', 'ETag')
      res.setHeader('Vary', 'Origin')
      if (req.method === 'OPTIONS') {
        res.statusCode = 204
        res.end()
        return
      }
      const path = (req.url ?? '/').split('?')[0]

      if (path === '/vocabs/airlines' && req.method === 'GET') {
        const ifNoneMatch = req.headers['if-none-match'] ?? null
        const record = { at: new Date().toISOString(), ifNoneMatch, etag: etag(state), status: 200 }
        requests.push(record)
        res.setHeader('Cache-Control', 'no-cache')
        if (state.status) {
          record.status = state.status
          json(res, state.status, { message: `Fixture status ${state.status}` })
          return
        }
        if (ifNoneMatch === etag(state)) {
          record.status = 304
          res.statusCode = 304
          res.setHeader('ETag', etag(state))
          res.end()
          return
        }
        json(res, 200, { items: state.items, revision: state.revision }, { ETag: etag(state) })
        return
      }

      if (path === '/slot/vocabs' && req.method === 'GET') {
        const ifNoneMatch = req.headers['if-none-match'] ?? null
        const tag = `"slot-vocabs-r${slotRevision}"`
        const record = { at: new Date().toISOString(), route: 'slot', ifNoneMatch, etag: tag, status: 200 }
        requests.push(record)
        res.setHeader('Cache-Control', 'no-cache')
        if (state.status) {
          record.status = state.status
          json(res, state.status, { message: `Fixture status ${state.status}` })
          return
        }
        if (ifNoneMatch === tag) {
          record.status = 304
          res.statusCode = 304
          res.setHeader('ETag', tag)
          res.end()
          return
        }
        json(res, 200, slotBody(slotRevision), { ETag: tag })
        return
      }

      if (path === '/slot/next' && req.method === 'POST') {
        slotRevision += 1
        json(res, 200, { revision: slotRevision, etag: `"slot-vocabs-r${slotRevision}"`, ...slotBody(slotRevision) })
        return
      }

      if (path.startsWith('/payload/') && req.method === 'GET') {
        const query = new URLSearchParams((req.url ?? '').split('?')[1] ?? '')
        const limit = Math.max(1, Number(query.get('limit') ?? 10))
        const page = Math.max(1, Number(query.get('page') ?? 1))
        const totalPages = Math.max(1, Math.ceil(state.items.length / limit))
        json(res, 200, {
          docs: state.items.slice((page - 1) * limit, page * limit),
          page,
          totalPages,
          hasNextPage: page < totalPages,
          nextPage: page < totalPages ? page + 1 : null,
        })
        return
      }

      if (path === '/next' && req.method === 'POST') {
        const extra = EXTRA_ITEMS[(state.revision - 1) % EXTRA_ITEMS.length]!
        state = { ...state, revision: state.revision + 1, items: [...state.items, { ...extra }] }
        json(res, 200, { ...state, etag: etag(state) })
        return
      }

      if (path === '/control' && req.method === 'POST') {
        void readBody(req).then((patch) => {
          if (patch.reset) {
            state = initialState()
            slotRevision = 1
            requests.length = 0
          }
          if (Array.isArray(patch.items)) {
            state = { ...state, items: patch.items as FixtureState['items'], revision: state.revision + 1 }
          }
          if (typeof patch.revision === 'number') {
            state = { ...state, revision: patch.revision }
          }
          if (patch.status === null || typeof patch.status === 'number') {
            state = { ...state, status: patch.status as number | null }
          }
          json(res, 200, { ...state, etag: etag(state) })
        }, (error: unknown) => json(res, 400, { message: String(error) }))
        return
      }

      if (path === '/requests') {
        json(res, 200, requests)
        return
      }

      if (path === '/' || path === '') {
        json(res, 200, { ...state, etag: etag(state) })
        return
      }
      next()
    })
  },
}

export default defineConfig(async (env) => {
  const base = typeof applicationConfig === 'function' ? await applicationConfig(env) : applicationConfig
  // Отдельный cacheDir позволяет второй экземпляр приёмки рядом с уже запущенным.
  const cacheDir = process.env.ENDGE_FIXTURE_CACHE_DIR || 'node_modules/.vite-vocab-rest'
  return mergeConfig(base, { plugins: [vocabFixture], cacheDir })
})
