<script setup lang="ts">
import type { TimelineAppearanceOutline, TimelineInteractionAppearance } from '@endge/core'
import type { CSSProperties } from 'vue'
import { Layers, MousePointer2, Move, RectangleHorizontal, Scan, Settings2, Square } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ColorOpacityPicker from '@/components/ui/color-opacity-picker/ColorOpacityPicker.vue'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useTimelinePresetOwner } from './timeline-preset-settings'
import TimelineDragAppearanceEditor from './TimelineDragAppearanceEditor.vue'
import TimelineInteractionPreview from './TimelineInteractionPreview.vue'
import TimelineInteractionTool from './TimelineInteractionTool.vue'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineOutlineEditor from './TimelineOutlineEditor.vue'
import TimelineSegmented from './TimelineSegmented.vue'
import TimelineSelectField from './TimelineSelectField.vue'
import TimelineSelectionAppearanceEditor from './TimelineSelectionAppearanceEditor.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'

type Mode = 'inherit' | 'off' | 'custom'

const props = defineProps<{
  local?: TimelineInteractionAppearance
  inherited?: TimelineInteractionAppearance
  optionsPreview?: 'shadow' | 'task'
  bindings: Readonly<Record<string, unknown>>
}>()
const emit = defineEmits<{ change: [value?: TimelineInteractionAppearance] }>()
const outlineDefaults: TimelineAppearanceOutline = { color: '#2563eb', width: 1.5 }
const groupDefaults = { source: 'labels', target: 'labels', fill: '#60a5fa', opacity: 0.15 } as const
const shadowDefaults = { fill: '#3b82f6', opacity: 0.35, radius: 3, outline: { color: '#2563eb', width: 2, radius: 3 } }
const { t } = useI18n()
const owner = useTimelinePresetOwner()
const editorMode = ref('group')
const modes = computed(() => [
  { value: 'group', label: t('timelineEditor.appearance.group'), icon: Layers },
  { value: 'task', label: t('timelineEditor.appearance.taskGroup'), icon: RectangleHorizontal },
  { value: 'drag', label: t('timelineEditor.appearance.dragGroup'), icon: Move },
  { value: 'handles', label: t('timelineEditor.appearance.dragAppearance'), icon: MousePointer2 },
])
const colorSwatches = ['#ffffff', '#334155', '#60a5fa', '#2563eb', '#14b8a6', '#22c55e', '#f59e0b', '#ef4444'] as const
const toolbarClass = 'flex min-h-10 min-w-0 flex-wrap items-center gap-1 rounded-md border bg-background p-1'
const modeOptions = computed(() => [
  { value: 'inherit' as Mode, label: t('timelineEditor.default') },
  { value: 'off' as Mode, label: t('timelineEditor.appearance.off') },
  { value: 'custom' as Mode, label: t('timelineEditor.appearance.custom') },
])
const sources = computed(() => [
  { value: 'labels', label: t('timelineEditor.appearance.sourceLabels') },
  { value: 'tasks', label: t('timelineEditor.appearance.sourceTasks') },
  { value: 'row', label: t('timelineEditor.appearance.sourceRow') },
])
const targets = computed(() => [
  { value: 'labels', label: t('timelineEditor.appearance.targetLabels') },
  { value: 'chart', label: t('timelineEditor.appearance.targetChart') },
  { value: 'row', label: t('timelineEditor.appearance.targetRow') },
])
const dragOptions = computed(() => [
  { value: 'shadow', label: t('timelineEditor.appearance.shadow') },
  { value: 'task', label: t('timelineEditor.appearance.task') },
])
const dragMode = computed(() => (owner('options.tasks.dragPreview') ? props.optionsPreview : props.local?.dragPreview) ?? props.inherited?.dragPreview ?? props.optionsPreview ?? 'shadow')
const groupAppearance = computed(() => props.local?.groupHover ?? props.inherited?.groupHover)
const group = computed<Exclude<TimelineInteractionAppearance['groupHover'], false | undefined>>(() => groupAppearance.value || groupDefaults)
const shadow = computed(() => props.local?.dragShadow ?? props.inherited?.dragShadow)
const hover = computed(() => props.local?.taskHover ?? props.inherited?.taskHover)
const origin = computed(() => props.local?.dragOrigin ?? props.inherited?.dragOrigin)
const sampleSelection = computed(() => props.local?.selection ?? props.inherited?.selection ?? {})
const sampleShadow = computed(() => shadow.value ?? shadowDefaults)
const sampleOrigin = computed(() => origin.value ?? { ...outlineDefaults, dash: [4, 3] as [number, number] })

