<script setup lang="ts">
import type { TimelineGroupingLevel, TimelineGroupingRow, TimelineGroupingSettings, TimelineRecipeLayout } from '@endge/core'
import type { TimelineRecipeChartPreview } from '@endge/ui-vue'
import { Columns2, GripVertical, ListTree, PanelTop, Plus, RotateCcw, SquarePen, X } from 'lucide-vue-next'
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { collectTimelineRecipeFields } from './timeline-recipe-sample'
import TimelineBindingInput from './TimelineBindingInput.vue'
import TimelineColorField from './TimelineColorField.vue'
import TimelineGroupCellRecipeEditor from './TimelineGroupCellRecipeEditor.vue'
import TimelineSegmented from './TimelineSegmented.vue'
import TimelineSelectField from './TimelineSelectField.vue'
import TimelineSettingsGroup from './TimelineSettingsGroup.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'
import { useTimelineSettingsReorder } from './use-timeline-settings-reorder'

const props = defineProps<{
  local?: TimelineGroupingSettings
  inherited?: TimelineGroupingSettings
  preview?: TimelineRecipeChartPreview
  columns: readonly { value: string, label: string }[]
  bindings: Readonly<Record<string, unknown>>
  propNames: readonly string[]
  previewSampleHost: HTMLElement | null
  disabled?: boolean
}>()
const emit = defineEmits<{ change: [value: TimelineGroupingSettings | undefined] }>()
const { t } = useI18n()
const fieldListId = useId()
const treeSettingsOpen = ref(false)
const editingLevel = ref<number>()
const EXPRESSION = 'expression'
const FIELD_PREFIX = 'field:'
const expansionOptions = computed(() => [
  { value: 'default' as const, label: t('timelineEditor.default') },
  { value: 'true' as const, label: t('timelineEditor.grouping.expanded') },
  { value: 'false' as const, label: t('timelineEditor.grouping.collapsed') },
])
const rowModes = computed(() => [
  { value: 'columns' as const, label: t('timelineEditor.grouping.rowColumns'), icon: Columns2 },
  { value: 'full-width' as const, label: t('timelineEditor.grouping.rowFullWidth'), icon: PanelTop },
])
const value = computed<TimelineGroupingSettings>(() => ({ mode: 'data', ...props.inherited, ...props.local }))
const expansion = computed(() => value.value.defaultExpanded === undefined ? 'default' : value.value.defaultExpanded ? 'true' : 'false')
const columns = computed(() => props.preview?.groupColumns?.length
  ? props.preview.groupColumns.map(column => ({ value: column.id, label: column.title || column.id }))
  : props.columns)
const levels = computed(() => value.value.mode === 'levels' ? value.value.levels ?? [] : [])
const chartPreviews = computed(() => props.preview ? [props.preview] : [])
const projectedLevels = computed(() => {
  let position = 0
  return levels.value.map(level => ('field' in level ? level.field : level.expression).trim() ? ++position : undefined)
})
const sourceGroups = computed(() => props.preview?.sourceGroups ?? [])
const fields = computed(() => Object.values(collectTimelineRecipeFields(sourceGroups.value, false)).flat().sort())
const fieldOptions = computed(() => [
  ...fields.value
    .filter(path => path !== 'id' && path !== 'parentId' && path !== 'expanded')
    .map(path => ({ value: FIELD_PREFIX + path, label: props.columns.find(column => column.value === path)?.label ?? path })),
  { value: EXPRESSION, label: t('timelineEditor.grouping.fieldOrExpression') },
])
const hasTree = computed(() => {
  const groups = props.preview?.data.groups ?? []
  const ids = new Set(groups.filter(group => group.visible !== false).map(group => group.id))
  return groups.some(group => group.visible !== false && group.parentId != null && group.parentId !== group.id && ids.has(group.parentId))
})
const canConfigureTree = computed(() => hasTree.value || levels.value.some(level => ('field' in level ? level.field : level.expression).trim())
  || value.value.defaultExpanded !== undefined || value.value.disclosureColumnId != null)
const bindings = computed(() => ({ ...props.bindings, $group: sourceGroups.value[0] }))
const { draggedIndex, dropIndex, start, over, drop, reset, moveWithKey } = useTimelineSettingsReorder(moveLevel)

function update(patch: Partial<TimelineGroupingSettings>) {
  emit('change', { mode: value.value.mode, ...props.local, ...patch })
}

function addLevel(choice: string) {
  const field = choice === EXPRESSION ? '' : choice.slice(FIELD_PREFIX.length)
  update({ mode: 'levels', levels: [...levels.value, { field }] })
}

