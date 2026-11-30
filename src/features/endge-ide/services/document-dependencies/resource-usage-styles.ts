import type { EndgeStyleDeclaration, EndgeStyleMatchNode, EndgeStyleRule, EndgeStyleSelector, RComponentSFC_AST_TemplateNode } from '@endge/core'
import type { SFCTablePublicPart } from '@endge/ui-vue'
import type { ComponentSyntax } from './resource-usage-syntax'
import type { UsageLocation, UsageSource } from './resource-usage.types'

import { compileEndgeCSS, matchEndgeStyleRule } from '@endge/core'

import { staticAttribute } from './resource-usage-syntax'

// Table exposes these renderer surfaces without authored part attributes.
const tableParts: Record<SFCTablePublicPart, true> = {
  'grid': true,
  'header': true,
  'header-cell': true,
  'header-content': true,
  'body': true,
  'row': true,
  'cell': true,
  'cell-content': true,
  'group-row': true,
}

function isPositionPseudo(name: string): boolean {
  return name === 'first-child' || name === 'last-child' || name === 'nth-child'
}

export function prepareStyleUsage(document: UsageSource) {
  const compiled = compileEndgeCSS(document.source, { identity: document.identity })
  const artifact = compiled.artifact
  const declarations = [
    ...(artifact?.themes.flatMap(theme => theme.declarations) ?? []),
    ...(artifact?.rules.flatMap(rule => rule.declarations) ?? []),
  ]
  const variables = new Set(declarations.map(item => item.property).filter(name => name.startsWith('--')))
  const rules = new Map<string, { rule: EndgeStyleRule, selector: EndgeStyleSelector, dynamicState: boolean, table?: ReturnType<typeof tablePartRule> }[]>()
  for (const rule of artifact?.rules ?? []) {
    for (const selector of rule.selectors) {
      const compound = selector.segments.at(-1)?.compound
      const key = compound?.ids[0]
        ? `#${compound.ids[0]}`
        : compound?.classes[0]
          ? `.${compound.classes[0]}`
          : compound?.tag ? `<${compound.tag}>` : '*'
      const items = rules.get(key) ?? []
      const dynamicState = hasDynamicState(selector)
      // The renderer's state may change. Keep the static portion as a candidate.
      const segments = dynamicState
        ? selector.segments.map(segment => ({
            ...segment,
            compound: {
              ...segment.compound,
              pseudos: segment.compound.pseudos.filter(pseudo => pseudo.name !== 'state'
                && !('selectors' in pseudo && pseudo.selectors.some(hasDynamicState))),
            },
          }))
        : selector.segments
      const candidate = { ...rule, selectors: [{ ...selector, segments }] }
      items.push({ rule: candidate, selector, dynamicState, table: tablePartRule(candidate) })
      rules.set(key, items)
    }
  }
  return { artifact, variables, rules, invalid: !compiled.artifact || compiled.diagnostics.some(item => item.severity === 'error') }
}

function variableUses(declaration: EndgeStyleDeclaration): string[] {
  const names: string[] = []
  function visit(tokens: EndgeStyleDeclaration['valueTokens']): void {
    for (const token of tokens) {
      if (token.type === 'function') {
        const name = token.nodes?.find(child => child.type !== 'space' && child.type !== 'comment')?.value
        if (token.value.toLowerCase() === 'var' && name?.startsWith('--')) {
          names.push(name)
        }
        if (token.nodes) {
          visit(token.nodes)
        }
      }
    }
  }
  visit(declaration.valueTokens)
  return names
}

function hasDynamicState(selector: EndgeStyleSelector): boolean {
  return selector.segments.some(segment => segment.compound.pseudos.some(pseudo =>
    pseudo.name === 'state' || ('selectors' in pseudo && pseudo.selectors.some(hasDynamicState))))
}

function selectorDependsOnPosition(selector: EndgeStyleSelector): boolean {
  return selector.segments.some(segment => segment.combinator === 'adjacent' || segment.combinator === 'sibling'
    || segment.compound.pseudos.some(pseudo =>
      isPositionPseudo(pseudo.name)
      || ('selectors' in pseudo && pseudo.selectors.some(selectorDependsOnPosition))))
}

function tablePartRule(rule: EndgeStyleRule): { part: string, rule: EndgeStyleRule } | undefined {
  const selector = rule.selectors[0]
  const last = selector?.segments.at(-1)
  const part = last?.compound.pseudos.find(item => item.name === 'part')
  if (!selector || !last || part?.name !== 'part' || !Object.hasOwn(tableParts, part.value)) {
    return
  }
  return {
    part: part.value,
    rule: {
      ...rule,
      selectors: [{
        ...selector,
        segments: [...selector.segments.slice(0, -1), {
          ...last,
          compound: {
            ...last.compound,
            pseudos: last.compound.pseudos.filter(pseudo => !isPositionPseudo(pseudo.name)),
          },
        }],
      }],
    },
  }
}

