<script setup lang="ts">
import type { TimelineColumnSortSettings, TimelineFilterRule, TimelineSortSettings } from '@endge/core'
import type { TimelineRecipeChartPreview } from '@endge/ui-vue'
import { readTimelineSortSettings, TIMELINE_FILTER_OPERATORS } from '@endge/core'
import { FunctionSquare, Plus, X } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useTimelinePresetOwner } from './timeline-preset-settings'
import { collectTimelineRecipeFields } from './timeline-recipe-sample'
import TimelineFieldHelp from './TimelineFieldHelp.vue'
import TimelineRecipeExpressionInput from './TimelineRecipeExpressionInput.vue'
import TimelineSegmented from './TimelineSegmented.vue'
import TimelineSelectField from './TimelineSelectField.vue'
import TimelineSettingsGroup from './TimelineSettingsGroup.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'
import TimelineSortKeysEditor from './TimelineSortKeysEditor.vue'

const props = defineProps<{
  local?: TimelineSortSettings
  inherited?: TimelineSortSettings
  section: 'filters' | 'group-order' | 'task-order' | 'column'
  columnId?: string
  preview?: TimelineRecipeChartPreview
  bindings: Readonly<Record<string, unknown>>
}>()
const emit = defineEmits<{ change: [TimelineSortSettings | null] }>()
const { t } = useI18n()
const operatorLabels = computed(() => ({
  'eq': t('timelineEditor.sortRules.operators.eq'),
  'ne': t('timelineEditor.sortRules.operators.ne'),
  'gt': t('timelineEditor.sortRules.operators.gt'),
  'gte': t('timelineEditor.sortRules.operators.gte'),
  'lt': t('timelineEditor.sortRules.operators.lt'),
  'lte': t('timelineEditor.sortRules.operators.lte'),
  'contains': t('timelineEditor.sortRules.operators.contains'),
  'empty': t('timelineEditor.sortRules.operators.empty'),
  'not-empty': t('timelineEditor.sortRules.operators.notEmpty'),
}))
const columnModes = computed(() => ({
  button: t('timelineEditor.sortRules.modes.button'),
  menu: t('timelineEditor.sortRules.modes.menu'),
  buttons: t('timelineEditor.sortRules.modes.buttons'),
  custom: t('timelineEditor.sortRules.modes.custom'),
}))
const filterTab = defineModel<'groups' | 'tasks'>('filterTab', { default: 'groups' })
const filterOnly = computed(() => props.section === 'filters')
const autoApply = computed(() => props.section === 'task-order' || props.section === 'group-order')
const tabOptions = computed(() => [
  { value: 'groups' as const, label: t('timelineEditor.sortRules.groups') },
  { value: 'tasks' as const, label: t('timelineEditor.sortRules.tasks') },
])
const matchOptions = computed(() => [
  { value: 'all' as const, label: t('timelineEditor.sortRules.all') },
  { value: 'any' as const, label: t('timelineEditor.sortRules.any') },
])
const operatorOptions = computed(() => TIMELINE_FILTER_OPERATORS.map(operator => ({ value: operator, label: operatorLabels.value[operator] })))
const valueTypeOptions = computed(() => [
  { value: 'string', label: t('timelineEditor.sortRules.text') },
  { value: 'number', label: t('timelineEditor.sortRules.number') },
  { value: 'boolean', label: t('timelineEditor.sortRules.boolean') },
])
const booleanOptions = computed(() => [
  { value: 'true' as const, label: t('timelineEditor.sortRules.yes') },
  { value: 'false' as const, label: t('timelineEditor.sortRules.no') },
])
const directionOptions = computed(() => [
  { value: 'asc' as const, label: t('timelineEditor.sortRules.asc') },
  { value: 'desc' as const, label: t('timelineEditor.sortRules.desc') },
])
const controlOptions = computed(() => Object.entries(columnModes.value).map(([value, label]) => ({ value, label })))