function outlineStyle(value: TimelineAppearanceOutline, offset = 0): CSSProperties {
  return {
    borderColor: value.color ?? outlineDefaults.color,
    borderWidth: `${value.width ?? outlineDefaults.width}px`,
    borderStyle: value.dash ? 'dashed' : 'solid',
    borderRadius: `${value.radius ?? 0}px`,
    inset: `${-offset}px`,
  }
}

const selectionStyle = computed(() => {
  const selection = sampleSelection.value
  if (!selection) {
    return undefined
  }
  const offset = selection.offset ?? 2
  return {
    ...outlineStyle({
      color: selection.color ?? '#0085ff',
      width: selection.width ?? 2,
      radius: typeof selection.radius === 'number' ? selection.radius : 2 + offset,
    }, offset),
    minWidth: `${selection.minVisibleWidth ?? 8}px`,
  }
})

function mode(value: unknown): Mode {
  return value === undefined ? 'inherit' : value === false ? 'off' : 'custom'
}
function set<K extends keyof TimelineInteractionAppearance>(key: K, value: TimelineInteractionAppearance[K]) {
  const next = { ...props.local }
  if (value === undefined) {
    delete next[key]
  }
  else { next[key] = value }
  emit('change', Object.keys(next).length ? next : undefined)
}
function setMode<K extends 'taskHover' | 'dragShadow' | 'dragOrigin'>(key: K, value: Mode, defaults: Exclude<TimelineInteractionAppearance[K], false | undefined>) {
  const inherited = props.inherited?.[key]
  set(key, (value === 'custom' ? inherited || defaults : value === 'off' ? false : undefined) as TimelineInteractionAppearance[K])
}
</script>