export function componentStyleUses(
  document: UsageSource,
  syntax: ComponentSyntax,
  styles: ReturnType<typeof prepareStyleUsage>,
  componentTags: ReadonlyMap<string, string>,
): UsageLocation[] {
  const { artifact, rules, variables } = styles
  if (!artifact) {
    return []
  }
  const locations: UsageLocation[] = []
  const { locator, shift } = syntax
  visit(syntax.roots)

  if (variables.size && syntax.style?.content.includes('var(')) {
    const { content, offset } = syntax.style
    const local = compileEndgeCSS(content).artifact
    for (const declarations of [
      ...(local?.rules.map(rule => rule.declarations) ?? []),
      ...(local?.themes.map(theme => theme.declarations) ?? []),
    ]) {
      for (const declaration of declarations) {
        for (const name of new Set(variableUses(declaration))) {
          if (variables.has(name)) {
            for (const hit of variableOffsets(content, declaration, name)) {
              locations.push({ ...locator(offset + hit), symbol: name })
            }
          }
        }
      }
    }
  }
  return locations

  function visit(nodes: RComponentSFC_AST_TemplateNode[], parent?: EndgeStyleMatchNode, inheritedConditional = false): void {
    const elements = nodes.filter(node => node.kind === 'element')
    const unstablePositions = elements.some(node => node.directives.some(directive =>
      ['if', 'else-if', 'else', 'for'].includes(directive.name)))
    || elements.some(node => node.tag === 'template' || node.tag === 'slot')
    let previousSibling: EndgeStyleMatchNode | undefined
    for (const [index, node] of elements.entries()) {
      const attributes: Record<string, string> = Object.create(null)
      let conditional = inheritedConditional || node.directives.some(directive =>
        ['if', 'else-if', 'else', 'for', 'bind'].includes(directive.name))
      for (const attr of node.attributes) {
        const value = staticAttribute(attr.value, attr.dynamic)
        if (value !== undefined) {
          attributes[attr.name] = value
        }
        else if (attr.name !== 'key') {
          conditional = true
        }
        if (variables.size && attr.name === 'style' && attributes.style) {
          const raw = document.source.slice(attr.range.start + shift, attr.range.end + shift)
          for (const match of raw.matchAll(/\bvar\(\s*(--[\w-]+)/gi)) {
            const name = match[1]!
            if (variables.has(name)) {
              locations.push({
                ...locator(attr.range.start + shift + match.index, node.tag),
                symbol: name,
                conditional,
              })
            }
          }
        }
      }
      const classes = new Set((attributes.class ?? '').split(/\s+/).filter(Boolean))
      const directIdentity = componentTags.get(node.tag)
      const tag = directIdentity ? 'Component' : node.tag
      const identity = directIdentity ?? (tag === 'Component' ? attributes.is || attributes.identity : undefined)
      const matchNode: EndgeStyleMatchNode = {
        tag,
        id: attributes.id,
        classes,
        attributes,
        parts: new Set((attributes.part ?? '').split(/\s+/).filter(Boolean)),
        states: new Set(),
        component: directIdentity ? node.tag : undefined,
        identity,
        parent,
        previousSibling,
        index: index + 1,
        siblingCount: elements.length,
      }
      const selectors = new Map<string, boolean>()
      for (const key of ['*', `<${tag}>`, `#${attributes.id}`, ...[...classes].map(name => `.${name}`)]) {
        for (const { rule: sourceRule, selector, dynamicState, table } of rules.get(key) ?? []) {
          // Conditions are surfaced as potential matches; the rest uses the Core matcher.
          const { supports, ...rule } = sourceRule
          const direct = matchEndgeStyleRule(artifact!, rule, matchNode, { renderer: '' }, rule.theme).length > 0
          const generatedPart = !direct && tag === 'Table' && table !== undefined
            && matchEndgeStyleRule(artifact!, { ...table.rule, supports: undefined }, {
              ...matchNode,
              parts: new Set([table.part]),
            }, { renderer: '' }, rule.theme).length > 0
          if (direct || generatedPart) {
            const possible = conditional || generatedPart || dynamicState || !!rule.theme || !!supports
              || (unstablePositions && selectorDependsOnPosition(selector))
            selectors.set(selector.source, (selectors.get(selector.source) ?? true) && possible)
          }
        }
      }
      for (const [symbol, possible] of selectors) {
        locations.push({ ...locator(node.range.start + shift, node.tag), symbol, conditional: possible })
      }
      visit(node.children, matchNode, conditional || node.tag === 'template' || node.tag === 'slot')
      previousSibling = matchNode
    }
  }
}

function variableOffsets(source: string, declaration: EndgeStyleDeclaration, name: string): number[] {
  if (!declaration.range) {
    return []
  }
  const { start, end } = declaration.range
  const offsets: number[] = []
  for (const match of source.slice(start, end).matchAll(/\bvar\(\s*(--[\w-]+)/gi)) {
    if (match[1] === name) {
      offsets.push(start + match.index + match[0].length - name.length)
    }
  }
  return offsets
}
