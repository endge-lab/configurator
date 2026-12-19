import type { ReleaseBuildMetadata, ReleaseBuildSource } from '@/features/configurator-releases/domain/types/release-build.type'

export interface BuildResult {
  name: string
  fileFormat: 'gzip' | 'json'
  sizeBytes: number
  source: ReleaseBuildSource | null
  metadata: ReleaseBuildMetadata
  delivery?: {
    facets: Readonly<Record<string, string>>[]
    embeddedModules: string[] | null
    // Shared module resources embedded into the bundle and the reasons of every included item.
    sharedResources?: string[]
    report?: Array<{ item: string, kind: 'module' | 'resource' | 'artifact', reason: string }>
  }
}
