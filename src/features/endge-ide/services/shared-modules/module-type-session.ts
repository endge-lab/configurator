import type { SharedModuleDocument } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'
import { RTypeEditor } from '@/features/endge-ide/domain/entities/RTypeEditor'
import { DocumentMetadataSession } from '@/features/endge-ide/services/document-metadata-session'

// SmartTabs unmounts inactive views. Keep the draft and its original revision
// together until the tab closes, including while following a type reference.
export class ModuleTypeSession {
  readonly editor = new RTypeEditor()
  metadata?: DocumentMetadataSession
  original?: SharedModuleDocument
  conflict = false
  saving = false
  save?: () => Promise<void>

  get dirty(): boolean {
    const doc = this.original
    return !!doc && (this.metadata?.dirty === true || this.editor.source !== String(doc.data.source ?? '')
      || this.editor.identity !== doc.identity
      || this.editor.name !== doc.displayName
      || this.editor.description !== (doc.description ?? ''))
  }

  load(doc: SharedModuleDocument, readOnly = false): void {
    this.original = doc
    this.conflict = false
    Object.assign(this.editor, {
      id: doc.id,
      identity: doc.identity,
      name: doc.displayName,
      description: doc.description ?? '',
      isPrimitive: false,
      sourceVersion: Number(doc.data.sourceVersion) || 1,
    })
    this.editor.applySourceText(String(doc.data.source ?? ''))
    this.metadata = new DocumentMetadataSession('type', this.editor, doc.data, readOnly)
  }

  changes(): Record<string, unknown> {
    const { source, sourceVersion, identity, name, description } = this.editor
    const original = this.original
    return {
      ...(source !== String(original?.data.source ?? '') ? { source, sourceVersion } : {}),
      ...(identity !== original?.identity ? { identity: identity.trim() } : {}),
      ...(name !== original?.displayName ? { displayName: name.trim() || identity.trim() } : {}),
      ...(description !== (original?.description ?? '') ? { description: description.trim() || null } : {}),
    }
  }
}
