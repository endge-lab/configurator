import type {
  ComponentSFCAttributeAnalysisOptions,
  ComponentSFCTagAttributeContract,
  ComponentSFCTagAttributeLiteral,
  ModuleTimelinePresetDescriptor,
  RComponentSFC_AST_Attribute,
  RComponentSFC_AST_TemplateNode,
} from '@endge/core'
import type * as Monaco from 'monaco-editor'
import type { ScriptEditorExtension } from '@/features/endge-ide/source-editor/adapters/monaco/script-editor-extension.types'

import {
  Endge,
  parseComponentSFC,
  resolveComponentSFCExpressionCompletions,
  resolveComponentSFCTagAttributeContracts,
  TIMELINE_CHART_EVENT,
  TIMELINE_NATIVE_EVENT_DEFINITIONS,
  validateComponentSFCAttributeValues,
} from '@endge/core'
import ts from 'typescript'
import { createSFCMemberCompletions } from './member-completions'

const SCRIPT_PATTERN = /<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi
const TEMPLATE_OPEN_PATTERN = /<template\b[^>]*>/i
const TEMPLATE_CLOSE_PATTERN = /<\/template\s*>/gi
const DYNAMIC_ATTRIBUTE_PATTERN = /(?:^|\s)(?:if|else-if|for|key|:[\w.-]+|#[\w.-]+|v-bind:[\w.-]+|@[\w.-]+|v-on:[\w.-]+|v-(?:if|else-if|for|show|model|slot|text|html|memo)(?:[:.][\w-]+){0,3})\s*=\s*(["'])([\s\S]*?)\1/gi
const INTERPOLATION_PATTERN = /\{\{([\s\S]*?)\}\}/g

type ExpressionTokenKind = 'comment' | 'identifier' | 'keyword' | 'number' | 'operator' | 'property' | 'string'

interface SourceExpression {
  start: number
  source: string
}

interface Delimiter {
  kind: ts.SyntaxKind
  offset: number
}

interface SFCEditableCompletionSpec {
  label: string
  detail: string
  insertText: string
}

export interface SFCLanguageContributionOptions extends ComponentSFCAttributeAnalysisOptions {
  ownerIdentity?: () => string | undefined
  resolveTimelinePresets?: () => readonly ModuleTimelinePresetDescriptor[]
}

interface SFCAttributeCompletionContext {
  tag: string
  kind: 'name' | 'value'
  attributeName?: string
  dynamic: boolean
  existingAttributes: Set<string>
  replaceStart: number
  replaceEnd: number
}

interface SFCAttributeReference {
  tag: string
  attribute: RComponentSFC_AST_Attribute
}

const TIMELINE_COMPLETIONS: Record<string, SFCEditableCompletionSpec[]> = {
  TimelineChart: [
    { label: ':data', detail: 'Timeline data from an SFC input', insertText: `:data="\${1:props.data}"` },
    { label: ':columns', detail: 'Timeline group columns', insertText: `:columns="\${1:props.columns}"` },
    { label: ':grouping', detail: 'Timeline row tree by parentId or by field / $group expression', insertText: `:grouping="{ mode: 'levels', levels: [{ field: '\${1:terminal}' }] }"` },
    { label: ':options', detail: 'Timeline options', insertText: `:options="\${1:props.options}"` },
    { label: 'preset', detail: 'Timeline preset available in the workspace or runtime scope', insertText: `preset="\${1:name}"` },
    { label: ':settings', detail: 'Timeline preset parameters', insertText: `:settings="\${1:props.settings}"` },
    { label: ':height', detail: 'Timeline height in pixels', insertText: `:height="\${1:320}"` },
    ...[TIMELINE_CHART_EVENT, ...TIMELINE_NATIVE_EVENT_DEFINITIONS].map(event => ({
      label: `@${event.name}`,
      detail: event.payloadType,
      insertText: `@${event.name}="\${1:emit(&apos;${event.name}&apos;, event())}"`,
    })),
  ],
  TimelineTaskRecipe: [
    { label: 'id', detail: 'Recipe ID, unique within its chart', insertText: `id="\${1:task-recipe}"` },
    { label: 'name', detail: 'Name displayed in Timeline settings', insertText: `name="\${1:Task}"` },
    { label: 'target', detail: 'Recipe target: task, summary, or background', insertText: `target="\${1|task,summary,background|}"` },
    { label: 'kind', detail: 'Kind of task to match', insertText: `kind="\${1:work}"` },
    { label: ':when', detail: 'Match condition with $task, $group and props', insertText: `:when="\${1:props.enabled}"` },
    { label: ':recipe', detail: 'JSON layout of the task bar', insertText: `:recipe='{"layout":{"id":"body","type":"rect","fill":"#478acf"}}'` },
  ],
  TimelineGroup: [
    { label: ':label-width', detail: 'Shared group column width in pixels', insertText: `:label-width="\${1:160}"` },
    { label: 'leader', detail: 'Key of the leading TimelineChart', insertText: `leader="\${1:key}"` },
    { label: ':range', detail: 'Shared viewport in milliseconds', insertText: `:range="\${1:props.range}"` },
    { label: '@rangeChanged', detail: 'TimelineRangeChangedEvent', insertText: `@rangeChanged="\${1:emit(&apos;rangeChanged&apos;, event())}"` },
  ],
}
const TIMELINE_TAG_COMPLETIONS: SFCEditableCompletionSpec[] = [
  { label: 'TimelineTaskRecipe', detail: 'Local task recipe inside TimelineChart', insertText: `<TimelineTaskRecipe id="\${1:task-recipe}" name="\${2:Task}" target="\${3|task,summary,background|}" :recipe='{"layout":{"id":"body","type":"rect","fill":"#478acf"}}' />` },
  { label: 'TimelineChart', detail: 'Render a standalone chart', insertText: `<TimelineChart :data="\${1:props.data}" />` },
  { label: 'TimelineGroup', detail: 'Link the time axis of multiple charts', insertText: `<TimelineGroup sync="time" splitter>\n  \${1}\n</TimelineGroup>` },
]

const SFC_EDITABLE_COMPLETIONS: readonly SFCEditableCompletionSpec[] = [
  {
    label: 'Editable',
    detail: 'Display/edit structural variants with semantic edited event',
    insertText: `<Editable :value="\${1:value}" edit-on="\${2:dblclick}" @edited="\${3:emit('edited', event())}">
  <Variant name="default">
    \${4}
  </Variant>
  <Variant name="edit">
    \${5}
  </Variant>
</Editable>`,
  },
  {
    label: 'Variant default/edit',
    detail: 'Explicit default and edit variants',
    insertText: `<Variant name="default">
  \${1}
</Variant>
<Variant name="edit">
  \${2}
</Variant>`,
  },
  { label: 'editable', detail: 'Enable the edit controller', insertText: 'editable' },
  { label: 'edit-on', detail: 'Edit entry trigger; click by default, keyboard combinations via :edit-on', insertText: `edit-on="\${1:dblclick}"` },
  {
    label: 'edit-on shortcut',
    detail: 'Cross-platform keyboard combination for edit entry',
    insertText: `:edit-on="[{
  event: 'keydown',
  code: ['\${1:KeyE}'],
  modifiers: { mod: true, exact: true },
  repeat: false,
  composing: false,
  prevent: true,
  stop: true,
}]"`,
  },
  {
    label: 'edit-on held pointer chord',
    detail: 'Pointer trigger with held ordinary keys and physical modifiers',
    insertText: `:edit-on="[{
  event: 'contextmenu',
  button: 2,
  held: { code: ['\${1:KeyW}'], exact: true },
  modifiers: { shift: true, meta: true, exact: true },
  prevent: true,
  stop: true,
}]"`,
  },
  {
    label: 'cancel-on',
    detail: 'Cancel editing; Escape and focus loss outside Editable by default',
    insertText: `:cancel-on="[
  {
    event: 'keydown',
    key: ['Escape'],
    prevent: true,
    stop: true,
  },
  { event: 'focusout' },
]"`,
  },
  {
    label: 'commit-on',
    detail: 'Commit editing; Enter by default',
    insertText: `:commit-on="{
  event: 'keydown',
  key: ['Enter'],
  prevent: true,
}"`,
  },
  {
    label: ':on interaction',
    detail: 'Conditional interaction with the same trigger grammar as edit-on',
    insertText: `:on="{
  event: '\${1:click}',
  reaction: action({
    identity: '\${2:action.identity}',
    input: { \${3} },
  }),
}"`,
  },
  {
    label: ':on configured TriggerSet',
    detail: 'Effective Configuration triggers with one stable Query reaction',
    insertText: `:on="{
  triggers: \$context.config.\${1:configuration}.\${2:triggers},
  reaction: query({
    identity: '\${3:query.identity}',
    input: {
      value: now(),
      \${4}
    },
  }),
}"`,
  },
  {
    label: ':on sequence',
    detail: 'First-match interaction rules with sequential reactions',
    insertText: `:on.stop.prevent="[{
  event: '\${1:click}',
  held: { code: ['\${2:KeyW}'], exact: true },
  modifiers: { shift: true, exact: true },
  reaction: [
    action({ identity: '\${3:action.first}', input: { \${4} } }),
    emit('\${5:completed}', { \${6} }),
  ],
}]"`,
  },
  ...['stop', 'prevent', 'self', 'once', 'capture', 'passive'].map(modifier => ({
    label: `:on.${modifier}`,
    detail: `Interaction annotation with .${modifier} semantics`,
    insertText: `:on.${modifier}="{ event: '\${1:click}', reaction: action({ identity: '\${2:action.identity}' }) }"`,
  })),
  { label: 'variant', detail: 'Select a component variant explicitly', insertText: `variant="\${1:default}"` },
  { label: '@edited', detail: 'Handle a committed semantic edit', insertText: `@edited="\${1:emit('edited', event())}"` },
  { label: 'emit edited', detail: 'Publish edited from a custom edit variant', insertText: `emit('edited', event('\${1:value}'))` },
]

// Добавляет подсветку выражений SFC и сворачивание с учётом TypeScript в HTML-модель Monaco.
export function createSFCLanguageContribution(
  options: SFCLanguageContributionOptions = {},
): ScriptEditorExtension {
  return {
    id: 'component-sfc:language',
    install({ monaco, editor, model }) {
      const memberCompletions = createSFCMemberCompletions()
      const highlights = editor.createDecorationsCollection()
      let diagnosticsTimer: ReturnType<typeof setTimeout> | null = null
      const refreshHighlights = () => {
        highlights.set(collectExpressionDecorations(monaco, model))
      }
      const refreshDiagnostics = () => {
        const source = model.getValue()
        const parsed = parseComponentSFC(source)
        const diagnostics = [
          ...validateComponentSFCAttributeValues(source, parsed.ast, options),
          ...validateContextConfigurationPaths(source),
        ]
        monaco.editor.setModelMarkers(model, 'endge-sfc-attributes', diagnostics.map((diagnostic) => {
          const start = Math.max(0, diagnostic.start ?? 0)
          const end = Math.max(start + 1, diagnostic.end ?? start + 1)
          const startPosition = model.getPositionAt(start)
          const endPosition = model.getPositionAt(end)
          return {
            severity: monaco.MarkerSeverity.Error,
            message: diagnostic.message,
            code: diagnostic.code,
            startLineNumber: startPosition.lineNumber,
            startColumn: startPosition.column,
            endLineNumber: endPosition.lineNumber,
            endColumn: endPosition.column,
          }
        }))
      }
      const content = model.onDidChangeContent(() => {
        refreshHighlights()
        if (diagnosticsTimer) {
          clearTimeout(diagnosticsTimer)
        }
        diagnosticsTimer = setTimeout(() => {
          diagnosticsTimer = null
          refreshDiagnostics()
        }, 120)
      })
      const folding = monaco.languages.registerFoldingRangeProvider('html', {
        provideFoldingRanges(currentModel) {
          if (currentModel !== model) {
            return null
          }
          return collectScriptFoldingRanges(monaco, model)
        },
      })
      const completions = monaco.languages.registerCompletionItemProvider('html', {
        triggerCharacters: ['<', ' ', ':', '@', '-', '=', '"', '\'', '.', '$'],
        provideCompletionItems(currentModel, position) {
          if (currentModel !== model) {
            return { suggestions: [] }
          }
          const source = model.getValue()
          const template = findTemplateContentRange(source)
          const offset = model.getOffsetAt(position)
          const inTemplate = template && offset >= template.start && offset <= template.end
          if (!inTemplate) {
            const members = memberCompletions.complete(monaco, model, offset, undefined, options.ownerIdentity?.())
            if (members) {
              return members
            }
            return { suggestions: [] }
          }
          const configCompletion = contextConfigurationCompletions(monaco, model, offset)
          if (configCompletion) {
            return configCompletion
          }
          const dataMetaCompletion = dataMetaCompletions(monaco, model, offset)
          if (dataMetaCompletion) {
            return dataMetaCompletion
          }
          const expression = collectTemplateExpressions(source).find(expression =>
            offset >= expression.start && offset <= expression.start + expression.source.length,
          )
          const members = expression && memberCompletions.complete(monaco, model, offset, expression, options.ownerIdentity?.())
          if (members) {
            return members
          }
          const attributeContext = resolveAttributeCompletionContext(model.getValue(), offset)
          if (attributeContext) {
            const contracts = resolveComponentSFCTagAttributeContracts(attributeContext.tag, options)
            const range = monaco.Range.fromPositions(
              model.getPositionAt(attributeContext.replaceStart),
              model.getPositionAt(attributeContext.replaceEnd),
            )
            if (attributeContext.kind === 'value' && attributeContext.attributeName) {
              if (attributeContext.tag === 'TimelineChart' && attributeContext.attributeName === 'preset' && !attributeContext.dynamic) {
                return {
                  suggestions: (options.resolveTimelinePresets?.() ?? []).map(({ name, label }) => ({
                    label: name,
                    detail: label ?? 'TimelineChart preset',
                    insertText: name.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('\'', '&#39;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
                    range,
                    kind: monaco.languages.CompletionItemKind.Value,
                  })),
                }
              }
              const contract = findAttributeContract(contracts, attributeContext.attributeName)
              return {
                suggestions: (contract?.values ?? []).map(value => ({
                  label: String(value),
                  detail: `${attributeContext.tag}.${contract?.name} · ${contract?.description}`,
                  insertText: formatAttributeCompletionValue(value, attributeContext.dynamic),
                  range,
                  kind: monaco.languages.CompletionItemKind.Value,
                })),
              }
            }
            const genericAttributes = SFC_EDITABLE_COMPLETIONS
              .filter(item => [
                'editable',
                'edit-on',
                'edit-on shortcut',
                'edit-on held pointer chord',
                'cancel-on',
                'commit-on',
                ':on interaction',
                ':on configured TriggerSet',
                ':on sequence',
                ':on.stop',
                ':on.prevent',
                ':on.self',
                ':on.once',
                ':on.capture',
                ':on.passive',
                'variant',
                '@edited',
              ].includes(item.label))
              .map(item => ({
                label: item.label,
                detail: item.detail,
                insertText: item.insertText,
                range,
                kind: monaco.languages.CompletionItemKind.Snippet,
                insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
              }))
            return {
              suggestions: [
                ...contracts
                  .filter(contract => ![contract.name, ...(contract.aliases ?? [])]
                    .some(name => attributeContext.existingAttributes.has(name)))
                  .map(contract => ({
                    label: contract.name,
                    detail: `${attributeContext.tag} · ${contract.description}`,
                    insertText: attributeSnippet(contract),
                    range,
                    kind: monaco.languages.CompletionItemKind.Property,
                    insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                  })),
                ...(TIMELINE_COMPLETIONS[attributeContext.tag] ?? [])
                  .filter(item => !attributeContext.existingAttributes.has(item.label.replace(/^[:@]/, '')))
                  .map(item => ({
                    ...item,
                    range,
                    kind: monaco.languages.CompletionItemKind.Snippet,
                    insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                  })),
                ...genericAttributes,
              ],
            }
          }
          const word = model.getWordUntilPosition(position)
          const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn)
          const openingTag = /<[\w-]*$/.exec(model.getValue().slice(template.start, offset))
          const tagRange = openingTag
            ? monaco.Range.fromPositions(model.getPositionAt(offset - openingTag[0].length), position)
            : range
          return {
            suggestions: [...SFC_EDITABLE_COMPLETIONS, ...TIMELINE_TAG_COMPLETIONS].map(item => ({
              label: item.label,
              detail: item.detail,
              insertText: item.insertText,
              range: item.label.startsWith('Timeline') ? tagRange : range,
              kind: monaco.languages.CompletionItemKind.Snippet,
              insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            })),
          }
        },
      })
      const hover = monaco.languages.registerHoverProvider('html', {
        provideHover(currentModel, position) {
          if (currentModel !== model) {
            return null
          }
          const offset = model.getOffsetAt(position)
          const dataMetaRange = findDataMetaReference(model.getValue(), offset)
          if (dataMetaRange) {
            return {
              range: monaco.Range.fromPositions(
                model.getPositionAt(dataMetaRange.start),
                model.getPositionAt(dataMetaRange.end),
              ),
              contents: [
                { value: '**$data.metaOf(reference[, namespace])**' },
                { value: 'Реактивно читает Raph Meta-plane, связанный с входным prop или полем текущей строки. Без namespace возвращает объект всех namespaces.' },
              ],
            }
          }
          const reference = findAttributeReference(model.getValue(), offset)
          if (!reference) {
            return null
          }
          const contract = findAttributeContract(
            resolveComponentSFCTagAttributeContracts(reference.tag, options),
            reference.attribute.name,
          )
          if (!contract) {
            return null
          }
          const values = contract.values.map(formatHoverLiteral).join(' | ')
          const defaultLine = contract.defaultValue == null
            ? []
            : [{ value: `Default: \`${String(contract.defaultValue)}\`` }]
          return {
            range: monaco.Range.fromPositions(
              model.getPositionAt(reference.attribute.range.start),
              model.getPositionAt(reference.attribute.range.end),
            ),
            contents: [
              { value: `**${reference.tag}.${contract.name}**` },
              { value: contract.description },
              { value: `Values: ${values}` },
              ...defaultLine,
            ],
          }
        },
      })

      refreshHighlights()
      refreshDiagnostics()

      return {
        dispose() {
          memberCompletions.dispose()
          if (diagnosticsTimer) {
            clearTimeout(diagnosticsTimer)
          }
          highlights.clear()
          monaco.editor.setModelMarkers(model, 'endge-sfc-attributes', [])
          content.dispose()
          folding.dispose()
          completions.dispose()
          hover.dispose()
        },
      }
    },
  }
}

function dataMetaCompletions(monaco: typeof Monaco, model: Monaco.editor.ITextModel, offset: number) {
  const before = model.getValue().slice(0, offset)
  const match = /\$(?:d|da|dat|data)(?:\.metaOf)?\.?$/.exec(before)
  if (!match) {
    return null
  }
  const start = offset - match[0].length
  return {
    suggestions: [{
      label: '$data.metaOf',
      detail: 'Read-only Raph Meta для входного значения',
      documentation: '$data.metaOf(reference[, namespace])',
      insertText: `$data.metaOf(\${1:row.field}, \${2:'namespace'})`,
      range: monaco.Range.fromPositions(model.getPositionAt(start), model.getPositionAt(offset)),
      kind: monaco.languages.CompletionItemKind.Method,
      insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
    }],
  }
}

function findDataMetaReference(source: string, offset: number): { start: number, end: number } | null {
  for (const match of source.matchAll(/\$data\.metaOf/g)) {
    const start = match.index ?? 0
    const end = start + match[0].length
    if (offset >= start && offset <= end) {
      return { start, end }
    }
  }
  return null
}

function contextConfigurationCompletions(monaco: typeof Monaco, model: Monaco.editor.ITextModel, offset: number) {
  if (Endge.mode === 'debugger') {
    return null
  }
  const before = model.getValue().slice(0, offset)
  const match = /\$context\.config(?:\.[A-Za-z_$][\w$]*)*\.?$/.exec(before)
  if (!match) {
    return null
  }
  const expressionStart = offset - match[0].length
  const completions = resolveComponentSFCExpressionCompletions({
    source: match[0],
    cursor: match[0].length,
    scope: 'table-row-menu',
    context: Endge.context.runtimeSnapshot(),
    configurations: Endge.configurationSchema.list(),
  })
  return {
    suggestions: completions.map(item => ({
      label: item.label,
      insertText: item.insertText,
      detail: item.detail,
      documentation: item.documentation,
      range: monaco.Range.fromPositions(
        model.getPositionAt(expressionStart + item.replace.start),
        model.getPositionAt(expressionStart + item.replace.end),
      ),
      kind: item.kind === 'configuration'
        ? monaco.languages.CompletionItemKind.Module
        : monaco.languages.CompletionItemKind.Property,
    })),
  }
}

function validateContextConfigurationPaths(source: string): Array<{ code: string, message: string, start: number, end: number }> {
  if (Endge.mode === 'debugger') {
    return []
  }
  const categories = new Map(Endge.configurationSchema.list().filter(item => item.document).map(item => [item.identity, item]))
  const publicConfigurationKeys = new Set(
    Object.keys(Endge.context.runtimeSnapshot().config).filter(key => !categories.has(key)),
  )
  const diagnostics: Array<{ code: string, message: string, start: number, end: number }> = []
  for (const match of source.matchAll(/\$context\.config\.([\w$-]+)(?:\.([\w$-]+))?/g)) {
    const identity = match[1]!
    if (publicConfigurationKeys.has(identity)) {
      continue
    }
    const category = categories.get(identity)
    if (!category) {
      diagnostics.push({ code: 'context-config-category-unknown', message: `Configuration "${identity}" не существует.`, start: match.index!, end: match.index! + match[0].length })
      continue
    }
    const field = match[2]
    if (field && !category.document?.values.some(item => item.key === field)) {
      diagnostics.push({ code: 'context-config-field-unknown', message: `Configuration "${identity}" не содержит поле "${field}".`, start: match.index!, end: match.index! + match[0].length })
    }
  }
  return diagnostics
}

function resolveAttributeCompletionContext(
  source: string,
  offset: number,
): SFCAttributeCompletionContext | null {
  const openingStart = source.lastIndexOf('<', offset)
  const previousClose = source.lastIndexOf('>', offset - 1)
  if (openingStart < 0 || openingStart <= previousClose) {
    return null
  }
  const prefix = source.slice(openingStart, offset)
  if (/^<\s*[!/]/.test(prefix)) {
    return null
  }
  const tagMatch = prefix.match(/^<([A-Z][\w.-]*)/i)
  const tag = tagMatch?.[1]
  if (!tag || prefix.length === tagMatch[0].length) {
    return null
  }

  const afterTag = prefix.slice(tagMatch[0].length)
  if (!/^\s/.test(afterTag)) {
    return null
  }
  const existingAttributes = new Set<string>()
  for (const match of afterTag.matchAll(/(?:^|\s)(?::|v-bind:)?([A-Za-z_][\w.-]*)/g)) {
    if (match[1]) {
      existingAttributes.add(match[1])
    }
  }

  const valueMatch = afterTag.match(/(?:^|\s)(:|v-bind:)?([A-Za-z_][\w.-]*)\s*=\s*(["'])([^"']*)$/)
  if (valueMatch?.[2] != null && valueMatch[4] != null) {
    return {
      tag,
      kind: 'value',
      attributeName: valueMatch[2],
      dynamic: Boolean(valueMatch[1]),
      existingAttributes,
      replaceStart: offset - valueMatch[4].length,
      replaceEnd: tag === 'TimelineChart' && valueMatch[2] === 'preset' && !valueMatch[1]
        ? offset + (/^[^"'<>]*/.exec(source.slice(offset))?.[0].length ?? 0)
        : offset,
    }
  }

  const nameMatch = afterTag.match(tag in TIMELINE_COMPLETIONS
    ? /(?:^|\s)([:@]?[A-Z_][\w.-]*|[:@])$/i
    : /(?:^|\s)([A-Z_][\w.-]*)$/i)
  const emptyName = /\s$/.test(afterTag)
  if (!nameMatch && !emptyName) {
    return null
  }
  const partial = nameMatch?.[1] ?? ''
  return {
    tag,
    kind: 'name',
    dynamic: false,
    existingAttributes,
    replaceStart: offset - partial.length,
    replaceEnd: offset,
  }
}

function findAttributeReference(source: string, offset: number): SFCAttributeReference | null {
  const ast = parseComponentSFC(source).ast
  const visit = (node: RComponentSFC_AST_TemplateNode): SFCAttributeReference | null => {
    if (node.kind !== 'element') {
      return null
    }
    const attribute = node.attributes.find(item => offset >= item.range.start && offset <= item.range.end)
    if (attribute) {
      return { tag: node.tag, attribute }
    }
    for (const child of node.children) {
      const reference = visit(child)
      if (reference) {
        return reference
      }
    }
    return null
  }
  for (const root of ast?.template?.roots ?? []) {
    const reference = visit(root)
    if (reference) {
      return reference
    }
  }
  return null
}

function findAttributeContract(
  contracts: readonly ComponentSFCTagAttributeContract[],
  name: string,
): ComponentSFCTagAttributeContract | null {
  return contracts.find(contract => contract.name === name || contract.aliases?.includes(name)) ?? null
}

function attributeSnippet(contract: ComponentSFCTagAttributeContract): string {
  const value = contract.defaultValue ?? contract.values[0] ?? ''
  if (typeof value === 'string') {
    return `${contract.name}="\${1:${value}}"`
  }
  return `:${contract.name}="\${1:${String(value)}}"`
}

function formatAttributeCompletionValue(
  value: ComponentSFCTagAttributeLiteral,
  dynamic: boolean,
): string {
  if (!dynamic) {
    return String(value)
  }
  return typeof value === 'string'
    ? JSON.stringify(value)
    : String(value)
}

function formatHoverLiteral(value: ComponentSFCTagAttributeLiteral): string {
  return `\`${typeof value === 'string' ? value : String(value)}\``
}

function collectExpressionDecorations(
  monaco: typeof Monaco,
  model: Monaco.editor.ITextModel,
): Monaco.editor.IModelDeltaDecoration[] {
  const decorations: Monaco.editor.IModelDeltaDecoration[] = []

  for (const expression of collectTemplateExpressions(model.getValue())) {
    const scanner = ts.createScanner(
      ts.ScriptTarget.Latest,
      false,
      ts.LanguageVariant.Standard,
      expression.source,
    )
    let previousToken: ts.SyntaxKind | null = null

    for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
      if (isTrivia(token)) {
        continue
      }

      const start = expression.start + scanner.getTokenPos()
      const end = expression.start + scanner.getTextPos()
      if (end <= start) {
        continue
      }

      const tokenKind = classifyExpressionToken(token, previousToken, scanner.getTokenText())
      decorations.push({
        range: monaco.Range.fromPositions(
          model.getPositionAt(start),
          model.getPositionAt(end),
        ),
        options: {
          inlineClassName: `endge-sfc-expression-${tokenKind}`,
          inlineClassNameAffectsLetterSpacing: false,
        },
      })
      previousToken = token
    }
  }

  return decorations
}

function collectTemplateExpressions(source: string): SourceExpression[] {
  const expressions: SourceExpression[] = []
  const templateRange = findTemplateContentRange(source)
  if (!templateRange) {
    return expressions
  }
  const templateSource = source.slice(templateRange.start, templateRange.end)

  for (const match of templateSource.matchAll(DYNAMIC_ATTRIBUTE_PATTERN)) {
    const value = match[2] ?? ''
    const quote = match[1] ?? ''
    const matchStart = templateRange.start + (match.index ?? 0)
    const quoteOffset = match[0].indexOf(quote)
    if (!quote || quoteOffset < 0) {
      continue
    }

    expressions.push({
      start: matchStart + quoteOffset + quote.length,
      source: value,
    })
  }

  for (const match of templateSource.matchAll(INTERPOLATION_PATTERN)) {
    expressions.push({
      start: templateRange.start + (match.index ?? 0) + 2,
      source: match[1] ?? '',
    })
  }

  return expressions
}

function findTemplateContentRange(source: string): { start: number, end: number } | null {
  const opening = TEMPLATE_OPEN_PATTERN.exec(source)
  if (!opening) {
    return null
  }

  const start = (opening.index ?? 0) + opening[0].length
  let end = -1
  for (const closing of source.matchAll(TEMPLATE_CLOSE_PATTERN)) {
    end = closing.index ?? end
  }
  if (end < start) {
    return null
  }

  return { start, end }
}

function classifyExpressionToken(
  token: ts.SyntaxKind,
  previousToken: ts.SyntaxKind | null,
  text: string,
): ExpressionTokenKind {
  if (token === ts.SyntaxKind.Identifier || token === ts.SyntaxKind.PrivateIdentifier) {
    if (text === '$data') {
      return 'keyword'
    }
    return previousToken === ts.SyntaxKind.DotToken || previousToken === ts.SyntaxKind.QuestionDotToken
      ? 'property'
      : 'identifier'
  }
  if (token >= ts.SyntaxKind.FirstKeyword && token <= ts.SyntaxKind.LastKeyword) {
    return 'keyword'
  }
  if (token === ts.SyntaxKind.NumericLiteral || token === ts.SyntaxKind.BigIntLiteral) {
    return 'number'
  }
  if (
    token === ts.SyntaxKind.StringLiteral
    || token === ts.SyntaxKind.RegularExpressionLiteral
    || token === ts.SyntaxKind.NoSubstitutionTemplateLiteral
    || token === ts.SyntaxKind.TemplateHead
    || token === ts.SyntaxKind.TemplateMiddle
    || token === ts.SyntaxKind.TemplateTail
  ) {
    return 'string'
  }
  if (token === ts.SyntaxKind.SingleLineCommentTrivia || token === ts.SyntaxKind.MultiLineCommentTrivia) {
    return 'comment'
  }
  return 'operator'
}

function isTrivia(token: ts.SyntaxKind): boolean {
  return token === ts.SyntaxKind.WhitespaceTrivia
    || token === ts.SyntaxKind.NewLineTrivia
    || token === ts.SyntaxKind.ShebangTrivia
    || token === ts.SyntaxKind.ConflictMarkerTrivia
}

function collectScriptFoldingRanges(
  monaco: typeof Monaco,
  model: Monaco.editor.ITextModel,
): Monaco.languages.FoldingRange[] {
  const ranges: Monaco.languages.FoldingRange[] = []

  for (const match of model.getValue().matchAll(SCRIPT_PATTERN)) {
    const script = match[1] ?? ''
    const scriptStart = (match.index ?? 0) + match[0].indexOf('>') + 1
    ranges.push(...scanScriptFoldingRanges(monaco, model, script, scriptStart))
  }

  return deduplicateFoldingRanges(ranges)
}

function scanScriptFoldingRanges(
  monaco: typeof Monaco,
  model: Monaco.editor.ITextModel,
  script: string,
  scriptStart: number,
): Monaco.languages.FoldingRange[] {
  const ranges: Monaco.languages.FoldingRange[] = []
  const delimiters: Delimiter[] = []
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, script)

  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
    const tokenStart = scriptStart + scanner.getTokenPos()

    if (token === ts.SyntaxKind.MultiLineCommentTrivia) {
      const tokenEnd = scriptStart + scanner.getTextPos()
      const startLine = model.getPositionAt(tokenStart).lineNumber
      const endLine = model.getPositionAt(tokenEnd).lineNumber
      if (endLine > startLine) {
        ranges.push({ start: startLine, end: endLine, kind: monaco.languages.FoldingRangeKind.Comment })
      }
      continue
    }

    if (isOpeningDelimiter(token)) {
      delimiters.push({ kind: token, offset: tokenStart })
      continue
    }
    if (!isClosingDelimiter(token)) {
      continue
    }

    const openingKind = openingDelimiterFor(token)
    const openingIndex = findLastDelimiterIndex(delimiters, openingKind)
    if (openingIndex < 0) {
      continue
    }

    const [opening] = delimiters.splice(openingIndex, 1)
    if (!opening) {
      continue
    }

    const startLine = model.getPositionAt(opening.offset).lineNumber
    const closingLine = model.getPositionAt(tokenStart).lineNumber
    const endLine = closingLine - 1
    if (endLine > startLine) {
      ranges.push({ start: startLine, end: endLine })
    }
  }

  return ranges
}

function isOpeningDelimiter(token: ts.SyntaxKind): boolean {
  return token === ts.SyntaxKind.OpenBraceToken || token === ts.SyntaxKind.OpenBracketToken
}

function isClosingDelimiter(token: ts.SyntaxKind): boolean {
  return token === ts.SyntaxKind.CloseBraceToken || token === ts.SyntaxKind.CloseBracketToken
}

function openingDelimiterFor(token: ts.SyntaxKind): ts.SyntaxKind {
  return token === ts.SyntaxKind.CloseBracketToken
    ? ts.SyntaxKind.OpenBracketToken
    : ts.SyntaxKind.OpenBraceToken
}

function findLastDelimiterIndex(delimiters: Delimiter[], kind: ts.SyntaxKind): number {
  for (let index = delimiters.length - 1; index >= 0; index -= 1) {
    if (delimiters[index]?.kind === kind) {
      return index
    }
  }
  return -1
}

function deduplicateFoldingRanges(ranges: Monaco.languages.FoldingRange[]): Monaco.languages.FoldingRange[] {
  const unique = new Map<string, Monaco.languages.FoldingRange>()
  for (const range of ranges) {
    unique.set(`${range.start}:${range.end}:${range.kind?.value ?? ''}`, range)
  }
  return Array.from(unique.values()).sort((left, right) => left.start - right.start || right.end - left.end)
}