function removeLevel(index: number) {
  editingLevel.value = undefined
  const next = levels.value.filter((_, item) => item !== index)
  update(next.length ? { levels: next } : { mode: 'data', levels: [] })
}

function setLevel(index: number, level: TimelineGroupingLevel) {
  update({ levels: levels.value.map((item, current) => current === index ? { ...level, row: item.row } : item) })
}

function setRowMode(index: number, mode: TimelineGroupingRow['mode']) {
  const row = levels.value[index]?.row
  if (mode === 'columns' && editingLevel.value === index) {
    editingLevel.value = undefined
  }
  setRow(index, mode === 'full-width' || row?.layout || row?.background ? { ...row, mode } : undefined)
}

function setRow(index: number, row: TimelineGroupingRow | undefined) {
  if (props.disabled) {
    return
  }
  update({ levels: levels.value.map((item, current) => current === index ? { ...item, row } : item) })
}

function commitLayout(index: number, layout: TimelineRecipeLayout): boolean {
  const row = levels.value[index]?.row
  if (props.disabled || row?.mode !== 'full-width') {
    return false
  }
  setRow(index, { ...row, layout })
  return true
}

function moveLevel(index: number, target: number): boolean {
  const level = levels.value[index]
  if (index === target || !level || !levels.value[target]) {
    return false
  }
  const next = levels.value.slice()
  editingLevel.value = undefined
  next.splice(index, 1)
  next.splice(target, 0, level)
  update({ levels: next })
  return true
}
</script>

