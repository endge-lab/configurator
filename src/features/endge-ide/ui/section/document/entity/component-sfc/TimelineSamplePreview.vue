<script setup lang="ts">
import type { WidgetInstanceComponent } from '@/components/layouts/grid/types'
import { FileJson } from 'lucide-vue-next'
import { markRaw, onScopeDispose, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { createWidgetInstance, destroyWidgetInstance, getWidget, getWidgetInstance, getWidgetInstances, registerWidget, setWidgetInstanceTitle, showWidget, unregisterWidget } from '@/components/layouts/grid/layout'
import { Button } from '@/components/ui/button'
import { SearchableSelect } from '@/features/endge-ide/ui/components/searchable-select'
import TimelineSampleJsonWidget from './TimelineSampleJsonWidget.vue'

const props = defineProps<{
  host?: HTMLElement | null
  sample?: { id: string }
  choices?: { value: string, label: string }[]
  label: string
  jsonLabel: string
  jsonTitle: string
  emptyLabel?: string
  kind?: 'group' | 'selection'
  disabled?: boolean
}>()
const emit = defineEmits<{ select: [id: string] }>()
const { t } = useI18n()
const widgetId = props.kind === 'selection'
  ? 'timeline-preview-selection-json'
  : props.kind === 'group' ? 'timeline-sample-group-json' : 'timeline-sample-task-json'
const instanceId = ref<string>()

watch(() => props.jsonTitle, (title) => {
  if (instanceId.value) {
    setWidgetInstanceTitle(instanceId.value, title)
  }
})
watch(() => instanceId.value && getWidgetInstance(instanceId.value), (instance) => {
  if (!instance) {
    closeJson()
  }
})
onScopeDispose(closeJson)

function closeJson(): void {
  const id = instanceId.value
  if (!id) {
    return
  }
  instanceId.value = undefined
  destroyWidgetInstance(id)
  if (!getWidgetInstances(widgetId).length) {
    unregisterWidget(widgetId)
  }
}

function showJson(): void {
  if (!props.sample) {
    return
  }
  if (instanceId.value && getWidgetInstance(instanceId.value)) {
    showWidget(widgetId)
    return
  }
  if (!getWidget(widgetId)) {
    registerWidget({
      id: widgetId,
      title: props.kind === 'selection'
        ? t('timelineEditor.recipes.selectionJson')
        : props.kind === 'group' ? t('timelineEditor.recipes.sampleGroupJson') : t('timelineEditor.recipes.sampleTaskJson'),
      icon: 'FileJson',
      content: 'component',
      defaultComponent: markRaw(TimelineSampleJsonWidget),
      singleton: true,
      defaultPosition: 'floating',
      allowedPositions: ['floating'],
      floatingConstraints: { minWidth: 280, minHeight: 180, defaultWidth: 440, defaultHeight: 340 },
    })
  }
  const instance: Omit<WidgetInstanceComponent, 'id' | 'definitionId'> = {
    title: props.jsonTitle,
    props: reactive({
      kind: props.kind,
      get sample() {
        return props.sample
      },
    }),
    headerActions: {
      header: [{ id: 'close', icon: 'X', title: t('grid.widget.close'), onClick: closeJson }],
      options: [],
    },
  }
  instanceId.value = createWidgetInstance(widgetId, instance)
}
</script>

<template>
  <Teleport v-if="host !== null" :to="host ?? undefined" :disabled="!host">
    <fieldset :disabled="disabled" class="grid min-w-0 shrink-0 gap-1.5 border-t border-border/70 px-3 py-2">
      <div class="flex min-w-0 flex-wrap items-center gap-2">
        <slot name="before" />
        <div v-if="sample" class="flex min-w-0 grow basis-44 items-center gap-1.5">
          <span v-if="kind === 'selection'" class="text-xs text-muted-foreground">{{ $t('timelineEditor.recipes.previewSelected') }}</span>
          <span v-else class="text-xs text-muted-foreground" aria-hidden="true">{{ $t('timelineEditor.recipes.sample') }}</span>
          <SearchableSelect
            v-if="choices"
            size="compact" class="min-w-0 max-w-60 flex-1"
            :aria-label="label" :model-value="sample.id" :options="choices"
            @update:model-value="value => { if (typeof value === 'string') emit('select', value) }"
          />
          <output v-else class="flex h-7 min-w-0 max-w-60 flex-1 items-center rounded-md border border-input bg-background px-2 text-xs text-foreground">
            <span class="truncate">{{ label }}</span>
          </output>
          <Button
            type="button" size="icon" variant="outline" class="size-7 shrink-0 text-muted-foreground"
            :aria-label="jsonLabel" :data-tooltip="jsonLabel" @click="showJson"
          >
            <FileJson class="size-3.5" aria-hidden="true" />
          </Button>
        </div>
        <p v-else-if="emptyLabel" class="text-xs text-muted-foreground">
          {{ emptyLabel }}
        </p>
      </div>
      <slot />
    </fieldset>
  </Teleport>
</template>
