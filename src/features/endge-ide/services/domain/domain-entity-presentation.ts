import type { DomainDocumentType } from '@endge/core'

import { ComponentType, Endge, FilterType, parseComponentSFC } from '@endge/core'

import { getDomainDocumentPresentation } from '@/features/document-presentation/tools/resolve-document-presentation'

export function getComponentSFCPresentationKind(source?: string): 'timeline-chart' | 'timeline-group' | undefined {
  if (!source?.includes('<Timeline')) {
    return
  }
  const roots = parseComponentSFC(source).ast?.template?.roots.filter(node =>
    node.kind !== 'comment' && (node.kind !== 'text' || Boolean(node.content.trim())))
  if (roots?.length === 1 && roots[0]?.kind === 'element') {
    if (roots[0].tag === 'TimelineChart') {
      return 'timeline-chart'
    }
    if (roots[0].tag === 'TimelineGroup') {
      return 'timeline-group'
    }
  }
}

export interface ResolvedDomainEntityPresentation {
  title: string
  identity: string
  documentType: DomainDocumentType
  icon: string
  colorClass: string
  badgeIcon: string | null
}

export function resolveDomainEntityPresentation(
  documentType: DomainDocumentType,
  identity: string,
  presentationKind?: string,
): ResolvedDomainEntityPresentation {
  const normalizedIdentity = String(identity ?? '').trim()
  const visual = getDomainDocumentPresentation(documentType, presentationKind)
  return {
    title: getDomainDocumentLabel(normalizedIdentity, documentType),
    identity: normalizedIdentity,
    documentType,
    icon: visual.icon,
    colorClass: visual.colorClass,
    badgeIcon: visual.badgeIcon ?? null,
  }
}

export function getDomainDocumentLabel(id: string, docType: DomainDocumentType): string {
  const key = String(docType)
  if (key === String(ComponentType.Table) || key === String(ComponentType.DSL)) {
    return Endge.domain.getComponent(id)?.name ?? id
  }
  if (key === String(ComponentType.SFC)) {
    const component = Endge.domain.getComponentSFC(id)
    return component?.displayName ?? component?.name ?? id
  }
  if (key.startsWith('query-')) {
    const query = Endge.domain.getQuery(id)
    return query?.displayName ?? query?.name ?? id
  }
  if (key === 'data-view') {
    const dataView = Endge.domain.getDataView(id)
    return dataView?.displayName ?? dataView?.name ?? id
  }
  if (key === 'simulation') {
    const simulation = Endge.domain.getSimulation(id)
    return simulation?.displayName ?? simulation?.name ?? id
  }
  if (key === 'composition') {
    const composition = Endge.domain.getComposition(id)
    return composition?.displayName ?? composition?.name ?? id
  }
  if (key === 'store') {
    const store = Endge.domain.getStore(id)
    return store?.displayName ?? store?.name ?? id
  }
  if (key === 'stream') {
    const stream = Endge.domain.getStream(id)
    return stream?.displayName ?? stream?.name ?? id
  }
  if (key === 'update') {
    const update = Endge.domain.getUpdate(id)
    return update?.displayName ?? update?.name ?? id
  }
  if (key === 'mock') {
    const mock = Endge.domain.getMock(id)
    return mock?.displayName ?? mock?.name ?? id
  }
  if (key === 'type' || key === 'primitive') {
    return Endge.domain.getType(id)?.name ?? id
  }
  if (key === 'action') {
    const action = Endge.domain.getAction(id)
    return action?.displayName ?? action?.name ?? id
  }
  if (key === String(FilterType.DefaultFilter)) {
    return Endge.domain.getFilter(id)?.displayName ?? id
  }
  if (key === 'converter') {
    return Endge.domain.getConverter(id)?.name ?? id
  }
  if (key === 'computation') {
    const computation = Endge.domain.getComputation(id)
    return computation?.displayName ?? computation?.name ?? id
  }
  if (key === 'integration') {
    return Endge.domain.getIntegration(id)?.name ?? id
  }
  if (key === 'policy') {
    return Endge.domain.getPolicy(id)?.name ?? id
  }
  if (key === 'style') {
    const style = Endge.domain.getStyle(id)
    return style?.displayName ?? style?.name ?? id
  }
  if (key === 'configuration') {
    const configuration = Endge.domain.getConfiguration(id)
    return configuration?.displayName ?? configuration?.name ?? id
  }
  if (key === 'vocabs') {
    const vocab = Endge.domain.getVocab(id)
    return vocab?.displayName ?? vocab?.name ?? id
  }
  if (key === 'auth-profile') {
    const profile = Endge.domain.getAuthProfile(id)
    return profile?.displayName ?? profile?.name ?? id
  }
  if (key === 'i18n-bundles') {
    const bundle = Endge.domain.getI18nBundle(id)
    return bundle?.displayName ?? bundle?.name ?? id
  }
  if (key === 'page-template') {
    return Endge.domain.getPageTemplate(id)?.name ?? id
  }
  if (key === 'page') {
    return Endge.domain.getPage(id)?.name ?? id
  }
  if (key === 'navigation') {
    return Endge.domain.getNavigation(id)?.name ?? id
  }
  return id
}
