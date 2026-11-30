import type { ModuleManifest, TimelinePresetDefinition, TimelinePresetRecipe } from '@endge/core'
import type { ServiceBackendModulesHttpAdapter } from '../adapters/backend/ServiceBackendModulesHttp_Adapter'
import { isModuleReference, isTimelinePresetName, moduleManifestHasCode, readTimelinePresetDefinitions } from '@endge/core'
import { zipSync } from 'fflate'

interface TimelinePresetPublication {
  identity: string
  version: string
  label: string
  definition: TimelinePresetDefinition
  baseVersion?: string
  profile?: { id: string, recipe: TimelinePresetRecipe }
}

export async function createTimelinePresetArchive(
  transport: Pick<ServiceBackendModulesHttpAdapter, 'readVersionArchive'>,
  publication: TimelinePresetPublication,
): Promise<File> {
  const { identity, version, baseVersion, definition, profile } = publication
  if (!isModuleReference(identity, version) || !isTimelinePresetName(definition.name) || version === baseVersion) {
    throw new Error('Invalid module identity, new version or preset name')
  }
  const base = baseVersion ? await transport.readVersionArchive({ identity, version: baseVersion }) : undefined
  const files = base?.files ?? {}
  const descriptors = new Map(base?.manifest.contributes?.timelinePresets?.map(preset => [preset.name, preset]))
  const moduleCode = base ? moduleManifestHasCode(base.manifest) : false
  const previous = base?.manifest.formatVersion === 2
    ? readTimelinePresetDefinitions(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(files['timeline-presets.json'])), base.manifest)
    : []
  const presets = new Map(previous.map(preset => [preset.name, preset]))
  if (profile) {
    if (!moduleCode || !descriptors.has(definition.name)) {
      throw new Error('The base version must provide the Timeline preset whose profile is being replaced')
    }
    const current = presets.get(definition.name) ?? { name: definition.name }
    presets.set(definition.name, {
      ...current,
      profiles: {
        ...current.profiles,
        [profile.id]: { name: profile.recipe.name, recipe: profile.recipe.recipe },
      },
    })
  }
  else {
    if (descriptors.has(definition.name)) {
      throw new Error('A Timeline preset with this name already exists in this module')
    }
    presets.set(definition.name, definition)
    descriptors.set(definition.name, { name: definition.name, label: publication.label || undefined })
  }
  const manifest: ModuleManifest = {
    identity,
    version,
    formatVersion: 2,
    hostApi: 1,
    ...(moduleCode ? { moduleCode: true } : {}),
    contributes: {
      ...base?.manifest.contributes,
      timelinePresets: [...descriptors.values()],
    },
  }
  const definitions = readTimelinePresetDefinitions([...presets.values()], manifest)
  const encode = (value: object) => new TextEncoder().encode(JSON.stringify(value))
  const bytes = zipSync({
    ...files,
    'manifest.json': encode(manifest),
    'timeline-presets.json': encode(definitions),
  })
  return new File([new Uint8Array(bytes)], `${identity}-${version}.zip`, { type: 'application/zip' })
}
