<script setup lang="ts">
import type { TimelinePresetDefinition } from '@endge/core'
import type { CatalogModuleDetail } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'
import { isModuleReference, isTimelinePresetName } from '@endge/core'
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'
import { createTimelinePresetArchive } from '@/features/endge-ide/services/timeline-preset-archive'

const props = defineProps<{
  configuration: Omit<TimelinePresetDefinition, 'name'>
}>()
const emit = defineEmits<{ close: [], saved: [reference: string] }>()
const { t } = useI18n()
const catalog = EndgeIDE.moduleCatalog
const entries = catalog.state
const selected = ref('')
const identity = ref('')
const moduleName = ref('')
const version = ref('1.0.0')
const baseVersion = ref('')
const preset = ref('')
const label = ref('')
const detail = shallowRef<CatalogModuleDetail>()
const busy = ref(false)
const error = ref('')
const moduleIdentity = computed(() => selected.value || identity.value.trim())
const name = computed(() => preset.value.trim())
const canSubmit = computed(() => !busy.value && isModuleReference(moduleIdentity.value, version.value.trim())
  && isTimelinePresetName(name.value) && baseVersion.value !== version.value.trim()
  && (selected.value ? Boolean(baseVersion.value) : Boolean(moduleName.value.trim())))

onMounted(() => void catalog.refresh())
watch(selected, async (identity, _previous, onCleanup) => {
  detail.value = undefined
  baseVersion.value = ''
  version.value = identity ? '' : '1.0.0'
  error.value = ''
  if (!identity) {
    return
  }
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  try {
    const module = await catalog.transport.detail(identity, controller.signal)
    if (!controller.signal.aborted) {
      detail.value = module
      baseVersion.value = module.versions[0]?.version ?? ''
    }
  }
  catch (cause) {
    if (!controller.signal.aborted) {
      error.value = cause instanceof Error ? cause.message : String(cause)
    }
  }
})

async function save(): Promise<void> {
  if (!canSubmit.value) {
    return
  }
  const next = version.value.trim()
  const target = moduleIdentity.value
  const base = baseVersion.value || undefined
  busy.value = true
  error.value = ''
  try {
    const archive = await createTimelinePresetArchive(catalog.transport, {
      identity: target,
      version: next,
      baseVersion: base,
      label: label.value.trim(),
      definition: { ...props.configuration, name: name.value },
    })
    if (base) {
      await catalog.transport.publish(target, archive)
      void catalog.refresh()
    }
    else {
      await catalog.create({ identity: target, name: moduleName.value.trim(), description: '' }, archive)
    }
    emit('saved', `${target}@${next}`)
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause)
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <Dialog :open="true" @update:open="value => !value && !busy && emit('close')">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{{ t('timelineEditor.presets.save') }}</DialogTitle>
        <DialogDescription>{{ t('timelineEditor.presets.publishDescription') }}</DialogDescription>
      </DialogHeader>
      <form class="grid gap-3" @submit.prevent="save">
        <label class="grid gap-1 text-sm">
          {{ t('timelineEditor.presets.module') }}
          <select v-model="selected" class="h-9 rounded-md border bg-background px-2">
            <option value="">{{ t('moduleCatalog.create') }}</option>
            <option v-for="entry in entries.entries" :key="entry.identity" :value="entry.identity">{{ `${entry.name} · ${entry.identity}` }}</option>
          </select>
        </label>
        <label v-if="selected" class="grid gap-1 text-sm">
          {{ t('timelineEditor.presets.baseVersion') }}
          <select v-model="baseVersion" class="h-9 rounded-md border bg-background px-2" required>
            <option v-for="entry in detail?.versions ?? []" :key="entry.version" :value="entry.version">{{ entry.version }}</option>
          </select>
        </label>
        <template v-else>
          <label class="grid gap-1 text-sm">
            {{ t('timelineEditor.presets.moduleIdentity') }}
            <Input v-model="identity" required maxlength="128" />
          </label>
          <label class="grid gap-1 text-sm">
            {{ t('timelineEditor.presets.moduleName') }}
            <Input v-model="moduleName" required maxlength="160" />
          </label>
        </template>
        <label class="grid gap-1 text-sm">
          {{ t('timelineEditor.presets.presetIdentity') }}
          <Input v-model="preset" required maxlength="128" />
        </label>
        <label class="grid gap-1 text-sm">
          {{ t('timelineEditor.presets.presetName') }}
          <Input v-model="label" maxlength="160" />
        </label>
        <label class="grid gap-1 text-sm">
          {{ t('moduleCatalog.version') }}
          <Input v-model="version" required maxlength="128" />
        </label>
        <p v-if="error || entries.status === 'error'" class="text-sm text-destructive" role="alert">
          {{ error || (entries.status === 'error' ? entries.message : '') }}
        </p>
        <div class="flex justify-end gap-2">
          <Button type="button" variant="outline" :disabled="busy" @click="emit('close')">
            {{ t('moduleCatalog.cancel') }}
          </Button>
          <Button type="submit" :disabled="!canSubmit">
            {{ t('moduleCatalog.upload') }}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
</template>
