<script setup lang="ts">
import type { TimelineTooltipArea, TimelineTooltipDefinition, TimelineTooltipLayoutVariant } from '@endge/core'
import type { TimelineRecipeChartPreview } from '@endge/ui-vue'
import type { WidgetInstanceComponent } from '@/components/layouts/grid/types'
import { TIMELINE_TOOLTIP_AREAS, timelineTooltipRecipe } from '@endge/core'
import { prepareTimelineTooltips } from '@endge/ui-vue'
import { FileJson, Pin, PinOff } from 'lucide-vue-next'
import { computed, markRaw, onScopeDispose, reactive, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { createWidgetInstance, destroyWidgetInstance, getWidget, getWidgetInstance, registerWidget, showWidget, unregisterWidget } from '@/components/layouts/grid/layout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SearchableSelect } from '@/features/endge-ide/ui/components/searchable-select'
import TimelineRecipeExpressionInput from './TimelineRecipeExpressionInput.vue'
import TimelineSampleJsonWidget from './TimelineSampleJsonWidget.vue'
import TimelineSelectField from './TimelineSelectField.vue'
import TimelineSettingsGroup from './TimelineSettingsGroup.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'
import TimelineSettingsSection from './TimelineSettingsSection.vue'
import TimelineTooltipAppearanceFields from './TimelineTooltipAppearanceFields.vue'
import TimelineTooltipLayout from './TimelineTooltipLayout.vue'

const props = defineProps<{
  definition: TimelineTooltipDefinition
  when: string
  area: TimelineTooltipArea
  variantId?: string | null
  previews: readonly TimelineRecipeChartPreview[]
  previewSampleHost: HTMLElement | null
  propNames: readonly string[]
  commit: (value: TimelineTooltipDefinition) => boolean
}>()
const emit = defineEmits<{ when: [value: string], area: [value: TimelineTooltipArea] }>()
const pinned = defineModel<boolean>('pinned', { required: true })
const { t } = useI18n()
const areaOptions = computed(() => [
  { value: 'task', label: t('timelineEditor.tooltips.areas.task') },
  { value: 'task-group', label: t('timelineEditor.tooltips.areas.taskGroup') },
  { value: 'background', label: t('timelineEditor.tooltips.areas.background') },
  { value: 'group', label: t('timelineEditor.tooltips.areas.group') },
  { value: 'group-header', label: t('timelineEditor.tooltips.areas.groupHeader') },
  { value: 'time-scale', label: t('timelineEditor.tooltips.areas.timeScale') },
  { value: 'chart', label: t('timelineEditor.tooltips.areas.chart') },
  { value: 'ungrouped', label: t('timelineEditor.tooltips.areas.ungrouped') },
  { value: 'point', label: t('timelineEditor.tooltips.areas.point') },
  { value: 'link', label: t('timelineEditor.tooltips.areas.link') },
  { value: 'scrollbar', label: t('timelineEditor.tooltips.areas.scrollbar') },
])
const chartKey = ref('')
const sampleId = ref('')
const chart = computed(() => props.previews.find(item => item.chartKey === chartKey.value) ?? props.previews[0])
const tasks = computed(() => chart.value?.data.tasks ?? [])
const sample = computed(() => tasks.value.find(task => task.id === sampleId.value) ?? tasks.value[0])
const sampleGroup = computed(() => chart.value?.data.groups?.find(group => group.id === sample.value?.groupId))
const choices = computed(() => tasks.value.map(task => ({ value: task.id, label: String(('title' in task ? task.title : undefined) ?? task.id) })))
const bindings = computed(() => ({
  ...chart.value?.expressionBindings,
  $task: sample.value,
  $group: sampleGroup.value,
  $timeline: { ...(chart.value?.expressionBindings?.$timeline as object | undefined), pointer: { area: props.area, taskId: sample.value?.id ?? null, groupId: sampleGroup.value?.id ?? null }, selection: { taskIds: [], task: null } },
  $value: null,
}))
const draftWhen = ref(props.when)
watch(() => props.when, (when) => {
  draftWhen.value = when
})
const prepared = computed(() => {
  const context = chart.value?.expressionContext
  const rule = { ...props.definition, id: 'sample', when: props.when }
  return prepareTimelineTooltips({ rules: [rule] }, [...props.propNames], Object.keys(context?.locals ?? {}))
})
const taskArea = computed(() => props.area === 'task' || props.area === 'task-group')
function evaluate(source: string) {
  return prepared.value.evaluate(
    source,
    chart.value?.expressionContext,
    taskArea.value ? sample.value ?? null : null,
    sampleGroup.value,
    bindings.value.$timeline,
  )
}
const matches = computed(() => taskArea.value && props.when && sample.value ? Boolean(evaluate(props.when)) : undefined)

function changeArea(value: string): void {
  if (TIMELINE_TOOLTIP_AREAS.includes(value as TimelineTooltipArea)) {
    pinned.value = false
    emit('area', value as TimelineTooltipArea)
  }
}

function commitWhen(): void {
  draftWhen.value = draftWhen.value.trim() || 'false'
  emit('when', draftWhen.value)
}
const variants = computed(() => props.definition.variants ?? [])
const activeVariant = computed(() => variants.value.find(variant => variant.id === props.variantId))
const editorContent = computed(() => activeVariant.value?.content ?? timelineTooltipRecipe(props.definition.content))
const previewDefinition = computed(() => ({
  ...props.definition,
  variants: undefined,
  content: activeVariant.value?.content ?? props.definition.content,
}))
const variantWhen = ref('')
watch([() => props.variantId, () => activeVariant.value?.when], ([, when]) => {
  variantWhen.value = when ?? ''
}, { immediate: true })

function updateVariant(id: string, patch: Partial<TimelineTooltipLayoutVariant>): boolean {
  const saved = set({ variants: variants.value.map(variant => variant.id === id ? { ...variant, ...patch } : variant) })
  if (!saved) {
    variantWhen.value = activeVariant.value?.when ?? ''
  }
  return saved
}

const variantMatches = computed(() => {
  if (!taskArea.value || !activeVariant.value || !sample.value) {
    return undefined
  }
  const when = activeVariant.value.when
  return Boolean(when && evaluate(when) === true)
})
const task = computed(() => sample.value ?? { startTime: 0, endTime: 1 })
const idPrefix = useId()
const widgetId = `timeline-tooltip-task-json-${idPrefix}`
let widgetInstance: string | undefined
let activePin: { chart: TimelineRecipeChartPreview, id: string, chartKey: string } | undefined

watch([chart, sample, previewDefinition, pinned, () => props.previewSampleHost], ([preview, task, definition, pin, host]) => {
  const next = pin && taskArea.value && host && preview && task ? { chart: preview, id: task.id, chartKey: preview.chartKey } : undefined
  if (activePin && (!next || activePin.chartKey !== next?.chartKey)) {
    activePin.chart.unpinTooltip?.()
  }
  const focus = !activePin || activePin.id !== next?.id || activePin.chartKey !== next?.chartKey
  activePin = next
  if (next) {
    next.chart.pinTooltip?.(next.id, definition, focus)
  }
}, { immediate: true, flush: 'post' })

onScopeDispose(() => {
  activePin?.chart.unpinTooltip?.()
  closeSampleTask()
})

function closeSampleTask(): void {
  if (widgetInstance) {
    destroyWidgetInstance(widgetInstance)
    widgetInstance = undefined
  }
  if (getWidget(widgetId)) {
    unregisterWidget(widgetId)
  }
}

function showSampleTask(): void {
  if (!sample.value) {
    return
  }
  if (widgetInstance && getWidgetInstance(widgetInstance)) {
    showWidget(widgetId)
    return
  }
  if (!getWidget(widgetId)) {
    registerWidget({
      id: widgetId,
      title: t('timelineEditor.recipes.sampleTaskJson'),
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
    title: t('timelineEditor.recipes.sampleTaskJson'),
    props: reactive({ get sample() { return sample.value } }),
    headerActions: { header: [{ id: 'close', icon: 'X', title: t('grid.widget.close'), onClick: closeSampleTask }], options: [] },
  }
  widgetInstance = createWidgetInstance(widgetId, instance)
}

function set(patch: Partial<TimelineTooltipDefinition>): boolean {
  return props.commit({ ...props.definition, ...patch })
}

function selectSample(value: unknown): void {
  if (typeof value === 'string') {
    sampleId.value = value
  }
}
</script>

<template>
  <TimelineSettingsSection>
    <TimelineSettingsGroup v-if="variantId === undefined" :title="t('documentMetadata.general')">
      <TimelineSettingsRow :label="t('timelineEditor.tooltips.name')" :for="`${idPrefix}-name`">
        <Input
          :id="`${idPrefix}-name`" :model-value="definition.name"
          class="h-8 w-full min-w-0 text-sm font-normal @md/settings:w-56"
          @change="set({ name: ($event.target as HTMLInputElement).value.trim() || definition.name })"
        />
      </TimelineSettingsRow>
      <TimelineSettingsRow :label="t('timelineEditor.tooltips.area')">
        <TimelineSelectField :model-value="area" :options="areaOptions" :label="t('timelineEditor.tooltips.area')" @update:model-value="changeArea" />
      </TimelineSettingsRow>
      <TimelineSettingsRow stacked :label="t('timelineEditor.tooltips.when')">
        <TimelineRecipeExpressionInput
          v-model="draftWhen" :bindings="bindings" :label="t('timelineEditor.tooltips.when')" scope="timeline-tooltip"
          :description="t('timelineEditor.tooltips.whenHint')"
          @commit="commitWhen"
        />
      </TimelineSettingsRow>
    </TimelineSettingsGroup>

    <TimelineSettingsGroup v-if="variantId === undefined && variants.length" :title="t('timelineEditor.tooltips.appearance')">
      <TimelineTooltipAppearanceFields :definition="definition" :bindings="bindings" :evaluate="evaluate" :commit="set" />
    </TimelineSettingsGroup>
    <section
      v-else :key="variantId === undefined ? 'single' : variantId === null ? 'base' : `variant:${variantId}`"
      class="grid min-w-0 gap-2" :class="{ 'rounded-lg border border-border/70 bg-muted/30 p-2.5': variantId !== undefined }"
    >
      <div v-if="variantId === null">
        <h3 class="text-sm font-semibold">
          {{ t('timelineEditor.recipes.baseVariant') }}
        </h3>
        <p class="text-xs text-muted-foreground">
          {{ t('timelineEditor.recipes.baseLayoutHint') }}
        </p>
      </div>
      <template v-else-if="activeVariant">
        <Input
          :model-value="activeVariant.name" :aria-label="t('timelineEditor.recipes.layoutVariantName')"
          class="h-7 w-52 max-w-full border-transparent bg-transparent px-1 text-sm font-semibold shadow-none hover:border-border"
          @change="updateVariant(activeVariant.id, { name: ($event.target as HTMLInputElement).value.trim() || activeVariant.name })"
        />
        <TimelineSettingsRow stacked :label="t('timelineEditor.recipes.layoutVariantCondition')">
          <TimelineRecipeExpressionInput
            v-model="variantWhen" :bindings="bindings" :label="t('timelineEditor.recipes.layoutVariantCondition')" scope="timeline-tooltip"
            :placeholder="t('timelineEditor.recipes.optionalCondition')"
            @commit="updateVariant(activeVariant.id, { when: variantWhen.trim() || undefined })"
          />
        </TimelineSettingsRow>
      </template>
      <TimelineTooltipLayout
        :definition="definition" :content="editorContent" :task="task" :bindings="bindings"
        :evaluate="evaluate" :settings="set"
        :commit="content => activeVariant ? updateVariant(activeVariant.id, { content }) : set({ content })"
      />
    </section>
  </TimelineSettingsSection>

  <Teleport v-if="previewSampleHost && taskArea" :to="previewSampleHost">
    <div class="grid min-w-0 gap-1.5 border-t border-border/70 px-3 py-2">
      <div v-if="sample" class="flex min-w-0 flex-wrap items-center gap-2">
        <div v-if="previews.length > 1" class="w-28 max-w-full shrink-0">
          <SearchableSelect
            size="compact" :aria-label="t('timelineEditor.chart')" :model-value="chart?.chartKey"
            :options="previews.map(preview => ({ value: preview.chartKey, label: preview.chartKey }))"
            @update:model-value="value => { if (typeof value === 'string') chartKey = value }"
          />
        </div>
        <div class="flex min-w-0 grow basis-44 items-center gap-1.5">
          <div class="min-w-0 flex-1">
            <SearchableSelect size="compact" :aria-label="t('timelineEditor.recipes.sampleTask')" :model-value="sample.id" :options="choices" @update:model-value="selectSample" />
          </div>
          <Button type="button" size="icon-sm" variant="outline" :aria-label="t('timelineEditor.recipes.showSampleTaskJson')" :data-tooltip="t('timelineEditor.recipes.showSampleTaskJson')" @click="showSampleTask">
            <FileJson class="size-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button" size="icon-sm" :variant="pinned ? 'secondary' : 'outline'"
            :aria-label="pinned ? t('timelineEditor.tooltips.unpin') : t('timelineEditor.tooltips.pin')"
            :data-tooltip="pinned ? t('timelineEditor.tooltips.unpin') : t('timelineEditor.tooltips.pin')"
            @click="pinned = !pinned"
          >
            <component :is="pinned ? PinOff : Pin" class="size-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
      <p v-else class="text-xs text-muted-foreground">
        {{ t('timelineEditor.recipes.noExamples') }}
      </p>
      <p v-if="variantMatches !== undefined || matches !== undefined" class="text-xs text-muted-foreground">
        {{ variantMatches !== undefined
          ? (variantMatches ? t('timelineEditor.tooltips.variantMatches') : t('timelineEditor.tooltips.variantNoMatch'))
          : (matches ? t('timelineEditor.tooltips.matches') : t('timelineEditor.tooltips.noMatch')) }}
      </p>
    </div>
  </Teleport>
</template>