const owner = useTimelinePresetOwner()
function mode(value: unknown) {
  return value === null ? 'off' : value === undefined ? 'inherit' : 'local'
}
function modeOptions() {
  return [
    { value: 'inherit' as const, label: t('timelineEditor.sortRules.standardShort') },
    { value: 'local' as const, label: t('timelineEditor.sortRules.localShort') },
    { value: 'off' as const, label: t('timelineEditor.sortRules.offShort') },
  ]
}
const sampleId = ref('')
const draft = ref<TimelineSortSettings>({})
const isTask = computed(() => props.section === 'task-order' || (filterOnly.value && filterTab.value === 'tasks'))
const orderKey = computed(() => isTask.value ? 'taskOrder' : 'groupOrder')
const orderKeys = computed({
  get: () => draft.value[orderKey.value] ?? [],
  set: (keys) => {
    if (keys.length) {
      draft.value[orderKey.value] = keys
    }
    else {
      delete draft.value[orderKey.value]
    }
  },
})
const message = ref('')
watch(() => props.local, (local) => {
  draft.value = JSON.parse(JSON.stringify(local ?? {})) as TimelineSortSettings
  message.value = ''
}, { immediate: true })
const filterKey = computed(() => isTask.value ? 'taskFilter' : 'groupFilter')
const root = computed(() => isTask.value ? '$task' : '$group')
const sampleItems = computed(() => isTask.value ? props.preview?.data.tasks ?? [] : props.preview?.data.groups ?? [])
const sample = computed(() => sampleItems.value.find(item => item.id === sampleId.value) ?? sampleItems.value[0])
const sampleGroup = computed(() => {
  const row = sample.value
  if (!isTask.value) {
    return row
  }
  const id = row && 'groupId' in row ? row.groupId : undefined
  return props.preview?.data.groups?.find(group => group.id === id)
})

