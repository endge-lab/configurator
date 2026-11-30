import type { CompositionProgramPayload, CompositionRuntimeDescriptor } from '@endge/core'
import type { ComponentSyntax, TranslationCall } from './resource-usage-syntax'
import type {
  ResourceUsageInput,
  ResourceUsageResult,
  UsageBranch,
  UsageDocument,
  UsageLocation,
  UsageSource,
} from './resource-usage.types'

import { EndgeSource_Module } from '@endge/core'

import { parseDictionary } from './resource-usage-dictionary'
import { componentStyleUses, prepareStyleUsage } from './resource-usage-styles'
import { authoringTranslationCalls, componentSyntax, literalPropOffset, sourceLocator } from './resource-usage-syntax'
import { dictionaryLookupKey, usageDocumentKey } from './resource-usage.types'

interface BranchPart {
  id: string
  label: string
  document: UsageDocument
}

interface CatalogScope {
  parent?: CatalogScope
  aliases: Map<string, string[]>
  seesTarget: boolean
}

interface CompositionSyntax {
  document: Pick<CompositionProgramPayload, 'resources' | 'scopes' | 'runtimes'>
  calls: TranslationCall[]
}

interface Consumer {
  document: UsageDocument
  path: BranchPart[]
  catalog?: CatalogScope
  runtime?: CompositionRuntimeDescriptor
  calls?: TranslationCall[]
  props?: ReadonlyMap<string, string>
  composition?: UsageSource
  occurrence?: string
  ancestors?: ReadonlySet<string>
}

type ReadSources = (documents: UsageDocument[]) => Promise<Map<string, UsageSource>>

class UsageTree {
  private readonly _roots: UsageBranch[] = []
  private readonly _indexes = new WeakMap<UsageBranch[], Map<string, UsageBranch>>()
  private readonly _locations = new WeakMap<UsageBranch, Set<string>>()

  public finish(): UsageBranch[] {
    sort(this._roots)
    return this._roots

    function sort(nodes: UsageBranch[]): void {
      for (const node of nodes) {
        node.locations.sort((left, right) => left.offset - right.offset)
        sort(node.children)
      }
    }
  }

  public add(path: BranchPart[], location?: UsageLocation, alias?: string): void {
    let children = this._roots
    let branch: UsageBranch | undefined
    for (const item of path) {
      let index = this._indexes.get(children)
      if (!index) {
        index = new Map()
        this._indexes.set(children, index)
      }
      branch = index.get(item.id)
      if (!branch) {
        branch = { ...item, aliases: [], locations: [], children: [] }
        index.set(item.id, branch)
        children.push(branch)
      }
      children = branch.children
    }
    if (branch && alias && !branch.aliases.includes(alias)) {
      branch.aliases.push(alias)
    }
    if (branch && location) {
      const key = `${location.offset}:${location.symbol}`
      const seen = this._locations.get(branch) ?? new Set()
      if (!seen.has(key)) {
        seen.add(key)
        branch.locations.push(location)
        this._locations.set(branch, seen)
      }
    }
  }
}

// Only the worker owns these caches. Identical source revisions reuse parsed projections.
export class ResourceUsageAnalysis {
  private readonly _source = new EndgeSource_Module()
  private readonly _compositions = new Map<string, { version: number, syntax: CompositionSyntax | null }>()
  private readonly _components = new Map<string, { version: number, syntax: ComponentSyntax | null }>()
  private readonly _filters = new Map<string, { version: number, calls: TranslationCall[] | null }>()
  private readonly _dictionaries = new Map<string, { version: number, entries: Set<string> }>()
  private _contextKey = ''

