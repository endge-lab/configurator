import type { DomainDocumentType, SourceDocumentReferenceTarget } from '@endge/core'
import type { SharedModuleExport, SharedModuleUsageReference, SharedModuleUsageWorkspace } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'
import type { DocumentDependencyNode, DocumentDependencyTreeResult } from '@/features/endge-ide/services/document-dependencies/document-dependency-types'

import { DOMAIN_DOCUMENT_DESCRIPTORS, Endge, REFERENCE_TARGET_COLLECTIONS } from '@endge/core'
import { DOCUMENT_AUXILIARY_PRESENTATION } from '@/features/document-presentation/config/document-presentation'
import { resolveDomainEntityPresentation } from '@/features/endge-ide/services/domain/domain-entity-presentation'
import { resolveSourceReferenceDocumentTarget } from '@/features/endge-ide/services/source-reference/source-reference-document-target'

const TARGETS = Object.fromEntries(Object.entries(REFERENCE_TARGET_COLLECTIONS).map(([target, collection]) => [collection, target])) as Record<string, SourceDocumentReferenceTarget>

// Вид документа для иконки и цвета по коллекции backend.
export function presentationType(collection: string | undefined): DomainDocumentType | null {
  // The persistence collection is shared with primitives. Module documents
  // are authored types and must use the same graph keys as their references.
  if (collection === 'types') {
    return 'type'
  }
  return (Object.keys(DOMAIN_DOCUMENT_DESCRIPTORS) as DomainDocumentType[]).find(type => DOMAIN_DOCUMENT_DESCRIPTORS[type]?.persistence?.collection === collection) ?? null
}

function node(input: Partial<DocumentDependencyNode> & Pick<DocumentDependencyNode, 'id' | 'title' | 'icon' | 'colorClass'>): DocumentDependencyNode {
  return {
    kind: 'document',
    identity: '',
    alias: null,
    documentType: null,
    badgeIcon: null,
    activationMode: null,
    status: 'valid',
    diagnosticCount: 0,
    relationRole: null,
    children: [],
    ...input,
  }
}

function group(id: string, title: string, icon: string, colorClass: string, children: DocumentDependencyNode[]): DocumentDependencyNode {
  return node({ id, kind: 'group', identity: id, title, icon, colorClass, children })
}

// Документ текущего Workspace открывается штатно; документы других Workspace только показываются.
function referenceNode(id: string, workspace: string, reference: SharedModuleUsageReference): DocumentDependencyNode {
  if (reference.source === 'configuration') {
    return node({ id, title: reference.path ?? 'configuration', identity: reference.target, icon: 'Settings2', colorClass: 'text-muted-foreground' })
  }
  const type = presentationType(reference.documentType)
  const visual = type ? resolveDomainEntityPresentation(type, reference.identity ?? '') : null
  const current = Endge.workspace.isLoaded && Endge.workspace.current.identity === workspace
  const target = current && reference.documentType && TARGETS[reference.documentType] && reference.identity
    ? resolveSourceReferenceDocumentTarget({ target: TARGETS[reference.documentType]!, identity: reference.identity, range: { start: 0, end: 0 } })
    : null
  return node({
    id,
    title: reference.displayName || reference.identity || reference.target,
    identity: target?.documentId ?? reference.identity ?? '',
    relationRole: reference.target,
    documentType: target?.documentType ?? null,
    icon: visual?.icon ?? 'FileCode',
    colorClass: visual?.colorClass ?? 'text-muted-foreground',
    badgeIcon: reference.conditional ? 'GitBranch' : null,
  })
}

/**
 * Дерево «Где используется» модуля в формате панели зависимостей документа:
 * «Используется в» — Workspace и их сохранённые ссылки, «Экспорты» — публичные входы.
 */
export function buildModuleUsageTree(
  module: { identity: string, name: string },
  usage: readonly SharedModuleUsageWorkspace[],
  exports: readonly SharedModuleExport[] = [],
  // Для одного Workspace (диалог отключения) ссылки показываются сразу под группой.
  flat = false,
): DocumentDependencyTreeResult {
  const presentation = DOCUMENT_AUXILIARY_PRESENTATION.catalogModule
  const workspace = DOCUMENT_AUXILIARY_PRESENTATION.workspace
  const usedBy = usage.map(item => node({
    id: `module:${module.identity}/used-by/${item.workspace}`,
    title: item.displayName || item.workspace,
    identity: item.workspace,
    icon: workspace.icon,
    colorClass: workspace.colorClass,
    badgeIcon: item.connected ? 'Link2' : null,
    children: item.references.map((reference, index) => referenceNode(`module:${module.identity}/used-by/${item.workspace}/${index}`, item.workspace, reference)),
  }))
  const usedByChildren = flat && usedBy.length === 1 ? usedBy[0]!.children : usedBy
  const exported = exports.map((item) => {
    const type = presentationType(item.kind)
    const visual = type ? resolveDomainEntityPresentation(type, item.reference) : null
    return node({
      id: `module:${module.identity}/exports/${item.reference}`,
      title: item.label,
      identity: item.reference,
      relationRole: item.contract ?? null,
      icon: visual?.icon ?? 'Package',
      colorClass: visual?.colorClass ?? presentation.colorClass,
    })
  })
  return {
    status: 'valid',
    diagnostics: [],
    root: node({
      id: `module:${module.identity}`,
      kind: 'composition',
      title: module.name,
      identity: module.identity,
      icon: presentation.icon,
      colorClass: presentation.colorClass,
      children: [
        group(`module:${module.identity}/group:used-by`, 'Используется в', 'ArrowUpFromLine', 'text-fuchsia-400', usedByChildren),
        ...(exported.length ? [group(`module:${module.identity}/group:exports`, 'Экспорты', 'ArrowDownToLine', 'text-sky-400', exported)] : []),
      ],
    }),
  }
}

// Иконка и цвет документа модуля по его коллекции (как в дереве домена).
export function moduleDocumentPresentation(collection: string, identity: string): { icon: string, colorClass: string } {
  const type = presentationType(collection)
  const visual = type ? resolveDomainEntityPresentation(type, identity) : null
  return { icon: visual?.icon ?? 'FileCode', colorClass: visual?.colorClass ?? 'text-muted-foreground' }
}
