<script setup lang="ts">
import type { TimelineDragAppearanceSet, TimelineDragAppearanceSettings, TimelineDragCursor, TimelineDragHandle } from '@endge/core'
import type { Component } from 'vue'
import { defaultTimelineDragAppearance, timelineDragCursors, timelineRecipeIconSvg } from '@endge/core'
import { ArrowDown, ArrowDownLeft, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUp, ArrowUpLeft, ArrowUpRight, Ban, Crosshair, EyeOff, GripVertical, Hand, HandGrab, ImageIcon, Layers, MousePointer2, Move, MoveDiagonal, MoveDiagonal2, MoveHorizontal, MoveVertical, Plus, TextCursor, Trash2 } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import LucideAppearancePicker from '@/features/endge-ide/ui/components/LucideAppearancePicker.vue'
import { useTimelinePresetOwner } from './timeline-preset-settings'
import { readTimelineLucideShapes } from './timeline-recipe-appearance'
import TimelineColorField from './TimelineColorField.vue'
import TimelineInteractionPreview from './TimelineInteractionPreview.vue'
import TimelineInteractionTool from './TimelineInteractionTool.vue'
import TimelineRecipeExpressionInput from './TimelineRecipeExpressionInput.vue'
import TimelineSelectField from './TimelineSelectField.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'

const props = defineProps<{
  local?: TimelineDragAppearanceSettings
  inherited?: TimelineDragAppearanceSettings
  bindings: Readonly<Record<string, unknown>>
}>()
const emit = defineEmits<{ change: [value?: TimelineDragAppearanceSettings] }>()
const { t } = useI18n()
const owner = useTimelinePresetOwner()
const scope = 'interactionAppearance.dragAppearance'
const ruleOwner = computed(() => owner(`${scope}.rules`))
const actions = computed(() => [
  { action: 'moveGroup', label: t('timelineEditor.appearance.dragActions.moveGroup') },
  { action: 'moveTime', label: t('timelineEditor.appearance.dragActions.moveTime') },
  { action: 'resizeStart', label: t('timelineEditor.appearance.dragActions.resizeStart') },
  { action: 'resizeEnd', label: t('timelineEditor.appearance.dragActions.resizeEnd') },
] as const)
type Edge = keyof TimelineDragAppearanceSet['handles']

const cursorIcons: Record<TimelineDragCursor, Component> = {
  'auto': MousePointer2,
  'default': MousePointer2,
  'none': EyeOff,
  'pointer': Hand,
  'text': TextCursor,
  'move': Move,
  'grab': Hand,
  'grabbing': HandGrab,
  'not-allowed': Ban,
  'crosshair': Crosshair,
  'ew-resize': MoveHorizontal,
  'ns-resize': MoveVertical,
  'col-resize': MoveHorizontal,
  'row-resize': MoveVertical,
  'e-resize': ArrowRight,
  'w-resize': ArrowLeft,
  'n-resize': ArrowUp,
  's-resize': ArrowDown,
  'ne-resize': ArrowUpRight,
  'nw-resize': ArrowUpLeft,
  'se-resize': ArrowDownRight,
  'sw-resize': ArrowDownLeft,
  'nesw-resize': MoveDiagonal,
  'nwse-resize': MoveDiagonal2,
}
const cursorOptions = timelineDragCursors.map(value => ({ value, label: value }))
const handleOptions = computed(() => [
  { value: 'lines', label: t('timelineEditor.appearance.dragHandlesLines') },
  { value: 'lucide', label: t('timelineEditor.recipes.iconLucide') },
  { value: 'asset', label: t('timelineEditor.recipes.iconAsset') },
])

const selectedPart = ref<Edge | 'moveTime'>('resizeEnd')
const selectedActions = computed(() => actions.value.filter(({ action }) => selectedPart.value === 'moveTime'
  ? action === 'moveTime' || action === 'moveGroup'
  : action === selectedPart.value))
