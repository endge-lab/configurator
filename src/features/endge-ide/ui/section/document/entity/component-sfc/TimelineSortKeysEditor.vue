<script setup lang="ts">
import type { TimelineSortKey } from '@endge/core'
import { ArrowDown, ArrowUp, GripVertical, Plus, X } from 'lucide-vue-next'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import TimelineRecipeExpressionInput from './TimelineRecipeExpressionInput.vue'
import TimelineSegmented from './TimelineSegmented.vue'
import TimelineSelectField from './TimelineSelectField.vue'
import { useTimelineSettingsReorder } from './use-timeline-settings-reorder'

const props = defineProps<{
  bindings: Readonly<Record<string, unknown>>
  root: '$group' | '$task'
  selectedDirection?: boolean
  hideMoveButtons?: boolean
  groupFields?: readonly { value: string, label: string }[]
}>()
const emit = defineEmits<{ commit: [] }>()
const keys = defineModel<TimelineSortKey[]>({ required: true })
const { draggedIndex, dropIndex, start, over, drop, reset, moveWithKey } = useTimelineSettingsReorder(move)
const { t } = useI18n()
const directions = computed(() => [
  ...(props.selectedDirection ? [{ value: 'selected' as const, label: t('timelineEditor.sortRules.selected') }] : []),
  { value: 'asc' as const, label: t('timelineEditor.sortRules.asc') },
  { value: 'desc' as const, label: t('timelineEditor.sortRules.desc') },
])
const nullOptions = computed(() => [
  { value: 'last', label: t('timelineEditor.sortRules.nullsLast') },
  { value: 'first', label: t('timelineEditor.sortRules.nullsFirst') },
])

function changeKeys(next: TimelineSortKey[]): void {
  keys.value = next
  emit('commit')
}

function move(from: number, to: number): boolean {
  if (from === to || !keys.value[from] || !keys.value[to]) {
    return false
  }
  const next = [...keys.value]
  next.splice(to, 0, next.splice(from, 1)[0]!)
  changeKeys(next)
  return true
}

function add(expression = props.root === '$task' ? '$task.startTime' : '$group.id') {
  changeKeys([...keys.value, {
    expression,
    direction: props.selectedDirection ? 'selected' : 'asc',
    nulls: 'last',
  }])
}
</script>

<template>
  <div class="grid min-w-0 gap-1.5">
    <div
      v-for="(key, index) in keys" :key="index" data-timeline-reorder-row
      class="group/key grid min-w-0 gap-1.5 rounded-lg border bg-card/50 p-2"
      :class="{
        'opacity-50': draggedIndex === index,
        'shadow-[inset_0_2px_var(--primary)]': dropIndex === index && draggedIndex !== index && draggedIndex !== index - 1,
        'shadow-[inset_0_-2px_var(--primary)]': index === keys.length - 1 && dropIndex === keys.length && draggedIndex !== index,
      }"
      @dragover="over($event, index)"
      @drop="drop($event, index)"
    >
      <div class="grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-1">
        <Button
          type="button" size="icon" variant="ghost" class="size-7 cursor-grab text-muted-foreground hover:text-foreground active:cursor-grabbing"
          data-timeline-reorder-handle :draggable="keys.length > 1" :disabled="keys.length < 2"
          :aria-label="$t('timelineEditor.sortRules.moveKey', { index: index + 1 })" aria-keyshortcuts="ArrowUp ArrowDown"
          @dragstart="start($event, index)" @dragend="reset"
          @keydown.up.prevent.stop="moveWithKey($event, index, -1)"
          @keydown.down.prevent.stop="moveWithKey($event, index, 1)"
        >
          <GripVertical class="pointer-events-none size-4" aria-hidden="true" />
        </Button>
        <span class="grid size-5 place-items-center rounded bg-muted text-[11px] tabular-nums text-muted-foreground">{{ index + 1 }}</span>
        <TimelineRecipeExpressionInput
          v-model="key.expression" :label="$t('timelineEditor.sortRules.key')"
          :placeholder="root === '$task' ? '$task.startTime' : '$group.id'" :bindings="bindings" :scope="root === '$task' ? 'timeline-recipe' : 'timeline-column'"
          @commit="emit('commit')"
        />
        <Button size="icon" type="button" variant="ghost" class="size-8 text-muted-foreground hover:text-destructive" :aria-label="$t('timelineEditor.sortRules.remove')" :data-tooltip="$t('timelineEditor.sortRules.remove')" @click="changeKeys(keys.filter((_, i) => i !== index))">
          <X class="size-4" />
        </Button>
      </div>
      <div class="flex min-w-0 flex-wrap items-center gap-1.5 pl-14">
        <TimelineSegmented
          :model-value="key.direction ?? (selectedDirection ? 'selected' : 'asc')" :options="directions" :label="$t('timelineEditor.sortRules.direction')"
          @update:model-value="key.direction = $event; emit('commit')"
        />
        <TimelineSelectField
          class="w-40 @md/settings:w-40"
          :model-value="key.nulls ?? 'last'" :options="nullOptions" :label="$t('timelineEditor.sortRules.empty')"
          @update:model-value="key.nulls = $event as TimelineSortKey['nulls']; emit('commit')"
        />
        <div v-if="!hideMoveButtons" class="ml-auto flex">
          <Button type="button" size="icon" variant="ghost" class="size-7 text-muted-foreground" :disabled="index === 0" :aria-label="$t('timelineEditor.sortRules.up')" :data-tooltip="$t('timelineEditor.sortRules.up')" @click="move(index, index - 1)">
            <ArrowUp class="size-3.5" />
          </Button>
          <Button type="button" size="icon" variant="ghost" class="size-7 text-muted-foreground" :disabled="index === keys.length - 1" :aria-label="$t('timelineEditor.sortRules.down')" :data-tooltip="$t('timelineEditor.sortRules.down')" @click="move(index, index + 1)">
            <ArrowDown class="size-3.5" />
          </Button>
        </div>
      </div>
    </div>
    <TimelineSelectField
      v-if="groupFields" class="w-fit max-w-full bg-background data-[placeholder]:text-foreground @md/settings:w-fit"
      :options="groupFields" :label="$t('timelineEditor.sortRules.sortGroupsBy')"
      @update:model-value="add"
    >
      <template #trigger>
        <Plus class="size-3.5" aria-hidden="true" />{{ $t('timelineEditor.sortRules.sortGroupsBy') }}
      </template>
    </TimelineSelectField>
    <Button v-else type="button" size="sm" variant="ghost" class="h-8 justify-self-start gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground" @click="add()">
      <Plus class="size-3.5" /> {{ $t('timelineEditor.sortRules.addKey') }}
    </Button>
  </div>
</template>
