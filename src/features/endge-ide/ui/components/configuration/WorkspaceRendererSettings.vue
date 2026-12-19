<script setup lang="ts">
import type { EndgeConfiguration, EndgeConfigurationPatch, EndgeSFCRendererTag, WorkspaceRendererReference, WorkspaceTimelinePresetReference } from '@endge/core'
import { Endge, ENDGE_SFC_RENDERER_TAGS, isEndgeSFCRendererTag, isSharedResourceSelection } from '@endge/core'
import { computed, onScopeDispose, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const props = defineProps<{ disabled?: boolean, facet?: boolean }>()
const model = defineModel<EndgeConfiguration['defaultRenderers']>()
const overrides = defineModel<EndgeConfigurationPatch['defaultRenderers']>('overrides')
const timelinePresets = defineModel<EndgeConfiguration['timelinePresets']>('timelinePresets')
const defaultTimelinePreset = defineModel<string>('defaultTimelinePreset')
interface RendererOption {
  reference: WorkspaceRendererReference
  label: string
  module: string
}
interface TimelinePresetOption {
  reference: WorkspaceTimelinePresetReference
  label?: string
  module?: string
}
const search = ref('')
const { t } = useI18n()

// Options come only from shared modules connected to the workspace. Connecting a
// module or listing its resource never applies it: the workspace default is a
// separate explicit choice stored by stable reference without a version.
const domainRevision = ref(0)
onScopeDispose(Endge.domain.subscribe(() => {
  domainRevision.value += 1
}))

const options = computed(() => {
  void domainRevision.value
  const choices: Partial<Record<EndgeSFCRendererTag, RendererOption[]>> = {}
  for (const { module, resource } of Endge.domain.sharedModules.resources()) {
    const tag = resource.kind === 'renderer' ? resource.contract.replace(/^sfc-renderer:/, '') : ''
    if (isEndgeSFCRendererTag(tag)) {
      (choices[tag] ??= []).push({ reference: { resource: `${module.identity}:${resource.id}` }, label: `${resource.label} · ${module.name}`, module: module.identity })
    }
  }
  return choices
})

const sharedPresets = computed<TimelinePresetOption[]>(() => {
  void domainRevision.value
  return Endge.domain.sharedModules.resources('timeline-preset').map(({ module, resource }) => ({
    reference: { resource: `${module.identity}:${resource.id}`, name: String(resource.definition?.name ?? resource.id) },
    label: `${resource.label} · ${module.name}`,
    module: module.identity,
  }))
})

function selectionKey(reference: WorkspaceRendererReference): string {
  return isSharedResourceSelection(reference) ? `resource:${reference.resource}` : `${reference.identity}@${reference.version}:${reference.rendererId}`
}

function presetKey(reference: WorkspaceTimelinePresetReference): string {
  return isSharedResourceSelection(reference) ? `resource:${reference.resource}` : `${reference.identity}@${reference.version}:${reference.name}`
}

// A legacy pinned version stays visible and keeps working until it is replaced.
function legacyLabel(reference: WorkspaceRendererReference | WorkspaceTimelinePresetReference): string {
  return isSharedResourceSelection(reference) ? reference.resource : `${reference.identity}@${reference.version} · ${t('moduleCatalog.legacyVersion')}`
}

const presetOptions = computed(() => {
  const entries = new Map(sharedPresets.value.map(option => [presetKey(option.reference), option]))
  for (const reference of timelinePresets.value ?? []) {
    const key = presetKey(reference)
    if (!entries.has(key)) {
      entries.set(key, { reference, label: legacyLabel(reference) })
    }
  }
  return [...entries.values()]
})
const selectedPresetKeys = computed(() => new Set(timelinePresets.value?.map(presetKey)))

function selectPreset(reference: WorkspaceTimelinePresetReference, selected: boolean): void {
  const previous = timelinePresets.value ?? []
  if (!selected && !selectedPresetKeys.value.has(presetKey(reference))) {
    return
  }
  const next = previous.filter(item => item.name !== reference.name)
  if (selected) {
    next.push(reference)
  }
  timelinePresets.value = next.length ? next : undefined
  if (!selected && defaultTimelinePreset.value === reference.name) {
    defaultTimelinePreset.value = undefined
  }
}

const tags = computed(() => {
  const query = search.value.trim().toLocaleLowerCase()
  if (!query) {
    return ENDGE_SFC_RENDERER_TAGS
  }
  return ENDGE_SFC_RENDERER_TAGS.filter((tag) => {
    const terms = [tag, ...(options.value[tag] ?? []).flatMap(entry => [entry.label, selectionKey(entry.reference)])]
    if (tag === 'TimelineChart' && !props.facet) {
      terms.push(t('moduleCatalog.timelineChartPresets'), ...presetOptions.value.flatMap(entry => [entry.label ?? '', presetKey(entry.reference)]))
    }
    return terms.some(value => value.toLocaleLowerCase().includes(query))
  })
})

function currentReference(tag: EndgeSFCRendererTag): WorkspaceRendererReference | undefined {
  if (props.facet) {
    const override = overrides.value?.[tag]
    return override?.op === 'set' ? override.value : undefined
  }
  return model.value?.[tag]
}

function selection(tag: EndgeSFCRendererTag): string {
  if (props.facet) {
    const override = overrides.value?.[tag]
    if (!override) {
      return 'inherit'
    }
    return override.op === 'remove' ? 'adapter' : selectionKey(override.value)
  }
  const reference = model.value?.[tag]
  return reference ? selectionKey(reference) : 'adapter'
}

function findOption(tag: EndgeSFCRendererTag, value: unknown): RendererOption | undefined {
  return options.value[tag]?.find(entry => selectionKey(entry.reference) === value)
}

function selectionLabel(tag: EndgeSFCRendererTag): string {
  const value = selection(tag)
  if (value === 'inherit') {
    return t('moduleCatalog.inheritRenderer')
  }
  if (value === 'adapter') {
    return t('moduleCatalog.adapterRenderer')
  }
  const reference = currentReference(tag)
  return findOption(tag, value)?.label ?? (reference ? legacyLabel(reference) : value)
}

function isUnavailable(tag: EndgeSFCRendererTag): boolean {
  const value = selection(tag)
  return value !== 'adapter' && value !== 'inherit' && !findOption(tag, value)
}

function select(tag: EndgeSFCRendererTag, value: unknown): void {
  const chosen = findOption(tag, value)
  if (props.facet) {
    const next = { ...overrides.value }
    if (value === 'inherit') {
      delete next[tag]
    }
    else if (value === 'adapter') {
      next[tag] = { op: 'remove' }
    }
    else if (chosen) {
      next[tag] = { op: 'set', value: chosen.reference }
    }
    overrides.value = Object.keys(next).length ? next : undefined
    return
  }
  const next = { ...model.value }
  if (value === 'adapter') {
    delete next[tag]
  }
  else {
    if (!chosen) {
      return
    }
    next[tag] = chosen.reference
  }
  model.value = Object.keys(next).length ? next : undefined
}
</script>

<template>
  <section class="space-y-3">
    <h3 class="text-sm font-medium">
      {{ t('moduleCatalog.tagRenderers') }}
    </h3>
    <Input v-model="search" type="search" :aria-label="t('moduleCatalog.searchRenderers')" :placeholder="t('moduleCatalog.searchRenderers')" />
    <p v-if="!Object.keys(options).length && !sharedPresets.length" class="text-sm text-muted-foreground" role="status">
      {{ t('moduleCatalog.noConnectedResources') }}
    </p>
    <div v-if="tags.length" class="divide-y rounded-md border">
      <div v-for="tag in tags" :key="tag" class="grid items-center gap-2 p-2 sm:grid-cols-[minmax(8rem,1fr)_2fr]">
        <div class="min-w-0">
          <code class="text-sm">{{ tag }}</code>
        </div>
        <Select :model-value="selection(tag)" :disabled="disabled" @update:model-value="select(tag, $event)">
          <SelectTrigger :aria-label="tag" class="w-full">
            <SelectValue>{{ selectionLabel(tag) }}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-if="facet" value="inherit">
              {{ t('moduleCatalog.inheritRenderer') }}
            </SelectItem>
            <SelectItem value="adapter">
              {{ t('moduleCatalog.adapterRenderer') }}
            </SelectItem>
            <SelectItem v-if="isUnavailable(tag)" :value="selection(tag)" disabled>
              {{ selectionLabel(tag) }}
            </SelectItem>
            <SelectItem v-for="entry in options[tag] ?? []" :key="selectionKey(entry.reference)" :value="selectionKey(entry.reference)">
              {{ entry.label }}
            </SelectItem>
          </SelectContent>
        </Select>
        <details v-if="tag === 'TimelineChart' && !facet" class="rounded-md bg-muted/40 px-3 py-2 sm:col-span-2">
          <summary class="cursor-pointer text-sm font-medium">
            {{ t('moduleCatalog.timelineChartPresets') }}
          </summary>
          <label v-if="timelinePresets?.length" class="mt-3 grid gap-1 text-sm">
            {{ t('timelineEditor.presets.applicationDefault') }}
            <select
              class="h-8 rounded-md border bg-background px-2"
              :disabled="disabled"
              :value="defaultTimelinePreset ?? ''"
              @change="defaultTimelinePreset = ($event.target as HTMLSelectElement).value || undefined"
            >
              <option value="">{{ t('timelineEditor.standard') }}</option>
              <option v-for="reference in timelinePresets" :key="presetKey(reference)" :value="reference.name">
                {{ presetOptions.find(option => presetKey(option.reference) === presetKey(reference))?.label ?? reference.name }}
              </option>
            </select>
          </label>
          <ul v-if="presetOptions.length" class="mt-2 space-y-1">
            <li v-for="option in presetOptions" :key="presetKey(option.reference)">
              <label class="flex items-start gap-2 rounded-sm p-1 text-sm">
                <Checkbox
                  class="mt-0.5"
                  :disabled="disabled"
                  :model-value="selectedPresetKeys.has(presetKey(option.reference))"
                  @update:model-value="selectPreset(option.reference, $event === true)"
                />
                <span class="min-w-0">
                  <span v-if="option.label" class="break-words">{{ `${option.label} · ` }}</span>
                  <code class="break-all">{{ option.reference.name }}</code>
                  <span class="block break-all text-xs text-muted-foreground">{{ presetKey(option.reference).replace(/^resource:/, '') }}</span>
                </span>
              </label>
            </li>
          </ul>
          <p v-else class="mt-2 text-sm text-muted-foreground">
            {{ t('moduleCatalog.noCatalogTimelinePresets') }}
          </p>
        </details>
      </div>
    </div>
    <p v-else class="text-sm text-muted-foreground" role="status">
      {{ t('moduleCatalog.noRendererMatches') }}
    </p>
  </section>
</template>