<template>
  <TooltipProvider>
    <div class="grid min-w-0 gap-2 rounded-lg border bg-muted/30 p-2">
      <div v-if="levels.length" class="grid min-w-0 gap-1 px-1" role="group" :aria-label="$t('timelineEditor.grouping.order')">
        <datalist :id="fieldListId">
          <option v-for="field in fields" :key="field" :value="field" />
        </datalist>
        <div class="grid min-w-0 gap-2">
          <div
            v-for="(level, index) in levels" :key="index" data-timeline-reorder-row
            class="group/level grid min-w-0 gap-2 rounded-md border bg-background/70 p-2"
            :class="{
              'opacity-50': draggedIndex === index,
              'shadow-[inset_0_2px_var(--primary)]': dropIndex === index && draggedIndex !== index && draggedIndex !== index - 1,
              'shadow-[inset_0_-2px_var(--primary)]': index === levels.length - 1 && dropIndex === levels.length && draggedIndex !== index,
            }"
            @dragover="over($event, index)"
            @drop="drop($event, index)"
          >
            <div class="flex min-w-0 items-center gap-1">
              <Button
                v-if="levels.length > 1" type="button" size="icon" variant="ghost"
                class="size-7 shrink-0 cursor-grab text-muted-foreground/60 hover:text-foreground active:cursor-grabbing"
                data-timeline-reorder-handle draggable="true"
                :aria-label="$t('timelineEditor.grouping.moveLevel', { index: index + 1 })"
                aria-keyshortcuts="ArrowUp ArrowDown"
                @dragstart="start($event, index)" @dragend="reset"
                @keydown.up.prevent.stop="moveWithKey($event, index, -1)"
                @keydown.down.prevent.stop="moveWithKey($event, index, 1)"
              >
                <GripVertical class="pointer-events-none size-4" aria-hidden="true" />
              </Button>
              <span class="grid size-5 shrink-0 place-items-center rounded bg-muted text-[11px] tabular-nums text-muted-foreground">{{ index + 1 }}</span>
              <TimelineBindingInput
                class="min-w-0 flex-1" scope="timeline-column"
                :value="'field' in level ? level.field : level.expression" :binding="'expression' in level"
                :label="$t('timelineEditor.grouping.level', { index: index + 1 })" :list="fieldListId"
                :bindings="bindings" expression-example="$group.terminal"
                @change="(text, isBinding) => setLevel(index, isBinding ? { expression: text } : { field: text })"
              />
              <Tooltip>
                <TooltipTrigger as-child>
                  <Button
                    type="button" size="icon" variant="ghost"
                    class="size-7 shrink-0 text-muted-foreground opacity-0 hover:text-destructive focus-visible:opacity-100 group-focus-within/level:opacity-100 group-hover/level:opacity-100"
                    :aria-label="$t('timelineEditor.grouping.removeLevel')"
                    @click="removeLevel(index)"
                  >
                    <X class="size-3.5" aria-hidden="true" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{{ $t('timelineEditor.grouping.removeLevel') }}</TooltipContent>
              </Tooltip>
            </div>
            <TimelineSettingsRow
              :label="$t('timelineEditor.grouping.rowAppearance')"
              class="border-t px-1 pt-2"
            >
              <TimelineSegmented
                :model-value="level.row?.mode ?? 'columns'" :options="rowModes"
                :label="$t('timelineEditor.grouping.rowAppearance')" :disabled="disabled"
                @update:model-value="setRowMode(index, $event)"
              />
            </TimelineSettingsRow>
            <div v-if="level.row?.mode === 'full-width'" class="grid min-w-0 gap-1 px-1">
              <TimelineSettingsRow :label="$t('timelineEditor.grouping.rowBackground')">
                <TimelineColorField
                  compact :model-value="level.row.background" :swatch="level.row.background ?? 'transparent'" fallback="#EEF2F7"
                  :label="$t('timelineEditor.grouping.rowBackground')" :disabled="disabled"
                  @change="setRow(index, { ...level.row, mode: 'full-width', background: $event })"
                />
                <Button
                  v-if="level.row.background" type="button" size="icon" variant="ghost" class="size-7"
                  :aria-label="$t('timelineEditor.grouping.resetRowBackground')" :data-tooltip="$t('timelineEditor.grouping.resetRowBackground')"
                  :disabled="disabled" @click="setRow(index, { ...level.row, mode: 'full-width', background: undefined })"
                >
                  <RotateCcw class="size-3.5" aria-hidden="true" />
                </Button>
              </TimelineSettingsRow>
              <Button
                type="button" variant="outline" size="sm" class="w-fit"
                :aria-expanded="editingLevel === index" :disabled="disabled || projectedLevels[index] === undefined"
                @click="editingLevel = editingLevel === index ? undefined : index"
              >
                <SquarePen class="size-4" aria-hidden="true" />
                {{ $t('timelineEditor.grouping.editRowLayout') }}
              </Button>
              <TimelineGroupCellRecipeEditor
                v-if="editingLevel === index && projectedLevels[index] !== undefined"
                :grouping-level="projectedLevels[index]" :variant-id="null"
                :cell-recipe="level.row.layout ? { enabled: true, layout: level.row.layout } : undefined"
                :previews="chartPreviews" :bindings="props.bindings" :prop-names="propNames" :preview-sample-host="previewSampleHost"
                :disabled="disabled"
                :commit="layout => commitLayout(index, layout)"
              />
            </div>
          </div>
        </div>
      </div>
      <TimelineSelectField
        class="w-fit max-w-full bg-background data-[placeholder]:text-foreground @md/settings:w-fit"
        :options="fieldOptions" :label="levels.length ? $t('timelineEditor.grouping.addLevel') : $t('timelineEditor.grouping.groupBy')"
        @update:model-value="addLevel"
      >
        <template #trigger>
          <Plus v-if="levels.length" class="size-4" aria-hidden="true" />
          <ListTree v-else class="size-4" aria-hidden="true" />
          <span class="truncate">{{ levels.length ? $t('timelineEditor.grouping.addLevel') : $t('timelineEditor.grouping.groupBy') }}</span>
        </template>
      </TimelineSelectField>
      <p v-if="preview?.data.groups?.length && !levels.length" class="px-1 text-xs text-muted-foreground">
        {{ hasTree ? $t('timelineEditor.grouping.sourceHierarchy') : $t('timelineEditor.grouping.flatPreview') }}
      </p>
    </div>
    <TimelineSettingsGroup v-if="canConfigureTree" v-model:open="treeSettingsOpen" :title="$t('timelineEditor.grouping.treeSettings')" class="mt-2">
      <TimelineSettingsRow :label="$t('timelineEditor.grouping.expansion')" :hint="$t('timelineEditor.grouping.expansionHint')">
        <TimelineSelectField
          open-above :model-value="expansion" :options="expansionOptions" :label="$t('timelineEditor.grouping.expansion')"
          @update:model-value="update({ defaultExpanded: $event === 'default' ? undefined : $event === 'true' })"
        />
      </TimelineSettingsRow>
      <TimelineSettingsRow v-if="columns.length > 1" :label="$t('timelineEditor.grouping.disclosureColumn')">
        <TimelineSelectField
          open-above :model-value="value.disclosureColumnId ?? ''" :options="columns"
          :empty-label="$t('timelineEditor.grouping.firstColumn')" :label="$t('timelineEditor.grouping.disclosureColumn')"
          @update:model-value="update({ disclosureColumnId: $event || null })"
        />
      </TimelineSettingsRow>
    </TimelineSettingsGroup>
  </TooltipProvider>
</template>
