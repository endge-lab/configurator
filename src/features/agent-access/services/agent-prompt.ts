import type { AgentAccessScope } from '@/features/agent-access/domain/types/agent-access.type'

/**
 * Данные для промпта агента. Шаблон намеренно на русском: это инструкция,
 * которую пользователь передаёт агенту, а не текст интерфейса Configurator.
 */
export interface AgentPromptInput {
  // Адрес backend текущего подключения Configurator вместе с префиксом пути.
  backendURL: string
  workspaceIdentity: string
  workspaceDisplayName?: string
  allWorkspaces?: boolean
  manageWorkspaces?: boolean
  tokenName: string
  // Полный токен для копирования или замаскированный для предпросмотра.
  token: string
  scope: AgentAccessScope
  commit: boolean
  delete: boolean
  expiresAt: string
  // Адрес документации Endge (`VITE_DOCUMENTATION_URL`); отсутствует, если не задан.
  documentationURL?: string
}

// Разделы llms документации в порядке чтения.
export const AGENT_DOCUMENTATION_PATHS = [
  { path: '/llms-agent.txt', label: 'Ядро для агента: правила, ошибки, авторинг Source и все HTTP-операции' },
  { path: '/llms.txt', label: 'Оглавление: части API (llms-full/api/<группа>.txt), Source по типам (llms-full/reference/<тип>.txt) и страницы' },
  { path: '/agents/scenarios.md', label: 'Сквозные сценарии с запросами и ответами' },
  { path: '/agents/errors.md', label: 'Коды ошибок: смысл и что делать' },
] as const

/**
 * Собирает ссылки на разделы llms относительно корня документации.
 */
export function agentDocumentationLinks(documentationURL: string | undefined): string[] {
  const base = documentationURL?.trim().replace(/\/+$/, '')
  if (!base) {
    return []
  }
  return AGENT_DOCUMENTATION_PATHS.map(entry => `${base}${entry.path}`)
}

/**
 * Собирает промпт агента: подключение, права, документацию и правила работы.
 */
export function buildAgentPrompt(input: AgentPromptInput): string {
  const backendURL = input.backendURL.trim().replace(/\/+$/, '')
  const apiURL = `${backendURL}/api/v1`
  const workspace = input.workspaceDisplayName && input.workspaceDisplayName !== input.workspaceIdentity
    ? `${input.workspaceIdentity} (${input.workspaceDisplayName})`
    : input.workspaceIdentity
  const links = agentDocumentationLinks(input.documentationURL)
  const canWrite = input.scope === 'write'

  const lines: string[] = [
    `Ты работаешь с Endge от имени пользователя через MCP или HTTP API backend. Токен «${input.tokenName}».`,
    '',
    '## Подключение',
    `- Backend: ${backendURL}`,
    `- API: ${apiURL}`,
    `- MCP (Streamable HTTP): ${backendURL}/mcp`,
    input.allWorkspaces
      ? '- Workspace: все пространства, доступные владельцу. Получи их через `endge_list_workspaces` и явно передавай identity в параметре `workspace` MCP или в заголовке `X-Endge-Workspace` HTTP API.'
      : `- Workspace: ${workspace}. Передавай его в HTTP-запросах заголовком \`X-Endge-Workspace: ${input.workspaceIdentity}\`. В MCP можно опустить параметр \`workspace\`.`,
    `- Токен: ${input.token}`,
    '  Передавай его заголовком `Authorization: Bearer <токен>`. Не записывай токен в файлы репозитория, логи, коммиты и ответы.',
    `- Права: ${describeRights(input)}.`,
    `- Срок действия: до ${formatExpiry(input.expiresAt)}. После истечения (401 \`access_token_expired\`) попроси у пользователя новый токен.`,
    '',
    '## Документация',
  ]

  if (links.length) {
    lines.push('Прочитай перед работой, начиная с первой ссылки:')
    AGENT_DOCUMENTATION_PATHS.forEach((entry, index) => {
      lines.push(`- ${entry.label}: ${links[index]}`)
    })
  }
  else {
    lines.push(
      '- Адрес документации Endge в этом Configurator не настроен. Попроси у пользователя ссылку на документацию',
      '  (сначала файл `llms-agent.txt`, затем `llms.txt` с оглавлением частей).',
      `- Описание API: ${backendURL}/swagger/openapi3.yaml (доступно, если backend запущен не в production).`,
    )
  }

  lines.push(
    '',
    '## Правила',
    `1. Документы читай через \`GET ${apiURL}/<коллекция>/<identity>\` (например, \`${apiURL}/queries/<identity>\`), номер ревизии бери из поля \`revision\` или заголовка \`ETag\`.`,
  )
  if (input.allWorkspaces) {
    lines.push(
      'Для общих модулей проверь `moduleAccess` в `endge_status` и список инструментов MCP. У Platform Admin токен на все workspace действует и на общие модули Backend. Флаг manageWorkspaces для этого не нужен.',
      'До работы с модулем прочитай `agents/modules.md`. Проверь `endge_module_usage`, затем запрашивай `endge_get_module_state`, если инструмент доступен. Для самого модуля workspace не указывай.',
    )
    if (canWrite) {
      lines.push('Изменения общих модулей сразу видны подписчикам. Используй `endge_update_module_document` с текущей revision. Загрузку кода, перенос, удаление, коммит и откат выполняй только по явной просьбе пользователя и в пределах прав токена.')
    }
  }
  if (input.manageWorkspaces) {
    lines.push(
      'Для управления рабочими пространствами используй инструменты MCP. Редактируй и архивируй workspace с текущей revision из `endge_list_workspaces`, восстанавливай с revision из `endge_list_workspace_archive`. Для создания нужна роль Platform Admin владельца, для остальных изменений — роль Admin соответствующего workspace.',
      'Архивируй workspace только по просьбе пользователя.',
    )
  }
  if (canWrite) {
    lines.push(
      '2. Изменяй документ только через `PATCH` с заголовком `If-Match: "<revision>"` прочитанной ревизии.',
      '3. При ответе `409` перечитай документ, заново примени свои правки к актуальной версии и повтори запрос. Не перезаписывай чужие изменения вслепую.',
      `4. Не создавай коммиты и релизы${input.commit ? '' : ' (токен этого и не разрешает)'} и не удаляй документы${input.delete ? '' : ' (токен этого и не разрешает)'} без явной просьбы пользователя.`,
      '5. Ответы `401`/`403` с кодом `access_token_*` не обходи: сообщи пользователю код и что ты пытался сделать.',
      '6. Backend не проверяет Source. После изменений перечисли изменённые документы и попроси пользователя открыть их в Configurator, чтобы проверить Source и диагностику.',
    )
  }
  else {
    lines.push(
      '2. Токен даёт только чтение: не пытайся изменять, коммитить или удалять документы. Предлагай изменения текстом, пользователь внесёт их сам.',
      '3. Ответы `401`/`403` с кодом `access_token_*` не обходи: сообщи пользователю код и что ты пытался сделать.',
    )
  }

  return `${lines.join('\n')}\n`
}

function describeRights(input: AgentPromptInput): string {
  if (input.scope === 'read') {
    return 'только чтение'
  }
  const commit = input.commit ? 'разрешены' : 'запрещены'
  const remove = input.delete ? 'разрешено' : 'запрещено'
  const management = input.manageWorkspaces ? '; управление workspace через MCP в пределах текущей роли владельца' : ''
  return `чтение и запись (не выше Editor); коммиты и релизы ${commit}; удаление документов ${remove}${management}`
}

function formatExpiry(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }
  return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}