function sampleLabel(row: typeof sampleItems.value[number]): string {
  const title: unknown = Reflect.get(row, 'title')
  return typeof title === 'string' ? title : row.id
}
const bindings = computed(() => ({ ...props.bindings, $group: sampleGroup.value, ...(isTask.value ? { $task: sample.value } : {}) }))
const stats = computed(() => props.preview?.inspectSortFilters?.())
const computedSample = computed(() => props.preview?.inspectSortSample?.(isTask.value ? 'tasks' : 'groups', sample.value?.id))
const groupFields = computed(() => {
  if (props.section !== 'group-order') {
    return
  }
  const fields = Object.values(collectTimelineRecipeFields(props.preview?.sourceGroups ?? [], false)).flat().sort()
  return [
    { value: '$group.title ?? $group.id', label: t('timelineEditor.sortRules.groupName') },
    { value: '$group.id', label: t('timelineEditor.id') },
    ...fields.filter(path => !['title', 'id', 'parentId', 'expanded'].includes(path)).map((path) => {
      const access = path.split('.').map(key => /^[a-z_$][\w$]*$/i.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`).join('')
      return { value: `$group${access}`, label: props.preview?.groupColumns?.find(column => column.id === path)?.title || path }
    }),
  ]
})
const tooFewGroups = computed(() => {
  if (props.section !== 'group-order' || !props.preview) {
    return false
  }
  const groups = (props.preview.data.groups ?? []).filter(group => group.visible !== false)
  const ids = new Set(groups.map(group => group.id))
  const parents = new Set<string | null>()
  return !groups.some(({ id, parentId }) => {
    const parent = parentId != null && parentId !== id && ids.has(parentId) ? parentId : null
    const seen = parents.has(parent)
    parents.add(parent)
    return seen
  })
})
function columnSettings(settings?: TimelineSortSettings) {
  const columns = settings?.columns
  const id = props.columnId
  return id && columns && Object.hasOwn(columns, id) ? columns[id] : undefined
}

const activeColumn = computed(() => columnSettings(draft.value))
const inheritedColumn = computed(() => columnSettings(props.inherited))
const orderOwner = computed(() => owner(`sorting.${orderKey.value}`))
const groupOrderDisabled = computed(() => props.section === 'group-order' && !orderOwner.value
  && (props.local?.groupOrder === null || props.local?.groupOrder?.length === 0))
const inheritedOrderKeys = computed(() => groupOrderDisabled.value ? undefined : props.inherited?.[orderKey.value])
const filterOwner = computed(() => owner(`sorting.${filterKey.value}`))
const columnOwner = computed(() => props.columnId ? owner(`sorting.columns.${props.columnId}`) : undefined)
const effectiveColumn = computed(() => columnOwner.value || activeColumn.value === undefined ? inheritedColumn.value : activeColumn.value)
const usesColumnValue = computed(() => effectiveColumn.value !== null && !effectiveColumn.value?.variants.length)

function changeMode(key: typeof filterKey.value, mode: string) {
  if (mode === 'inherit') {
    delete draft.value[key]
  }
  else if (mode === 'off') {
    draft.value[key] = null
  }
  else {
    draft.value[key] = JSON.parse(JSON.stringify(props.inherited?.[key] ?? { match: 'all', rules: [] }))
  }
}

function changeColumnMode(mode: string) {
  const id = props.columnId
  if (!id) {
    return
  }
  draft.value.columns ??= {}
  if (mode === 'inherit') {
    delete draft.value.columns[id]
  }
  else {
    const column = mode === 'off'
      ? null
      : JSON.parse(JSON.stringify(inheritedColumn.value ?? {
        controls: 'menu',
        variants: [],
      })) as TimelineColumnSortSettings
    draft.value.columns = { ...draft.value.columns, [id]: column }
  }
}

function addVariant() {
  const column = activeColumn.value
  if (!column) {
    return
  }
  let index = column.variants.length + 1
  while (column.variants.some(variant => variant.id === `sort-${index}`)) {
    index++
  }
  column.variants.push({
    id: `sort-${index}`,
    label: t('timelineEditor.sortRules.variant', { index }),
    defaultDirection: 'asc',
    keys: [{ expression: '$group.id', direction: 'selected', nulls: 'last' }],
  })
}

function addFilter() {
  draft.value[filterKey.value]?.rules.push({ field: `${root.value}.id`, operator: 'eq', value: '' })
}

function changeConditionMode(rule: TimelineFilterRule, index: number) {
  const filter = draft.value[filterKey.value]
  if (!filter) {
    return
  }
  filter.rules[index] = 'expression' in rule
    ? { field: `${root.value}.id`, operator: 'eq', value: '' }
    : { expression: 'true' }
}

function readFilterValue(value: string, old: unknown) {
  if (typeof old === 'boolean') {
    return value === 'true'
  }
  if (typeof old === 'number') {
    return value.trim() ? Number(value) : null
  }
  return value
}

function apply() {
  try {
    const next = JSON.parse(JSON.stringify(draft.value)) as TimelineSortSettings
    if (next.columns && !Object.keys(next.columns).length) {
      delete next.columns
    }
    if (!autoApply.value || JSON.stringify(next[orderKey.value]) !== JSON.stringify(props.local?.[orderKey.value])) {
      emit('change', Object.keys(next).length ? readTimelineSortSettings(next) : null)
    }
    message.value = ''
  }
  catch (error) {
    message.value = error instanceof Error ? error.message : String(error)
  }
}

function applyOrder(): void {
  if (autoApply.value && !orderOwner.value) {
    apply()
  }
}
</script>

<template>
  <div class="grid min-w-0 gap-5">
    <TimelineSegmented v-if="filterOnly" v-model="filterTab" class="justify-self-start" :options="tabOptions" :label="$t('timelineEditor.sortRules.scope')" />

    <template v-if="section !== 'column'">
      <TimelineSettingsGroup v-if="autoApply" :title="isTask ? $t('timelineEditor.sortRules.taskOrder') : $t('timelineEditor.sortRules.order')">
        <template v-if="groupFields" #actions>
          <TimelineFieldHelp :hint="$t('timelineEditor.sortRules.groupOrderHint')" />
        </template>
        <div v-if="orderOwner || (!orderKeys.length && (isTask || groupOrderDisabled || inheritedOrderKeys?.length))" class="grid gap-1.5">
          <p class="text-xs text-muted-foreground">
            {{ orderOwner
              ? $t('timelineEditor.presets.managed', { name: orderOwner })
              : groupOrderDisabled ? $t('timelineEditor.sortRules.groupOrderFromData') : $t('timelineEditor.sortRules.taskOrderDefault') }}
          </p>
          <ol v-if="inheritedOrderKeys?.length" class="grid gap-0.5 rounded-md bg-muted/40 px-3 py-2 text-xs">
            <li v-for="(key, index) in inheritedOrderKeys" :key="index" class="flex flex-wrap gap-x-2 break-all">
              <code class="font-mono">{{ key.expression }}</code>
              <span class="text-muted-foreground">
                {{ key.direction === 'desc' ? $t('timelineEditor.sortRules.desc') : $t('timelineEditor.sortRules.asc') }}
              </span>
            </li>
          </ol>
        </div>
        <TimelineSortKeysEditor
          v-if="!orderOwner" v-model="orderKeys" :bindings="bindings" :root="root" :group-fields="groupFields" hide-move-buttons
          @commit="applyOrder"
        />
        <p v-if="tooFewGroups" class="text-xs text-muted-foreground">
          {{ $t('timelineEditor.sortRules.tooFewGroups') }}
        </p>
      </TimelineSettingsGroup>

      <TimelineSettingsGroup v-else :title="$t('timelineEditor.sortRules.filter')">
        <TimelineSettingsRow :preset-owner="filterOwner" :label="$t('timelineEditor.sortRules.source')">
          <TimelineSegmented
            :model-value="mode(filterOwner ? inherited?.[filterKey] : draft[filterKey])"
            :options="modeOptions()" :label="$t('timelineEditor.sortRules.source')"
            @update:model-value="changeMode(filterKey, $event)"
          />
        </TimelineSettingsRow>
        <template v-if="!filterOwner && draft[filterKey]">
          <TimelineSettingsRow :label="$t('timelineEditor.sortRules.match')">
            <TimelineSegmented
              :model-value="draft[filterKey]!.match" :options="matchOptions" :label="$t('timelineEditor.sortRules.match')"
              @update:model-value="draft[filterKey]!.match = $event"
            />
          </TimelineSettingsRow>
          <div class="grid min-w-0 gap-2 pt-1">
            <div v-for="(rule, index) in draft[filterKey]!.rules" :key="index" class="group/rule grid min-w-0 gap-2 rounded-lg border bg-card/50 p-2.5">
              <div class="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1">
                <TimelineRecipeExpressionInput v-if="'expression' in rule" v-model="rule.expression" :bindings="bindings" :scope="isTask ? 'timeline-recipe' : 'timeline-column'" :label="$t('timelineEditor.sortRules.expression')" />
                <TimelineRecipeExpressionInput v-else v-model="rule.field" :bindings="bindings" :scope="isTask ? 'timeline-recipe' : 'timeline-column'" :label="$t('timelineEditor.sortRules.field')" />
                <Button
                  type="button" size="icon" :variant="'expression' in rule ? 'secondary' : 'ghost'" class="size-8 text-muted-foreground"
                  :data-tooltip="$t('timelineEditor.sortRules.expression')" :aria-label="$t('timelineEditor.sortRules.expression')" :aria-pressed="'expression' in rule"
                  @click="changeConditionMode(rule, index)"
                >
                  <FunctionSquare class="size-4" aria-hidden="true" />
                </Button>
                <Button
                  type="button" size="icon" variant="ghost" class="size-8 text-muted-foreground hover:text-destructive"
                  :aria-label="$t('timelineEditor.sortRules.remove')" :data-tooltip="$t('timelineEditor.sortRules.remove')"
                  @click="draft[filterKey]!.rules.splice(index, 1)"
                >
                  <X class="size-4" />
                </Button>
              </div>
              <div v-if="'field' in rule" class="flex min-w-0 flex-wrap items-center gap-1.5">
                <TimelineSelectField
                  class="w-40 @md/settings:w-40"
                  :model-value="rule.operator" :options="operatorOptions" :label="$t('timelineEditor.sortRules.operator')"
                  @update:model-value="rule.operator = $event as typeof rule.operator"
                />
                <template v-if="rule.operator !== 'empty' && rule.operator !== 'not-empty'">
                  <TimelineSelectField
                    class="w-28 @md/settings:w-28"
                    :model-value="typeof rule.value" :options="valueTypeOptions" :label="$t('timelineEditor.sortRules.valueType')"
                    @update:model-value="rule.value = $event === 'number' ? 0 : $event === 'boolean' ? true : ''"
                  />
                  <TimelineSegmented
                    v-if="typeof rule.value === 'boolean'"
                    :model-value="rule.value ? 'true' : 'false'" :options="booleanOptions" :label="$t('timelineEditor.sortRules.value')"
                    @update:model-value="rule.value = $event === 'true'"
                  />
                  <Input
                    v-else class="h-8 min-w-24 flex-1 text-sm font-normal text-foreground md:text-sm" :type="typeof rule.value === 'number' ? 'number' : 'text'"
                    :aria-label="$t('timelineEditor.sortRules.value')" :placeholder="$t('timelineEditor.sortRules.value')"
                    :model-value="String(rule.value ?? '')"
                    @change="rule.value = readFilterValue(($event.target as HTMLInputElement).value, rule.value ?? '')"
                  />
                </template>
              </div>
            </div>
            <Button type="button" size="sm" variant="ghost" class="h-8 justify-self-start gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground" @click="addFilter">
              <Plus class="size-3.5" /> {{ $t('timelineEditor.sortRules.addCondition') }}
            </Button>
          </div>
        </template>
        <p v-else-if="(filterOwner || draft[filterKey] === undefined) && inherited?.[filterKey]?.rules.length" class="break-all rounded-md bg-muted/40 px-3 py-2 font-mono text-[11px] text-muted-foreground">
          {{ inherited[filterKey]?.rules.map(rule => 'expression' in rule ? rule.expression : rule.field).join(' · ') }}
        </p>
      </TimelineSettingsGroup>

      <TimelineSettingsGroup v-if="!autoApply && sampleItems.length" :title="$t('timelineEditor.sortRules.check')">
        <TimelineSettingsRow :label="$t('timelineEditor.sortRules.sample')">
          <TimelineSelectField
            :model-value="sampleId" :options="sampleItems.map(item => ({ value: item.id, label: sampleLabel(item) }))"
            :empty-label="$t('timelineEditor.sortRules.firstSample')" :label="$t('timelineEditor.sortRules.sample')"
            @update:model-value="sampleId = $event"
          />
        </TimelineSettingsRow>
        <p v-if="computedSample" class="flex min-w-0 items-center gap-2 rounded-md bg-muted/40 px-3 py-2 text-xs">
          <span class="size-1.5 shrink-0 rounded-full" :class="computedSample.passed ? 'bg-emerald-500' : 'bg-muted-foreground'" aria-hidden="true" />
          {{ computedSample.passed ? $t('timelineEditor.sortRules.samplePass') : $t('timelineEditor.sortRules.sampleFail') }}
        </p>
      </TimelineSettingsGroup>
    </template>

    <template v-else>
      <TimelineSettingsGroup :title="$t('timelineEditor.sortRules.columnOrder')">
        <TimelineSettingsRow :preset-owner="columnOwner" :label="$t('timelineEditor.sortRules.source')">
          <TimelineSegmented
            :model-value="mode(columnOwner ? inheritedColumn : activeColumn)"
            :options="modeOptions()" :label="$t('timelineEditor.sortRules.source')"
            @update:model-value="changeColumnMode"
          />
        </TimelineSettingsRow>
        <slot v-if="usesColumnValue" name="column-value" />
        <template v-if="!columnOwner && activeColumn">
          <TimelineSettingsRow :label="$t('timelineEditor.sortRules.controls')">
            <TimelineSelectField
              :model-value="activeColumn.controls" :options="controlOptions" :label="$t('timelineEditor.sortRules.controls')"
              @update:model-value="activeColumn.controls = $event as typeof activeColumn.controls"
            />
          </TimelineSettingsRow>
          <TimelineSettingsRow v-if="activeColumn.controls === 'custom'" :label="$t('timelineEditor.sortRules.renderer')">
            <TimelineSelectField
              :model-value="activeColumn.renderer ?? ''"
              :options="[...new Set([...(preview?.sortHeaders ?? []), ...(activeColumn.renderer ? [activeColumn.renderer] : [])])].map(name => ({ value: name, label: name }))"
              :empty-label="$t('timelineEditor.sortRules.pickRenderer')" :label="$t('timelineEditor.sortRules.renderer')"
              @update:model-value="activeColumn.renderer = $event || undefined"
            />
          </TimelineSettingsRow>
        </template>
        <p v-else-if="(columnOwner || activeColumn === undefined) && inheritedColumn?.variants.length" class="rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          {{ inheritedColumn.variants.map(variant => variant.label).join(' · ') }}
        </p>
      </TimelineSettingsGroup>

      <TimelineSettingsGroup v-if="!columnOwner && activeColumn" :title="$t('timelineEditor.sortRules.variants')">
        <template #actions>
          <Button type="button" size="sm" variant="ghost" class="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground" @click="addVariant">
            <Plus class="size-3.5" /> {{ $t('timelineEditor.sortRules.addVariant') }}
          </Button>
        </template>
        <div class="grid min-w-0 gap-2">
          <section v-for="(variant, index) in activeColumn.variants" :key="index" class="grid min-w-0 gap-2.5 rounded-lg border bg-card/50 p-3">
            <div class="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] items-center gap-1.5">
              <Input v-model="variant.label" class="h-8 text-sm font-normal text-foreground md:text-sm" :aria-label="$t('timelineEditor.sortRules.label')" :placeholder="$t('timelineEditor.sortRules.label')" />
              <Input v-model="variant.id" aria-label="ID" placeholder="ID" class="h-8 font-mono text-sm font-normal text-foreground md:text-sm" />
              <Button type="button" size="icon" variant="ghost" class="size-8 text-muted-foreground hover:text-destructive" :aria-label="$t('timelineEditor.sortRules.remove')" @click="activeColumn.variants.splice(index, 1)">
                <X class="size-4" />
              </Button>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <Input v-model="variant.icon" class="h-8 w-36 text-sm font-normal text-foreground md:text-sm" :aria-label="$t('timelineEditor.sortRules.icon')" :placeholder="$t('timelineEditor.sortRules.icon')" />
              <TimelineSegmented
                :model-value="variant.defaultDirection ?? 'asc'" :options="directionOptions" :label="$t('timelineEditor.sortRules.direction')"
                @update:model-value="variant.defaultDirection = $event"
              />
            </div>
            <TimelineSortKeysEditor v-model="variant.keys" :bindings="bindings" root="$group" selected-direction />
          </section>
          <p v-if="!activeColumn.variants.length" class="py-1 text-xs text-muted-foreground">
            {{ $t('timelineEditor.sortRules.noVariants') }}
          </p>
        </div>
      </TimelineSettingsGroup>
    </template>

    <div v-if="!autoApply || message || preview?.sortIssue" class="sticky bottom-0 -mx-1 flex flex-wrap items-center gap-3 border-t bg-background/95 px-1 pt-3 backdrop-blur-sm">
      <Button v-if="!autoApply" type="button" size="sm" class="h-8 text-xs" @click="apply">
        {{ $t('timelineEditor.sortRules.apply') }}
      </Button>
      <span v-if="filterOnly && stats" class="text-xs tabular-nums text-muted-foreground">
        {{ $t('timelineEditor.sortRules.matches', isTask ? stats.tasks : stats.groups) }}
      </span>
      <p v-if="message || preview?.sortIssue" role="status" class="min-w-0 break-words text-xs text-destructive">
        {{ message || preview?.sortIssue }}
      </p>
    </div>
  </div>
</template>
