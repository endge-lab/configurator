import { parse } from '@babel/parser'

// Редактируем только литералы request. Остальной source и комментарии остаются на месте.
export function readRequestSettings(source: string) {
  try {
    const ast = parse(source, { tokens: true })
    const statement = ast.program.body[0]
    if (statement?.type !== 'ExpressionStatement' || statement.expression.type !== 'CallExpression'
      || statement.expression.callee.type !== 'Identifier' || statement.expression.callee.name !== 'defineQuery') {
      return null
    }
    const query = statement.expression.arguments[0]
    if (query?.type !== 'ObjectExpression') {
      return null
    }
    const entry = query.properties.find(item => item.type === 'ObjectProperty'
      && item.key.type === 'Identifier' && item.key.name === 'request')
    if (entry?.type !== 'ObjectProperty' || entry.value.type !== 'ObjectExpression') {
      return null
    }
    const request = entry.value
    const fields = new Map<string, { start: number, end: number, valueStart: number }>()
    for (const prop of request.properties) {
      if (prop.type !== 'ObjectProperty' || prop.computed || prop.shorthand
        || (prop.key.type !== 'Identifier' && prop.key.type !== 'StringLiteral')) {
        return null
      }
      const key = prop.key.type === 'Identifier' ? prop.key.name : prop.key.value
      if (fields.has(key) || (key === 'formUrlencoded' && prop.value.type !== 'BooleanLiteral')) {
        return null
      }
      fields.set(key, { start: prop.start!, end: prop.end!, valueStart: prop.value.start! })
    }

    return (key: 'bodyType' | 'acceptStatuses', literal: string | null): string => {
      const current = fields.get(key)
      const legacy = key === 'bodyType' ? fields.get('formUrlencoded') : undefined
      if (legacy && literal) {
        return `${source.slice(0, legacy.start) + key}: ${literal}${source.slice(legacy.end)}`
      }
      if (!current) {
        const pos = request.start! + 1
        const indent = source.slice(0, request.start!).split('\n').at(-1)?.match(/^\s*/)?.[0] ?? ''
        return literal ? `${source.slice(0, pos)}\n${indent}  ${key}: ${literal},${source.slice(pos)}` : source
      }
      if (literal) {
        return source.slice(0, current.valueStart) + literal + source.slice(current.end)
      }
      const comma = ast.tokens?.find(token => token.start >= current.end && token.end < request.end!
        && source.slice(token.start, token.end) === ',')
      const next = request.properties.find(item => item.start! >= current.end)
      const tail = comma && (!next || comma.start < next.start!)
        ? source.slice(current.end, comma.start) + source.slice(comma.end)
        : source.slice(current.end)
      return source.slice(0, current.start) + tail
    }
  }
  catch {
    return null
  }
}