  public async run(
    input: ResourceUsageInput,
    read: ReadSources,
    checkpoint: () => Promise<void> | undefined,
  ): Promise<ResourceUsageResult> {
    const { target } = input
    const i18n = target.type === 'i18n-bundles'
    const dictionary = i18n ? parseDictionary(target.source) : null
    const styles = i18n ? null : prepareStyleUsage(target)
    const scanUsages = target.active && Boolean(dictionary?.entries.length || styles?.rules.size || styles?.variables.size)
    const result: ResourceUsageResult = {
      branches: [],
      byKey: new Map(),
      entries: dictionary?.entries ?? [],
      sourceInvalid: dictionary?.invalid ?? styles?.invalid ?? false,
      skipped: 0,
    }
    const contextKey = JSON.stringify(input.context)
    if (this._contextKey !== contextKey) {
      this._contextKey = contextKey
      this._compositions.clear()
    }

    const compositionRefs = input.compositions.map(identity => ({ type: 'composition' as const, identity }))
    const sources = await read(compositionRefs)
    const compositions = new Map<string, { source: UsageSource, syntax: CompositionSyntax }>()
    const parents = new Map<string, Set<string>>()
    const direct = new Set<string>()
    for (const document of sources.values()) {
      const pause = checkpoint()
      if (pause) {
        await pause
      }
      const syntax = this._composition(document, input.context, i18n)
      if (!syntax) {
        result.skipped++
        continue
      }
      compositions.set(document.identity, { source: document, syntax })
      if (syntax.document.resources.some(resource => resource.kind === (i18n ? 'i18n' : 'style') && resource.identity === target.identity)) {
        direct.add(document.identity)
      }
      for (const runtime of syntax.document.runtimes) {
        if (runtime.kind === 'composition') {
          const uses = parents.get(runtime.identity) ?? new Set()
          uses.add(document.identity)
          parents.set(runtime.identity, uses)
        }
      }
    }
    const relevant = new Set(direct)
    for (const identity of relevant) {
      for (const parent of parents.get(identity) ?? []) {
        relevant.add(parent)
      }
    }

    const tree = new UsageTree()
    const byKey = new Map<string, UsageTree>()
    const consumerDocuments = new Map<string, UsageDocument>()
    const consumers: Consumer[] = []
    const targetAliases = new Set<string>()
    const collectedCatalogs = new Set<CatalogScope>()
    const covered = new Set<string>()
    for (const identity of relevant) {
      if (!parents.has(identity)) {
        await visit(identity, 'root', [], new Set())
      }
    }
    // Cyclic or rootless source still has inspectable declarations.
    for (const identity of relevant) {
      if (!covered.has(identity)) {
        await visit(identity, 'root', [], new Set())
      }
    }

    const dictionaries = new Set<string>()
    for (const catalog of collectedCatalogs) {
      for (const [alias, identities] of catalog.aliases) {
        if (targetAliases.has(alias)) {
          for (const identity of identities) {
            if (identity !== target.identity) {
              dictionaries.add(identity)
            }
          }
        }
      }
    }
    const documents = await read([
      ...consumerDocuments.values(),
      ...[...dictionaries].map(identity => ({ type: 'i18n-bundles' as const, identity })),
    ])
    const getDictionary = (document: UsageSource) => this._dictionary(document)
    const locales = new Set(dictionary?.entries.map(entry => entry.locale))
    const targetKeys = new Set(dictionary?.entries.map(entry => dictionaryLookupKey(entry.locale, entry.path)))
    const tags = new Map(input.componentTags.map(entry => [entry.tag, entry.identity]))
    const scanned = new Set<string>()
    let nextDocuments = [...consumerDocuments.values()].filter(document => document.type === 'component-sfc')
    while (nextDocuments.length) {
      const children = new Map<string, UsageDocument>()
      for (const candidate of nextDocuments) {
        const pause = checkpoint()
        if (pause) {
          await pause
        }
        const id = usageDocumentKey(candidate)
        const document = documents.get(id)
        scanned.add(id)
        if (!document?.active) {
          continue
        }
        for (const child of this._component(document, i18n)?.children ?? []) {
          const identity = child.identity ?? tags.get(child.tag)
          if (identity) {
            const childDocument = { type: 'component-sfc' as const, identity }
            const key = usageDocumentKey(childDocument)
            if (!scanned.has(key)) {
              children.set(key, childDocument)
            }
          }
        }
      }
      nextDocuments = [...children.values()].filter(document => !scanned.has(usageDocumentKey(document)))
      const missing = nextDocuments.filter(document => !documents.has(usageDocumentKey(document)))
      for (const [key, document] of await read(missing)) {
        documents.set(key, document)
      }
    }

    const matchingStyles = new Map<string, UsageLocation[]>()
    const skippedDocuments = new Set<string>()
    const compositionLocators = new Map<string, ReturnType<typeof sourceLocator>>()
    const propagatedLocations = new Map<string, number | undefined>()
    for (const consumer of consumers) {
      const pause = checkpoint()
      if (pause) {
        await pause
      }
      const id = usageDocumentKey(consumer.document)
      const document = documents.get(id)
      if (consumer.calls) {
        recordTranslations(consumer.calls, consumer)
        continue
      }
      if (!document?.active) {
        if (!document) {
          skippedDocuments.add(id)
        }
        continue
      }
      if (document.type === 'component-sfc') {
        const syntax = this._component(document, i18n)
        if (!syntax) {
          skippedDocuments.add(id)
          continue
        }
        const path = consumerPath(consumer, document)
        const ancestors = new Set(consumer.ancestors).add(document.identity)
        for (const child of syntax.children) {
          const identity = child.identity ?? tags.get(child.tag)
          if (identity && !ancestors.has(identity)) {
            consumers.push({
              document: { type: 'component-sfc', identity },
              path,
              catalog: consumer.catalog,
              props: child.props,
              occurrence: String(child.offset),
              ancestors,
            })
          }
        }
        if (i18n) {
          recordTranslations(syntax.calls, consumer)
        }
        else if (styles?.artifact) {
          if (!matchingStyles.has(id)) {
            matchingStyles.set(id, componentStyleUses(document, syntax, styles, tags))
          }
          for (const location of matchingStyles.get(id)!) {
            tree.add(path, location)
          }
        }
      }
      else if (i18n && document.type === 'default-filter') {
        const calls = this._filter(document)
        if (calls) {
          recordTranslations(calls, consumer)
        }
        else {
          skippedDocuments.add(id)
        }
      }
    }

    result.branches = tree.finish()
    result.byKey = new Map([...byKey].map(([key, branch]) => [key, branch.finish()]))
    result.skipped += skippedDocuments.size
    return result

    async function visit(
      identity: string,
      occurrence: string,
      parent: BranchPart[],
      ancestors: ReadonlySet<string>,
      inheritedCatalog?: CatalogScope,
      inheritedStyle = false,
    ): Promise<void> {
      const pause = checkpoint()
      if (pause) {
        await pause
      }
      const item = compositions.get(identity)
      if (!item || ancestors.has(identity)) {
        return
      }
      covered.add(identity)
      const ancestry = new Set(ancestors).add(identity)
      const { source, syntax: { document, calls } } = item
      const path = [...parent, part(source, occurrence, source.label)]
      const resources = new Map<string, CompositionProgramPayload['resources']>()
      for (const resource of document.resources) {
        const list = resources.get(resource.scopePath) ?? []
        list.push(resource)
        resources.set(resource.scopePath, list)
      }
      const stylesByScope = new Map<string, boolean>()
      const catalogsByScope = new Map<string, CatalogScope>()
      for (const scope of [...document.scopes].sort((left, right) => left.sourceOrder - right.sourceOrder)) {
        const inherited = (scope.parentPath && catalogsByScope.get(scope.parentPath)) || inheritedCatalog
        const activeStyle = (scope.parentPath ? stylesByScope.get(scope.parentPath) : inheritedStyle) ?? false
        const scopeResources = resources.get(scope.path) ?? []
        const scopeAliases = new Map<string, string[]>()
        let seesTarget = inherited?.seesTarget ?? false
        let seesStyle = activeStyle
        for (const resource of scopeResources) {
          if (resource.kind === (i18n ? 'i18n' : 'style') && resource.identity === target.identity) {
            tree.add(path, undefined, resource.name)
          }
          if (i18n && resource.kind === 'i18n') {
            const identities = scopeAliases.get(resource.name) ?? []
            identities.push(resource.identity)
            scopeAliases.set(resource.name, identities)
            if (resource.identity === target.identity && scanUsages) {
              targetAliases.add(resource.name)
              seesTarget = true
            }
          }
          if (!i18n && resource.kind === 'style' && resource.identity === target.identity && scanUsages) {
            seesStyle = true
          }
        }
        if (i18n) {
          catalogsByScope.set(scope.path, { parent: inherited, aliases: scopeAliases, seesTarget })
        }
        stylesByScope.set(scope.path, seesStyle)
      }

      if (i18n && source.active && calls.length) {
        const rangedRuntimes = document.runtimes
          .filter(runtime => runtime.sourceLocations)
          .sort((left, right) => {
            const a = left.sourceLocations!.runtime
            const b = right.sourceLocations!.runtime
            return (a.end - a.start) - (b.end - b.start)
          })
        for (const call of calls) {
          const offset = call.location.offset
          const runtime = rangedRuntimes.find(item => offset >= item.sourceLocations!.runtime.start && offset < item.sourceLocations!.runtime.end)
          const catalog = catalogsByScope.get(runtime?.scopePath ?? 'scope_default') ?? inheritedCatalog
          if (catalog?.seesTarget) {
            collectAliases(catalog)
            consumers.push({ path, document: source, catalog, calls: [call] })
          }
        }
      }

      for (const runtime of document.runtimes) {
        const catalog = catalogsByScope.get(runtime.scopePath) ?? inheritedCatalog
        const style = stylesByScope.get(runtime.scopePath) ?? inheritedStyle
        if (runtime.kind === 'composition') {
          if (relevant.has(runtime.identity) || catalog?.seesTarget || style) {
            await visit(runtime.identity, runtime.path, path, ancestry, catalog, style)
          }
        }
        else if (source.active && (catalog?.seesTarget || style)) {
          if (runtime.kind === 'component') {
            enqueue('component-sfc', runtime.identity, runtime, path, source, catalog)
          }
          else if (runtime.kind === 'filter-view' && runtime.componentIdentity) {
            enqueue('component-sfc', runtime.componentIdentity, runtime, path, source, catalog)
          }
          else if (i18n && runtime.kind === 'filter') {
            enqueue('default-filter', runtime.identity, runtime, path, source, catalog)
          }
        }
      }
    }

    function collectAliases(catalog: CatalogScope): void {
      for (let layer: CatalogScope | undefined = catalog; layer && !collectedCatalogs.has(layer); layer = layer.parent) {
        collectedCatalogs.add(layer)
      }
    }

    function enqueue(
      type: 'component-sfc' | 'default-filter',
      identity: string,
      runtime: CompositionRuntimeDescriptor,
      path: BranchPart[],
      composition: UsageSource,
      catalog?: CatalogScope,
    ): void {
      const document = { type, identity }
      consumerDocuments.set(usageDocumentKey(document), document)
      if (catalog) {
        collectAliases(catalog)
      }
      consumers.push({ document, path, catalog, runtime, composition, occurrence: runtime.path })
    }

    function recordTranslations(calls: TranslationCall[], consumer: Consumer): void {
      const catalog = consumer.catalog
      if (!catalog || !locales.size) {
        return
      }
      const document = documents.get(usageDocumentKey(consumer.document))
      const path = consumerPath(consumer, document)
      for (const call of calls) {
        const binding = call.prop && consumer.runtime?.props[call.prop]
        const propValue = call.prop ? consumer.props?.get(call.prop) : undefined
        const literalBinding = binding && binding.kind === 'literal' && typeof binding.value === 'string' ? binding.value : undefined
        const publicKey = (call.key ?? propValue ?? literalBinding ?? '').trim()
        const separator = publicKey.indexOf(':')
        if (separator <= 0 || separator === publicKey.length - 1) {
          continue
        }
        const alias = publicKey.slice(0, separator)
        const key = publicKey.slice(separator + 1)
        const location = { ...call.location, symbol: publicKey }
        const bindingLocation = call.prop && literalBinding !== undefined
          ? locateProp(consumer, call.prop, publicKey)
          : undefined
        let used = false
        for (const locale of locales) {
          const owner = lookup(catalog, alias, key, locale) ?? lookup(catalog, alias, key, input.fallbackLocale)
          if (owner !== target.identity) {
            continue
          }
          const lookupKey = dictionaryLookupKey(locale, key)
          const entryKey = targetKeys.has(lookupKey) ? lookupKey : dictionaryLookupKey(input.fallbackLocale, key)
          const branch = byKey.get(entryKey) ?? new UsageTree()
          branch.add(path, location)
          if (bindingLocation) {
            branch.add(consumer.path, bindingLocation)
          }
          byKey.set(entryKey, branch)
          used = true
        }
        if (used) {
          tree.add(path, location)
          if (bindingLocation) {
            tree.add(consumer.path, bindingLocation)
          }
        }
      }
    }

    function locateProp(consumer: Consumer, prop: string, symbol: string): UsageLocation | undefined {
      const range = consumer.runtime?.sourceLocations?.withProps
      const document = consumer.composition
      if (!range || !document) {
        return
      }
      const cacheKey = `${document.identity}:${range.start}:${prop}`
      if (!propagatedLocations.has(cacheKey)) {
        propagatedLocations.set(cacheKey, literalPropOffset(document, range, prop))
      }
      const offset = propagatedLocations.get(cacheKey)
      if (offset === undefined) {
        return
      }
      let locate = compositionLocators.get(document.identity)
      if (!locate) {
        locate = sourceLocator(document)
        compositionLocators.set(document.identity, locate)
      }
      return { ...locate(offset), symbol }
    }

    function lookup(scope: CatalogScope, alias: string, key: string, locale: string): string | undefined {
      const entry = dictionaryLookupKey(locale, key)
      for (let layer: CatalogScope | undefined = scope; layer; layer = layer.parent) {
        const identities = layer.aliases.get(alias) ?? []
        for (let index = identities.length - 1; index >= 0; index--) {
          const identity = identities[index]!
          if (identity === target.identity ? target.active && targetKeys.has(entry) : otherKeys(identity)?.has(entry)) {
            return identity
          }
        }
      }
    }

    function otherKeys(identity: string): Set<string> | undefined {
      const document = documents.get(usageDocumentKey({ type: 'i18n-bundles', identity }))
      return document?.active ? getDictionary(document) : undefined
    }
  }

