import type { RComponentSFC_AST_ElementNode, RComponentSFC_AST_TemplateNode } from '@endge/core'
import type { UsageLocation, UsageSource } from './resource-usage.types'

import { parseExpression } from '@babel/parser'
import { parseComponentSFC } from '@endge/core'

interface SyntaxNode {
  type: string
  start?: number | null
  end?: number | null
  name?: string
  value?: string
  computed?: boolean
  callee?: SyntaxNode
  arguments?: SyntaxNode[]
  object?: SyntaxNode
  property?: SyntaxNode
  properties?: SyntaxNode[]
  key?: SyntaxNode
  left?: SyntaxNode
  right?: SyntaxNode
  operator?: string
  expression?: SyntaxNode
  expressions?: SyntaxNode[]
  quasis?: { value: { cooked?: string | null } }[]
}

export interface TranslationCall {
  location: Omit<UsageLocation, 'symbol'>
  key?: string
  prop?: string
}

export interface ComponentSyntax {
  roots: RComponentSFC_AST_TemplateNode[]
  children: ComponentChild[]
  style: { content: string, offset: number } | null
  calls: TranslationCall[]
  locator: ReturnType<typeof sourceLocator>
  shift: number
}

export interface ComponentChild {
  tag: string
  identity?: string
  offset: number
  props: Map<string, string>
}

export function staticAttribute(value: string | null, dynamic: boolean): string | undefined {
  if (!dynamic) {
    return value ?? ''
  }
  return staticText(value ? parseStaticExpression(value) : null)
}

export function sourceLocator(document: UsageSource) {
  const { source, type, identity, revision } = document
  let starts: number[] | undefined
  return (offset: number, tag?: string): Omit<UsageLocation, 'symbol'> => {
    starts ??= [0, ...Array.from(source.matchAll(/\r\n|\r|\n/g), match => match.index + match[0].length)]
    let low = 0
    let high = starts.length
    while (low + 1 < high) {
      const middle = (low + high) >>> 1
      if (starts[middle]! > offset) {
        high = middle
      }
      else {
        low = middle
      }
    }
    const start = starts[low]!
    const previewStart = Math.max(start, offset - 54)
    const previewEnd = Math.min(starts[low + 1] ?? source.length, Math.max(previewStart + 125, offset + 24))
    const excerpt = source.slice(previewStart, previewEnd).trim()
    const prefix = tag && !excerpt.startsWith(`<${tag}`) ? `<${tag} …> ` : ''
    return {
      document: { type, identity },
      revision,
      offset,
      line: low + 1,
      column: offset - start + 1,
      preview: `${prefix}${previewStart > start ? '…' : ''}${excerpt}${previewEnd < (starts[low + 1] ?? source.length) ? '…' : ''}`,
    }
  }
}

function isSyntaxNode(value: unknown): value is SyntaxNode {
  return !!value && typeof value === 'object' && typeof (value as SyntaxNode).type === 'string'
}

function visitSyntax(root: unknown, visit: (node: SyntaxNode) => void): void {
  if (!isSyntaxNode(root)) {
    return
  }
  visit(root)
  for (const value of Object.values(root)) {
    if (Array.isArray(value)) {
      for (const child of value) {
        visitSyntax(child, visit)
      }
    }
    else if (isSyntaxNode(value)) {
      visitSyntax(value, visit)
    }
  }
}

function staticText(node?: SyntaxNode | null): string | undefined {
  if (node?.type === 'StringLiteral') {
    return node.value
  }
  if (node?.type === 'TSAsExpression' || node?.type === 'TSSatisfiesExpression' || node?.type === 'TSNonNullExpression') {
    return staticText(node.expression)
  }
  if (node?.type === 'BinaryExpression' && node.operator === '+') {
    const left = staticText(node.left)
    const right = staticText(node.right)
    return left !== undefined && right !== undefined ? left + right : undefined
  }
  if (node?.type === 'TemplateLiteral' && !node.expressions?.length) {
    return node.quasis?.[0]?.value.cooked ?? undefined
  }
}

export function authoringTranslationCalls(ast: unknown, document: UsageSource): TranslationCall[] {
  const definition = document.type === 'composition' ? 'defineComposition' : 'defineFilter'
  let body: SyntaxNode | undefined
  visitSyntax(ast, (node) => {
    if (!body && node.type === 'CallExpression' && node.callee?.name === definition) {
      body = node.arguments?.[0]
    }
  })
  return translationCalls(body, sourceLocator(document))
}

export function translationCalls(
  ast: unknown,
  locate: ReturnType<typeof sourceLocator>,
  tag?: string,
  offset = 0,
): TranslationCall[] {
  const calls: TranslationCall[] = []
  visitSyntax(ast, (node) => {
    if (node.type !== 'CallExpression' || node.callee?.type !== 'Identifier'
      || node.callee.name !== 't' || node.start == null) {
      return
    }
    const argument = node.arguments?.[0]
    const key = staticText(argument)
    if (key !== undefined) {
      calls.push({ location: locate(node.start + offset, tag), key })
    }
    else if (argument?.type === 'MemberExpression' && argument.object?.type === 'Identifier'
      && argument.object.name === 'props') {
      const prop = argument.computed
        ? argument.property?.type === 'StringLiteral' && argument.property.value
        : argument.property?.type === 'Identifier' && argument.property.name
      if (prop) {
        calls.push({ location: locate(node.start + offset, tag), prop })
      }
    }
  })
  return calls
}