const activeRuleId = ref('')
const condition = ref('')
const settings = computed<TimelineDragAppearanceSettings>(() => props.local ?? props.inherited ?? { base: defaultTimelineDragAppearance })
const rules = computed(() => settings.value.rules ?? [])
const activeRule = computed(() => rules.value.find(rule => rule.id === activeRuleId.value))
const activeSet = computed(() => activeRule.value?.appearance ?? settings.value.base)
function activePath(path: string): string {
  return activeRule.value ? `${scope}.rules` : `${scope}.base.${path}`
}
watch(() => [activeRule.value?.id, activeRule.value?.when], () => {
  condition.value = activeRule.value?.when ?? ''
})

const handles = computed(() => ([
  { edge: 'resizeStart', label: t('timelineEditor.appearance.dragEdges.resizeStart') },
  { edge: 'resizeEnd', label: t('timelineEditor.appearance.dragEdges.resizeEnd') },
] as const).map(({ edge, label }) => {
  const handle = activeSet.value.handles[edge]
  const preview = handle.type === 'lucide'
    ? `data:image/svg+xml,${encodeURIComponent(timelineRecipeIconSvg(handle.shapes, handle.color))}`
    : undefined
  return { edge, label, handle, preview }
}))

const selectedHandle = computed(() => handles.value.find(({ edge }) => edge === selectedPart.value))
const handleClass = 'relative grid h-full min-w-0 place-items-center rounded-sm outline-none hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-ring aria-pressed:z-10 aria-pressed:bg-white/20 aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2 aria-pressed:ring-offset-background'

function updateSet(next: TimelineDragAppearanceSet): void {
  if (activeRule.value) {
    emit('change', { ...settings.value, rules: rules.value.map(rule => rule === activeRule.value ? { ...rule, appearance: next } : rule) })
  }
  else {
    emit('change', { ...settings.value, base: next })
  }
}

function setHandle(edge: Edge, handle: TimelineDragHandle): void {
  const set = activeSet.value
  updateSet({ ...set, handles: { ...set.handles, [edge]: handle } })
}

function setHandleType(edge: Edge, type: string): void {
  const handle = activeSet.value.handles[edge]
  const color = 'color' in handle ? handle.color : undefined
  if (type === 'lucide') {
    setHandle(edge, { type, name: 'GripVertical', shapes: readTimelineLucideShapes(GripVertical), color })
  }
  else if (type === 'asset') {
    setHandle(edge, { type, value: '' })
  }
  else {
    setHandle(edge, { type: 'lines', color })
  }
}

function setHandleColor(edge: Edge, color: string): void {
  const handle = activeSet.value.handles[edge]
  if (handle.type !== 'asset') {
    setHandle(edge, { ...handle, color })
  }
}

function chooseIcon(name: string, icon: Component): void {
  const edge = selectedHandle.value?.edge
  if (!edge) {
    return
  }
  const shapes = readTimelineLucideShapes(icon)
  const handle = activeSet.value.handles[edge]
  if (shapes.length && handle.type === 'lucide') {
    setHandle(edge, { ...handle, name, shapes })
  }
}

function addRule(): void {
  let index = rules.value.length + 1
  while (rules.value.some(rule => rule.id === `rule-${index}`)) {
    index++
  }
  const id = `rule-${index}`
  emit('change', {
    ...settings.value,
    rules: [...rules.value, { id, when: '', appearance: settings.value.base }],
  })
  activeRuleId.value = id
}

function commitCondition(): void {
  if (!activeRule.value || condition.value === activeRule.value.when) {
    return
  }
  emit('change', {
    ...settings.value,
    rules: rules.value.map(rule => rule === activeRule.value ? { ...rule, when: condition.value } : rule),
  })
}

function moveRule(index: number, offset: number): void {
  const next = [...rules.value]
  const target = index + offset
  if (target < 0 || target >= next.length) {
    return
  }
  const [rule] = next.splice(index, 1)
  next.splice(target, 0, rule)
  emit('change', { ...settings.value, rules: next })
}

function removeRule(id: string): void {
  if (id === activeRuleId.value) {
    activeRuleId.value = ''
  }
  emit('change', { ...settings.value, rules: rules.value.filter(rule => rule.id !== id) })
}
</script>