  private _composition(document: UsageSource, context: ResourceUsageInput['context'], i18n: boolean): CompositionSyntax | null {
    const cached = this._compositions.get(document.identity)
    if (cached?.version === document.revision) {
      return cached.syntax
    }
    const result = this._source.compile('composition', document.source, { sourceContext: context, executionContext: context?.facets })
    const artifact = result.artifact as CompositionProgramPayload | undefined
    const syntax = artifact
      ? {
          document: { resources: artifact.resources, scopes: artifact.scopes, runtimes: artifact.runtimes },
          calls: i18n ? authoringTranslationCalls(result.ast, document) : [],
        }
      : null
    this._compositions.set(document.identity, { version: document.revision, syntax })
    return syntax
  }

  private _component(document: UsageSource, i18n: boolean): ComponentSyntax | null {
    const cached = this._components.get(document.identity)
    if (cached?.version === document.revision) {
      return cached.syntax
    }
    const syntax = componentSyntax(document, i18n)
    this._components.set(document.identity, { version: document.revision, syntax })
    return syntax
  }

  private _filter(document: UsageSource): TranslationCall[] | null {
    const cached = this._filters.get(document.identity)
    if (cached?.version === document.revision) {
      return cached.calls
    }
    const parsed = this._source.compile('filter', document.source)
    const calls = parsed.ok ? authoringTranslationCalls(parsed.ast, document) : null
    this._filters.set(document.identity, { version: document.revision, calls })
    return calls
  }

  private _dictionary(document: UsageSource): Set<string> {
    const cached = this._dictionaries.get(document.identity)
    if (cached?.version === document.revision) {
      return cached.entries
    }
    const entries = new Set(parseDictionary(document.source).entries.map(entry => dictionaryLookupKey(entry.locale, entry.path)))
    this._dictionaries.set(document.identity, { version: document.revision, entries })
    return entries
  }
}

function consumerPath(consumer: Consumer, source?: UsageSource): BranchPart[] {
  return consumer.occurrence
    ? [...consumer.path, part(consumer.document, consumer.occurrence, source?.label ?? consumer.document.identity)]
    : consumer.path
}

function part(document: UsageDocument, occurrence: string, label: string): BranchPart {
  const { type, identity } = document
  return { id: `${occurrence}:${type}:${identity}`, label, document: { type, identity } }
}