export function parseStaticExpression(expression: string): SyntaxNode | null {
  try {
    return parseExpression(expression, { plugins: ['typescript'] }) as SyntaxNode
  }
  catch {
    return null
  }
}

export function componentSyntax(document: UsageSource, forTranslations: boolean): ComponentSyntax | null {
  const { source } = document
  const parsed = parseComponentSFC(source)
  const ast = parsed.ast
  if (!ast) {
    return null
  }
  const roots = ast.template?.roots ?? []
  const firstElement = roots.find((root): root is RComponentSFC_AST_ElementNode => root.kind === 'element')
  let shift = 0
  if (firstElement && !source.startsWith(`<${firstElement.tag}`, firstElement.range.start)) {
    // The SFC parser also accepts legacy documents wrapped in an outer template.
    const content = parsed.sourceParts.template.content
    const actualStart = content ? source.indexOf(content) : -1
    if (actualStart < 0 || !ast.template) {
      return null
    }
    shift = actualStart - ast.template.range.start
  }
  const locator = sourceLocator(document)
  const calls: TranslationCall[] = []
  const children: ComponentChild[] = []
  visit(roots)
  return {
    roots,
    children,
    style: ast.style && { content: ast.style.content, offset: ast.style.range.start + shift },
    calls,
    locator,
    shift,
  }

  function expression(raw: string, range: { start: number, end: number }, tag?: string): void {
    // Use the original slice to preserve offsets even when the template has HTML entities.
    const start = range.start + shift
    const fragment = source.slice(start, range.end + shift)
    const relative = fragment.indexOf(raw, fragment.startsWith('{{') ? 2 : fragment.indexOf('=') + 1)
    if (relative >= 0) {
      calls.push(...translationCalls(parseStaticExpression(raw), locator, tag, start + relative))
      return
    }
    // Encoded quotes can prevent a direct substring match. Map decoded characters back to Source.
    const entity = /&(?:quot|apos|lt|gt|amp|#39);/g
    const valueStart = fragment.startsWith('{{') ? 2 : fragment.indexOf('=') + 1
    const segment = fragment.slice(valueStart)
    const replacements: Record<string, string> = { '&quot;': '"', '&apos;': '\'', '&lt;': '<', '&gt;': '>', '&amp;': '&', '&#39;': '\'' }
    const positions: number[] = []
    let decoded = ''
    let position = 0
    for (const match of segment.matchAll(entity)) {
      while (position < match.index) {
        positions.push(position)
        decoded += segment[position++]
      }
      positions.push(position)
      decoded += replacements[match[0]]
      position += match[0].length
    }
    while (position < segment.length) {
      positions.push(position)
      decoded += segment[position++]
    }
    const decodedStart = decoded.indexOf(raw)
    if (decodedStart >= 0) {
      const locate: typeof locator = (offset, name) => locator(start + valueStart + positions[decodedStart + offset]!, name)
      calls.push(...translationCalls(parseStaticExpression(raw), locate, tag))
    }
  }

  function visit(nodes: RComponentSFC_AST_TemplateNode[], parent?: string): void {
    for (const node of nodes) {
      if (node.kind === 'interpolation' && forTranslations) {
        expression(node.expression, node.range, parent)
      }
      else if (node.kind === 'element') {
        if (node.tag === 'Component' || /^[A-Z]/.test(node.tag) || node.tag.includes('-')) {
          const props = new Map<string, string>()
          for (const attribute of node.attributes) {
            const value = staticAttribute(attribute.value, attribute.dynamic)
            if (value !== undefined) {
              props.set(attribute.name, value)
            }
          }
          children.push({
            tag: node.tag,
            identity: node.tag === 'Component' ? props.get('is') || props.get('identity') : undefined,
            offset: node.range.start + shift,
            props,
          })
        }
        if (forTranslations) {
          for (const attribute of node.attributes) {
            if (attribute.dynamic && attribute.value?.includes('t')) {
              expression(attribute.value, attribute.range, node.tag)
            }
          }
          for (const directive of node.directives) {
            if (directive.expression?.includes('t')) {
              expression(directive.expression, directive.range, node.tag)
            }
          }
        }
        visit(node.children, node.tag)
      }
    }
  }
}

export function literalPropOffset(document: UsageSource, range: { start: number, end: number }, name: string): number | undefined {
  const object = parseStaticExpression(document.source.slice(range.start, range.end))
  const property = object?.properties?.find(property => property.type === 'ObjectProperty'
    && !property.computed
    && (property.key?.name ?? property.key?.value) === name)
  return property?.start != null ? range.start + property.start : undefined
}