<template>
  <div class="grid min-w-0 gap-2 rounded-lg border bg-muted/30 p-2">
    <div class="flex min-h-10 min-w-0 flex-wrap items-center gap-1 rounded-md border bg-background p-1">
      <span class="px-2 text-sm font-medium">{{ selectedHandle?.label ?? $t('timelineEditor.appearance.taskGroup') }}</span>
      <span class="mx-0.5 h-5 w-px bg-border" aria-hidden="true" />
      <template v-if="selectedHandle">
        <TimelineSelectField
          :key="`shape-${selectedHandle.edge}`" toolbar open-above
          :model-value="selectedHandle.handle.type" :options="handleOptions"
          :label="t('timelineEditor.appearance.handleType')"
          :disabled="Boolean(owner(activePath(`handles.${selectedHandle.edge}.type`)))"
          @update:model-value="setHandleType(selectedHandle.edge, $event)"
        >
          <template #trigger>
            <GripVertical class="size-4" aria-hidden="true" />
          </template>
        </TimelineSelectField>
        <LucideAppearancePicker
          v-if="selectedHandle.handle.type === 'lucide'" :key="`icon-${selectedHandle.edge}`"
          compact icon-only open-above :icon="selectedHandle.handle.name" :color="selectedHandle.handle.color ?? '#fff'"
          :trigger-label="t('timelineEditor.recipes.iconLucide')"
          :disabled="Boolean(owner(activePath(`handles.${selectedHandle.edge}.type`)))" @choose="chooseIcon"
        />
        <Input
          v-else-if="selectedHandle.handle.type === 'asset'" :key="`asset-${selectedHandle.edge}`"
          class="h-8 w-40" placeholder="my-preset/icons/resize" :aria-label="t('timelineEditor.recipes.iconAsset')"
          :disabled="Boolean(owner(activePath(`handles.${selectedHandle.edge}.value`)))"
          :model-value="selectedHandle.handle.value" @change="setHandle(selectedHandle.edge, { type: 'asset', value: ($event.target as HTMLInputElement).value })"
        />
        <TimelineColorField
          v-if="selectedHandle.handle.type !== 'asset'"
          compact :model-value="selectedHandle.handle.color ?? '#fff'" :label="$t('timelineEditor.recipes.iconColor')"
          :disabled="Boolean(owner(activePath(`handles.${selectedHandle.edge}.color`)))"
          @change="setHandleColor(selectedHandle.edge, $event)"
        />
      </template>
      <TimelineSelectField
        v-for="{ action, label } in selectedActions" :key="action" toolbar open-above
        :model-value="activeSet.cursors[action]" :options="cursorOptions" :label="label"
        :disabled="Boolean(owner(activePath(`cursors.${action}`)))"
        @update:model-value="updateSet({ ...activeSet, cursors: { ...activeSet.cursors, [action]: $event as TimelineDragCursor } })"
      >
        <template #trigger>
          <component :is="cursorIcons[activeSet.cursors[action]]" class="size-4" aria-hidden="true" />
          <span v-if="selectedActions.length > 1">{{ label }}</span>
        </template>
        <template #option="{ option }">
          <span class="flex items-center gap-2 font-mono" :style="{ cursor: option.value }">
            <component :is="cursorIcons[option.value as TimelineDragCursor]" class="size-4" aria-hidden="true" />
            {{ option.label }}
          </span>
        </template>
      </TimelineSelectField>
      <div class="ml-auto">
        <TimelineInteractionTool
          :label="t('timelineEditor.appearance.variants')" :icon="Layers" align="end"
          :active="Boolean(activeRule)"
        >
          <div class="grid min-w-0 gap-1">
            <div class="flex min-w-0 items-center gap-1">
              <Button
                type="button" size="sm" :variant="activeRule ? 'ghost' : 'secondary'" class="min-w-0 flex-1 justify-start"
                :aria-pressed="!activeRule" @click="activeRuleId = ''"
              >
                {{ $t('timelineEditor.appearance.dragBase') }}
              </Button>
              <Button
                type="button" size="icon" variant="ghost" class="size-8 shrink-0" :data-tooltip="$t('timelineEditor.appearance.addRule')"
                :aria-label="$t('timelineEditor.appearance.addRule')" :disabled="Boolean(ruleOwner)" @click="addRule"
              >
                <Plus />
              </Button>
            </div>
            <div v-for="(rule, index) in rules" :key="rule.id" class="flex min-w-0 items-center gap-1">
              <Button
                type="button" size="sm" :variant="activeRuleId === rule.id ? 'secondary' : 'ghost'"
                :aria-pressed="activeRuleId === rule.id" class="min-w-0 flex-1 justify-start" @click="activeRuleId = rule.id"
              >
                <span class="truncate">{{ rule.when || $t('timelineEditor.appearance.enterCondition') }}</span>
              </Button>
              <Button
                type="button" size="icon" variant="ghost" class="size-7 shrink-0" :disabled="Boolean(ruleOwner) || index === 0"
                :data-tooltip="$t('timelineEditor.appearance.moveUp')" :aria-label="$t('timelineEditor.appearance.moveUp')" @click="moveRule(index, -1)"
              >
                <ArrowUp />
              </Button>
              <Button
                type="button" size="icon" variant="ghost" class="size-7 shrink-0" :disabled="Boolean(ruleOwner) || index === rules.length - 1"
                :data-tooltip="$t('timelineEditor.appearance.moveDown')" :aria-label="$t('timelineEditor.appearance.moveDown')" @click="moveRule(index, 1)"
              >
                <ArrowDown />
              </Button>
              <Button
                type="button" size="icon" variant="ghost" class="size-7 shrink-0 hover:text-destructive"
                :disabled="Boolean(ruleOwner)" :data-tooltip="$t('timelineEditor.appearance.removeRule')" :aria-label="$t('timelineEditor.appearance.removeRule')" @click="removeRule(rule.id)"
              >
                <Trash2 />
              </Button>
            </div>
          </div>

          <TimelineSettingsRow v-if="activeRule" :preset-owner="ruleOwner" :label="$t('timelineEditor.appearance.ruleCondition')" stacked>
            <TimelineRecipeExpressionInput
              :key="activeRule.id" v-model="condition" :bindings="bindings"
              :label="$t('timelineEditor.appearance.ruleCondition')" placeholder="$task.kind === 'maintenance'" @commit="commitCondition"
            />
          </TimelineSettingsRow>
        </TimelineInteractionTool>
      </div>
    </div>

    <TimelineInteractionPreview :label="t('timelineEditor.appearance.previewChart')">
      <template #task="{ row, color }">
        <div v-if="row === 1" class="grid h-full grid-cols-[1.5rem_minmax(0,1fr)_1.5rem] rounded-sm bg-blue-600 text-white">
          <template v-for="{ edge, label, handle, preview } in handles" :key="edge">
            <button
              type="button" :class="handleClass" :style="{ cursor: activeSet.cursors[edge] }"
              :aria-label="label" :aria-pressed="selectedPart === edge" @click="selectedPart = edge"
            >
              <span
                v-if="handle.type === 'lines' || (handle.type === 'asset' && !handle.value.trim())"
                class="h-4 w-1 border-x" :style="{ borderColor: 'color' in handle ? handle.color ?? '#fff' : '#fff' }"
                aria-hidden="true"
              />
              <img v-else-if="preview" :src="preview" alt="" class="size-4">
              <ImageIcon v-else class="size-4" aria-hidden="true" />
            </button>
            <button
              v-if="edge === 'resizeStart'" type="button" :class="handleClass"
              :style="{ cursor: activeSet.cursors.moveTime }" :aria-label="t('timelineEditor.appearance.taskGroup')"
              :aria-pressed="selectedPart === 'moveTime'" @click="selectedPart = 'moveTime'"
            >
              <span class="w-full truncate px-1 text-xs">{{ $t('timelineEditor.appearance.taskGroup') }}</span>
            </button>
          </template>
        </div>
        <div v-else class="h-full rounded-sm border border-foreground/10" :class="color" />
      </template>
    </TimelineInteractionPreview>
  </div>
</template>