<template>
  <TooltipProvider disable-hoverable-content>
    <Tabs v-model="editorMode" class="min-w-0">
      <TabsList :aria-label="t('timelineEditor.navigation.interactions')" class="max-w-full justify-start overflow-x-auto">
        <TabsTrigger
          v-for="item in modes" :key="item.value" :value="item.value"
          class="flex-none gap-1.5 px-2 text-xs data-[state=active]:bg-primary/10 data-[state=active]:text-primary"
        >
          <component :is="item.icon" class="size-3.5 shrink-0" aria-hidden="true" />
          {{ item.label }}
        </TabsTrigger>
      </TabsList>
      <TabsContent :value="editorMode" class="min-w-0">
        <div v-if="editorMode === 'handles'" class="min-w-0">
          <TimelineDragAppearanceEditor
            :local="local?.dragAppearance" :inherited="inherited?.dragAppearance" :bindings="bindings"
            @change="set('dragAppearance', $event)"
          />
        </div>
        <div v-else class="grid min-w-0 gap-2 rounded-lg border bg-muted/30 p-2">
          <div :class="toolbarClass">
            <template v-if="editorMode === 'group'">
              <TimelineSelectField
                toolbar open-above :model-value="group.source ?? 'labels'" :options="sources" :label="t('timelineEditor.appearance.hoverSourceShort')"
                :disabled="Boolean(owner('interactionAppearance.groupHover.source'))"
                @update:model-value="set('groupHover', { ...group, source: $event as typeof group.source })"
              >
                <template #trigger>
                  <MousePointer2 class="size-4" aria-hidden="true" />
                  <span>{{ t('timelineEditor.appearance.hoverSourceShort') }}</span>
                </template>
              </TimelineSelectField>
              <TimelineSelectField
                toolbar open-above :model-value="group.target ?? 'row'" :options="targets" :label="t('timelineEditor.appearance.hoverTargetShort')"
                :disabled="Boolean(owner('interactionAppearance.groupHover.target'))"
                @update:model-value="set('groupHover', { ...group, target: $event as typeof group.target })"
              >
                <template #trigger>
                  <Scan class="size-4" aria-hidden="true" />
                  <span>{{ t('timelineEditor.appearance.hoverTargetShort') }}</span>
                </template>
              </TimelineSelectField>
              <ColorOpacityPicker
                open-above :swatches="colorSwatches" :color="group.fill ?? groupDefaults.fill" :opacity="group.opacity"
                :label="t('timelineEditor.appearance.fill')"
                :disabled="Boolean(owner('interactionAppearance.groupHover.fill') ?? owner('interactionAppearance.groupHover.opacity'))"
                @color="set('groupHover', { ...group, fill: $event })"
                @opacity="set('groupHover', { ...group, opacity: $event })"
              >
                <template #swatch>
                  <span v-if="group.fill" class="absolute inset-0" :style="{ backgroundColor: group.fill }" />
                </template>
                <template #footer>
                  <div class="flex items-center justify-between gap-2 border-t pt-2 text-xs">
                    {{ t('timelineEditor.appearance.fill') }}
                    <Switch
                      :checked="Boolean(group.fill)" :aria-label="t('timelineEditor.appearance.fill')"
                      @update:checked="set('groupHover', { ...group, fill: $event ? groupDefaults.fill : undefined })"
                    />
                  </div>
                </template>
              </ColorOpacityPicker>
              <ColorOpacityPicker
                v-if="group.target !== 'chart'" open-above hide-opacity :swatches="colorSwatches"
                :color="group.color ?? '#334155'" :label="t('timelineEditor.appearance.color')"
                :disabled="Boolean(owner('interactionAppearance.groupHover.color'))"
                @color="set('groupHover', { ...group, color: $event })"
              />
              <TimelineInteractionTool :label="t('timelineEditor.appearance.outline')" :icon="Square">
                <TimelineSettingsRow preset-path="interactionAppearance.groupHover.outline" :label="$t('timelineEditor.appearance.outline')">
                  <Switch
                    :checked="Boolean(group.outline)" :aria-label="$t('timelineEditor.appearance.outline')"
                    @update:checked="set('groupHover', { ...group, outline: $event ? outlineDefaults : undefined })"
                  />
                </TimelineSettingsRow>
                <TimelineOutlineEditor
                  v-if="group.outline" preset-path="interactionAppearance.groupHover.outline"
                  :value="group.outline" @change="set('groupHover', { ...group, outline: { ...group.outline, ...$event } })"
                />
              </TimelineInteractionTool>
            </template>

            <template v-else-if="editorMode === 'task'">
              <TimelineInteractionTool :label="t('timelineEditor.appearance.taskHover')" :icon="MousePointer2" text>
                <TimelineSettingsRow preset-path="interactionAppearance.taskHover" :label="$t('timelineEditor.appearance.taskHover')">
                  <TimelineSegmented
                    :model-value="mode(local?.taskHover)" :options="modeOptions" :label="$t('timelineEditor.appearance.taskHover')"
                    @update:model-value="setMode('taskHover', $event, outlineDefaults)"
                  />
                </TimelineSettingsRow>
                <TimelineOutlineEditor v-if="hover" preset-path="interactionAppearance.taskHover" :value="hover" @change="set('taskHover', { ...hover, ...$event })" />
              </TimelineInteractionTool>
              <TimelineInteractionTool :label="t('timelineEditor.appearance.selection')" :icon="Scan" text>
                <TimelineSelectionAppearanceEditor
                  preset-path="interactionAppearance.selection" :value="local?.selection" :inherited="inherited?.selection"
                  @change="set('selection', $event)"
                />
              </TimelineInteractionTool>
            </template>

            <template v-else>
              <TimelineSelectField
                toolbar open-above :model-value="dragMode" :options="dragOptions" :label="t('timelineEditor.appearance.dragPreview')"
                :disabled="Boolean(owner('options.tasks.dragPreview') ?? owner('interactionAppearance.dragPreview'))"
                @update:model-value="set('dragPreview', $event as TimelineInteractionAppearance['dragPreview'])"
              >
                <template #trigger>
                  <Move class="size-4" aria-hidden="true" />
                  <span>{{ t('timelineEditor.appearance.dragPreview') }}</span>
                </template>
              </TimelineSelectField>
              <template v-if="dragMode === 'shadow'">
                <TimelineSelectField
                  toolbar open-above :model-value="mode(shadow)" :options="modeOptions" :label="t('timelineEditor.appearance.shadow')"
                  :disabled="Boolean(owner('interactionAppearance.dragShadow'))"
                  @update:model-value="setMode('dragShadow', $event as Mode, shadowDefaults)"
                >
                  <template #trigger>
                    <Settings2 class="size-4" aria-hidden="true" />
                  </template>
                </TimelineSelectField>
                <template v-if="shadow">
                  <ColorOpacityPicker
                    open-above :swatches="colorSwatches" :color="shadow.fill ?? shadowDefaults.fill" :opacity="shadow.opacity"
                    :label="t('timelineEditor.appearance.fill')"
                    :disabled="Boolean(owner('interactionAppearance.dragShadow.fill') ?? owner('interactionAppearance.dragShadow.opacity'))"
                    @color="set('dragShadow', { ...shadow, fill: $event })"
                    @opacity="set('dragShadow', { ...shadow, opacity: $event })"
                  />
                  <TimelineNumberField
                    class="w-22 @md/settings:w-22" unit="px" min="0" :label="t('timelineEditor.appearance.radius')"
                    :model-value="shadow.radius ?? 0" :disabled="Boolean(owner('interactionAppearance.dragShadow.radius'))"
                    :data-tooltip="t('timelineEditor.appearance.radiusLabel')"
                    @commit="set('dragShadow', { ...shadow, radius: Math.max(0, $event ?? 0) })"
                  />
                  <TimelineInteractionTool :label="t('timelineEditor.appearance.outline')" :icon="Square">
                    <TimelineSettingsRow preset-path="interactionAppearance.dragShadow.outline" :label="$t('timelineEditor.appearance.outline')">
                      <Switch
                        :checked="Boolean(shadow.outline)" :aria-label="$t('timelineEditor.appearance.outline')"
                        @update:checked="set('dragShadow', { ...shadow, outline: $event ? outlineDefaults : false })"
                      />
                    </TimelineSettingsRow>
                    <TimelineOutlineEditor v-if="shadow.outline" preset-path="interactionAppearance.dragShadow.outline" :value="shadow.outline" @change="set('dragShadow', { ...shadow, outline: { ...shadow.outline, ...$event } })" />
                  </TimelineInteractionTool>
                </template>
              </template>
              <TimelineInteractionTool v-else :label="t('timelineEditor.appearance.dragOrigin')" :icon="Scan">
                <TimelineSettingsRow preset-path="interactionAppearance.dragOrigin" :label="$t('timelineEditor.appearance.dragOrigin')">
                  <TimelineSegmented
                    :model-value="mode(local?.dragOrigin)" :options="modeOptions" :label="$t('timelineEditor.appearance.dragOrigin')"
                    @update:model-value="setMode('dragOrigin', $event, { ...outlineDefaults, dash: [4, 3] })"
                  />
                </TimelineSettingsRow>
                <TimelineOutlineEditor v-if="origin" preset-path="interactionAppearance.dragOrigin" :value="origin" @change="set('dragOrigin', { ...origin, ...$event })" />
              </TimelineInteractionTool>
            </template>
          </div>

          <TimelineInteractionPreview
            :label="t('timelineEditor.appearance.previewChart')"
            :group="editorMode === 'group' && groupAppearance !== false ? group : undefined"
          >
            <template #task="{ row, color }">
              <div v-if="editorMode === 'drag' && dragMode === 'task' && row === 1" class="relative h-full">
                <div v-if="sampleOrigin" class="absolute" :style="outlineStyle(sampleOrigin)" />
              </div>
              <div v-else class="relative h-full rounded-sm border border-foreground/10" :class="color">
                <div
                  v-if="editorMode === 'task' && row === 0 && hover"
                  class="pointer-events-none absolute" :style="outlineStyle(hover)"
                />
                <div
                  v-if="editorMode === 'task' && row === 1 && selectionStyle"
                  class="pointer-events-none absolute" :style="selectionStyle"
                />
              </div>
            </template>
            <template v-if="editorMode === 'drag'" #destination>
              <div class="absolute top-1/2 left-[41%] h-7 w-[52%] -translate-y-1/2">
                <div v-if="dragMode === 'task'" class="h-full rounded-sm bg-blue-600" />
                <template v-else-if="sampleShadow">
                  <div
                    v-if="sampleShadow.fill" class="absolute inset-0"
                    :style="{ background: sampleShadow.fill, opacity: sampleShadow.opacity, borderRadius: `${sampleShadow.radius ?? 0}px` }"
                  />
                  <div v-if="sampleShadow.outline" class="absolute" :style="outlineStyle(sampleShadow.outline)" />
                </template>
              </div>
            </template>
          </TimelineInteractionPreview>
        </div>
      </TabsContent>
    </Tabs>
  </TooltipProvider>
</template>
