<script setup lang="ts">
import type {
  ComponentSFCTimelineRecipeSource,
  ComponentSFCTimelineRecipeVisualNode,
  TimelineRecipeLayout,
  TimelineRecipeLayoutVariant,
  TimelineRecipeTooltip,
} from '@endge/core'
import type { TimelineRecipeChartPreview } from '@endge/ui-vue'
import { compileComponentSFCExpression, createTimelineRecipeLayout, Endge, evaluateComponentSFCExpression, timelineIntervalRecipeTarget, timelineRecipeExpressions, timelineRecipeField, timelineRecipeTooltipExpressions, validateTimelineRecipeLayout } from '@endge/core'
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { collectTimelineRecipeFields } from './timeline-recipe-sample'
import TimelineRecipeExpressionInput from './TimelineRecipeExpressionInput.vue'
import TimelineRecipeLayoutEditor from './TimelineRecipeLayoutEditor.vue'
import TimelineRecipeLayoutVariantEditor from './TimelineRecipeLayoutVariantEditor.vue'
import TimelineSamplePreview from './TimelineSamplePreview.vue'
import TimelineScopedTooltipEditor from './TimelineScopedTooltipEditor.vue'
import TimelineSelectField from './TimelineSelectField.vue'
import TimelineSettingsGroup from './TimelineSettingsGroup.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'

const props = defineProps<{
  configurationHost: HTMLElement | null
  jsonHost: HTMLElement | null
  previewSampleHost: HTMLElement | null
  propNames: string[]
  recipes: readonly ComponentSFCTimelineRecipeVisualNode[]
  recipeIndex: number
  variantId?: string | null
  previews: readonly TimelineRecipeChartPreview[]
  presetName: string
  showPreset?: boolean
  previewError?: string
  patch: (start: number | undefined, value: ComponentSFCTimelineRecipeSource | null) => string | null
  commitTooltip: (id: string | null | undefined, value?: TimelineRecipeTooltip) => boolean
  createRecipe: (recipe: Omit<ComponentSFCTimelineRecipeSource, 'id'>) => string | null
}>()
const emit = defineEmits<{ selectRecipe: [index: number] }>()
const taskId = defineModel<string>('sampleTask', { required: true })
const { t } = useI18n()
const idPrefix = useId()
const chartKey = ref('')
const error = ref('')
const jsonDirty = ref(false)
const json = ref('')
const layout = ref<TimelineRecipeLayout>()
const variants = computed(() => layout.value?.variants ?? [])
const activeVariant = computed(() => variants.value.find(variant => variant.id === props.variantId))
const recipeTooltip = computed(() => props.variantId === undefined
  ? layout.value?.tooltip
  : props.variantId === null ? layout.value?.baseTooltip : activeVariant.value?.tooltip)
const mainOpen = ref(true)
const fields = ref({ id: '', name: '', kind: '', when: '' })
const current = computed(() => props.recipes[props.recipeIndex])
const chart = computed(() => props.previews.find(item => item.chartKey === chartKey.value) ?? props.previews[0])
const selectedPreset = computed(() => props.presetName || chart.value?.presetName)
const recipeTarget = computed(() => current.value?.target ?? 'task')
const intervals = computed(() => [
  ...(chart.value?.data.tasks ?? []).flatMap(item => item ? [{ ...item, type: 'range' as const }] : []),
  ...(chart.value?.data.backgrounds ?? []).flatMap(item => item ? [{ ...item, type: 'background' as const }] : []),
])
const tasks = computed(() => current.value
  ? intervals.value.filter(task => timelineIntervalRecipeTarget(task) === recipeTarget.value)
  : intervals.value)
const kinds = computed(() => [...new Set(tasks.value.flatMap(task => task.kind ? [task.kind] : []))])
const matchingTasks = computed(() => {
  const sameKind = fields.value.kind ? tasks.value.filter(task => task.kind === fields.value.kind) : []
  return sameKind.length ? sameKind : tasks.value
})
const sample = computed(() => matchingTasks.value.find(task => task.id === taskId.value) ?? matchingTasks.value[0])
const sampleGroupId = computed(() => sample.value?.showWhenGroup === 'collapsed' ? sample.value.groupId : undefined)
const taskChoices = computed(() => matchingTasks.value.map(task => ({ value: task.id, label: taskLabel(task) })))
const sampleLabel = computed(() => recipeTarget.value === 'background'
  ? t('timelineEditor.recipes.sampleBackground')
  : t('timelineEditor.recipes.sampleTask'))
const sampleJsonLabel = computed(() => recipeTarget.value === 'background'
  ? t('timelineEditor.recipes.showSampleBackgroundJson')
  : t('timelineEditor.recipes.showSampleTaskJson'))
const sampleWidgetTitle = computed(() => {
  const title = recipeTarget.value === 'background'
    ? t('timelineEditor.recipes.sampleBackgroundJson')
    : t('timelineEditor.recipes.sampleTaskJson')
  return sample.value ? `${title} · ${taskLabel(sample.value)}` : title
})
const conditionBindings = computed(() => {
  const runtime = chart.value?.expressionBindings ?? {}
  const declared = Object.fromEntries(props.propNames.map(name => [name, undefined]))
  const provided = runtime.props && typeof runtime.props === 'object' ? runtime.props : {}
  return {
    ...declared,
    ...runtime,
    props: { ...declared, ...provided },
    $task: sample.value,
    $group: chart.value?.data.groups?.find(group => group.id === sample.value?.groupId),
  }
})
const acceptedFields = computed(() => collectTimelineRecipeFields(tasks.value))
const taskHeight = computed(() => Math.max(1, chart.value?.taskHeight ?? 24))
const sampleTask = computed(() => sample.value ?? { startTime: 0, endTime: 3_600_000 })
const tooltipBindings = computed(() => ({
  ...conditionBindings.value,
  $timeline: {
    ...(chart.value?.expressionBindings?.$timeline as object | undefined),
    pointer: { area: 'task', taskId: sample.value?.id ?? null, recipeId: current.value?.id ?? null, variantId: activeVariant.value?.id ?? null },
    selection: { taskIds: [], task: null },
  },
}))
const previewExpressionSources = computed(() => JSON.stringify(layout.value
  ? [...new Set([...timelineRecipeExpressions(layout.value), ...timelineRecipeTooltipExpressions(layout.value)])]
  : []))
const previewExpressions = computed(() => new Map((JSON.parse(previewExpressionSources.value) as string[])
  .map(source => [source, compileComponentSFCExpression(source, { props: props.propNames, locals: ['$task', '$group', '$timeline'] }).value])))
watch([() => props.recipeIndex, current], ([index, recipe], [previousIndex, previous]) => {
  error.value = ''
  const sameRecipe = index === previousIndex || Boolean(recipe?.id && recipe.id === previous?.id)
  const sameRecipeId = sameRecipe && recipe?.id === previous?.id
  jsonDirty.value = jsonDirty.value && sameRecipeId
  if (!recipe) {
    layout.value = undefined
    return
  }
  fields.value = { id: recipe.id, name: recipe.name, kind: recipe.kind, when: recipe.when }
  try {
    const next = parseLayout(recipe.json)
    const keepJson = sameRecipeId && (jsonDirty.value || JSON.stringify(next) === JSON.stringify(layout.value))
    layout.value = next
    if (!keepJson) {
      json.value = JSON.stringify(layout.value, null, 2)
    }
  }
  catch (cause) {
    layout.value = undefined
    if (!jsonDirty.value) {
      json.value = recipe.json
    }
    error.value = message(cause)
  }
}, { immediate: true })

function read(event: Event): string {
  return (event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value
}

function message(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause)
}

function parseLayout(source: string): TimelineRecipeLayout {
  const value: unknown = JSON.parse(source)
  validateTimelineRecipeLayout(value)
  return value
}

function overrideRecipe(profile: string) {
  const inherited = chart.value?.editableRecipes?.[profile]
  const matched = intervals.value.find(task => chart.value?.profileByTask.get(task.id) === profile)
  const kind = inherited
    ? inherited.kind ?? ''
    : (matched ? matched.kind : profile) ?? ''
  const target = inherited?.target ?? (matched && timelineIntervalRecipeTarget(matched)) ?? 'task'
  const when = inherited?.when ?? ''
  if (inherited) {
    const existing = props.recipes.findIndex(item => (item.target ?? 'task') === target && item.kind === kind && item.when === when)
    if (existing >= 0) {
      emit('selectRecipe', existing)
      if (matched) {
        taskId.value = matched.id
      }
      return
    }
  }
  const result = props.createRecipe({ name: inherited?.name || profile, target, kind, when, recipe: inherited?.recipe ?? createTimelineRecipeLayout() })
  if (!result && matched) {
    taskId.value = matched.id
  }
  error.value = result ?? ''
}

function apply(next: TimelineRecipeLayout | undefined = layout.value): boolean {
  if (!next || !current.value) {
    return false
  }
  try {
    validateTimelineRecipeLayout(next)
    const data = Object.fromEntries(Object.entries(fields.value).map(([key, value]) => [key, value.trim()])) as typeof fields.value
    const result = props.patch(current.value.sourceRange.start, { ...data, selectionHighlight: current.value.selectionHighlight, target: current.value.target, recipe: next, paused: current.value.paused })
    error.value = result ?? ''
    return !result
  }
  catch (cause) {
    error.value = message(cause)
    return false
  }
}

function commitLayout(next: TimelineRecipeLayout): boolean {
  if (!apply(next)) {
    return false
  }
  layout.value = next
  json.value = JSON.stringify(next, null, 2)
  return true
}

function commitVariant(id: string, patch: Partial<TimelineRecipeLayoutVariant>): boolean {
  if (!layout.value || !variants.value.some(variant => variant.id === id)) {
    return false
  }
  return commitLayout({
    ...layout.value,
    variants: variants.value.map(item => item.id === id ? { ...item, ...patch } : item),
  })
}

function changeJson(source: string) {
  json.value = source
  jsonDirty.value = true
  try {
    const next = parseLayout(source)
    if (JSON.stringify(next) === JSON.stringify(layout.value) || apply(next)) {
      layout.value = next
      jsonDirty.value = false
      error.value = ''
    }
  }
  catch (cause) {
    error.value = message(cause)
  }
}

function evaluateSampleExpression(source: string): unknown {
  const value = previewExpressions.value.get(source)
  if (!value || value.kind === 'literal') {
    return value?.value
  }
  const context = chart.value?.expressionContext
  return evaluateComponentSFCExpression(value.expression, {
    props: context?.props ?? conditionBindings.value.props,
    locals: { ...context?.locals, $task: sampleTask.value, $group: conditionBindings.value.$group, $timeline: tooltipBindings.value.$timeline },
    context: context?.context ?? Endge.context.runtimeSnapshot(),
    host: context?.host ?? null,
    dataScope: context?.dataScope ?? null,
    translate: context?.translate,
  })
}

function taskLabel(task: typeof tasks.value[number]): string {
  const title = timelineRecipeField(task, 'title') ?? timelineRecipeField(task, 'name')
  return [title || task.id, task.kind].filter(Boolean).join(' · ')
}
</script>

<template>
  <Teleport v-if="configurationHost" :to="configurationHost">
    <div class="grid min-w-0 gap-4">
      <TimelineSettingsGroup v-if="showPreset && !current && selectedPreset" :title="$t('timelineEditor.recipes.fromPreset', { preset: selectedPreset })">
        <div v-for="profile in chart?.profiles" :key="profile" class="flex min-h-8 min-w-0 items-center justify-between gap-2 rounded-md px-2 text-[13px] hover:bg-muted/50">
          <div class="min-w-0 truncate">
            <span v-if="chart?.editableRecipes?.[profile]?.name" class="mr-2">{{ chart.editableRecipes[profile]?.name }}</span>
            <code class="font-mono text-[11px] text-muted-foreground">{{ profile }}</code>
            <span v-if="chart?.defaultProfile === profile" class="ml-2 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">{{ $t('timelineEditor.default') }}</span>
            <span
              v-if="kinds.some(kind => tasks.some(task => task.kind === kind && chart?.profileByTask.get(task.id) === profile))"
              class="ml-2 text-muted-foreground"
            >
              {{ kinds.filter(kind => tasks.some(task => task.kind === kind && chart?.profileByTask.get(task.id) === profile)).join(', ') }}
            </span>
          </div>
          <Button size="sm" variant="ghost" class="h-7 shrink-0 px-2 text-xs text-muted-foreground hover:text-foreground" @click="overrideRecipe(profile)">
            {{ $t('timelineEditor.recipes.override') }}
          </Button>
        </div>
        <p v-if="!chart?.profiles.length" class="px-2 text-xs text-muted-foreground">
          {{ chart?.presetResolved ? $t('timelineEditor.recipes.emptyPreset') : $t('timelineEditor.recipes.noInherited') }}
        </p>
      </TimelineSettingsGroup>

      <p v-if="previewError" class="rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground" role="status">
        {{ previewError }}
      </p>
      <div v-if="current" class="grid min-w-0 gap-4">
        <TimelineSettingsGroup v-if="variantId === undefined" v-model:open="mainOpen" :title="$t('documentMetadata.general')">
          <TimelineSettingsRow :label="$t('timelineEditor.id')" :for="`${idPrefix}-recipe-id`">
            <Input
              :id="`${idPrefix}-recipe-id`" v-model="fields.id"
              class="h-8 w-full min-w-0 font-mono text-sm font-normal text-foreground md:text-sm @md/settings:w-[clamp(14rem,60%,26rem)]" @change="apply()"
            />
          </TimelineSettingsRow>
          <TimelineSettingsRow :label="$t('timelineEditor.recipes.name')" :for="`${idPrefix}-recipe-name`">
            <Input
              :id="`${idPrefix}-recipe-name`" v-model="fields.name"
              class="h-8 w-full min-w-0 text-sm font-normal text-foreground md:text-sm @md/settings:w-[clamp(14rem,60%,26rem)]" @change="apply()"
            />
          </TimelineSettingsRow>
          <TimelineSettingsRow :label="$t('timelineEditor.recipes.kind')" :for="`${idPrefix}-recipe-kind`">
            <Input
              :id="`${idPrefix}-recipe-kind`" v-model="fields.kind"
              class="h-8 w-full min-w-0 font-mono text-sm font-normal text-foreground md:text-sm @md/settings:w-[clamp(14rem,60%,26rem)]" @change="apply()"
            />
          </TimelineSettingsRow>
          <TimelineSettingsRow stacked :label="$t('timelineEditor.recipes.optionalCondition')">
            <TimelineRecipeExpressionInput
              v-model="fields.when" :bindings="conditionBindings"
              :label="$t('timelineEditor.recipes.optionalCondition')" :description="$t('timelineEditor.recipes.conditionValueHint')"
              placeholder="$task.delayMs > 0" @commit="apply()"
            />
          </TimelineSettingsRow>
        </TimelineSettingsGroup>
        <div v-if="layout && (!variants.length || variantId !== undefined)" class="grid min-w-0 gap-3">
          <p v-if="jsonDirty" class="text-xs text-muted-foreground">
            {{ $t('timelineEditor.recipes.pendingJson') }}
          </p>
          <TimelineRecipeLayoutVariantEditor
            v-if="activeVariant" :key="`${current.id}:${activeVariant.id}`"
            :variant="activeVariant" :disabled="jsonDirty" :bindings="conditionBindings" :instants="acceptedFields.instant"
            :task="sampleTask" :height="taskHeight" :evaluate="evaluateSampleExpression"
            :commit="commitVariant" @error="error = $event"
          />
          <section v-else class="grid min-w-0 gap-2" :class="{ 'rounded-lg border border-border/70 bg-muted/30 p-2.5': variantId === null }">
            <div v-if="variantId === null">
              <h3 class="text-sm font-semibold">
                {{ $t('timelineEditor.recipes.baseVariant') }}
              </h3>
              <p class="text-xs text-muted-foreground">
                {{ $t('timelineEditor.recipes.baseLayoutHint') }}
              </p>
            </div>
            <TimelineRecipeLayoutEditor
              :key="current.id" :layout="layout" :disabled="jsonDirty" :bindings="conditionBindings" :instants="acceptedFields.instant"
              :task="sampleTask" :height="taskHeight" :evaluate="evaluateSampleExpression" :commit="commitLayout"
              @error="error = $event"
            />
          </section>
        </div>
        <TimelineScopedTooltipEditor
          v-if="recipeTooltip && recipeTarget !== 'background'"
          :key="`${current.id}:${variantId === undefined ? 'recipe' : variantId === null ? 'base' : `variant:${variantId}`}`"
          :definition="recipeTooltip" :datum="sampleTask" :bindings="tooltipBindings" :disabled="jsonDirty"
          :evaluate="evaluateSampleExpression" :commit="value => commitTooltip(variantId, value)"
        />
      </div>
      <p v-if="error" role="alert" class="text-sm text-destructive">
        {{ error }}
      </p>
    </div>
  </Teleport>

  <TimelineSamplePreview
    v-if="current && layout"
    :host="previewSampleHost" :disabled="jsonDirty" :sample="sample" :choices="taskChoices"
    :label="sampleLabel" :json-label="sampleJsonLabel" :json-title="sampleWidgetTitle"
    :empty-label="previewError ? undefined : $t('timelineEditor.recipes.noExamples')"
    @select="taskId = $event"
  >
    <template #before>
      <TimelineSelectField
        v-if="previews.length > 1"
        class="w-32 max-w-full" :model-value="chartKey" :label="$t('timelineEditor.chart')"
        :options="previews.map(preview => ({ value: preview.chartKey, label: preview.chartKey }))"
        @update:model-value="chartKey = $event"
      />
    </template>
    <div v-if="sampleGroupId && chart?.setGroupExpanded" class="flex flex-wrap gap-1">
      <Button type="button" variant="ghost" size="sm" class="h-7 px-2 text-xs text-muted-foreground hover:text-foreground" @click="chart?.setGroupExpanded?.(sampleGroupId, false)">
        {{ $t('timelineEditor.recipes.collapseSampleGroup') }}
      </Button>
      <Button type="button" variant="ghost" size="sm" class="h-7 px-2 text-xs text-muted-foreground hover:text-foreground" @click="chart?.setGroupExpanded?.(sampleGroupId, true)">
        {{ $t('timelineEditor.recipes.expandSampleGroup') }}
      </Button>
    </div>
  </TimelineSamplePreview>

  <Teleport v-if="jsonHost" :to="jsonHost">
    <section class="flex min-h-0 flex-1 flex-col gap-3 p-3">
      <header class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-sm font-semibold">
          {{ $t('timelineEditor.recipes.jsonPanel') }}
        </h2>
      </header>
      <template v-if="current">
        <textarea
          :aria-label="$t('timelineEditor.recipes.recipeJson')"
          :value="json"
          spellcheck="false"
          class="min-h-48 w-full flex-1 resize-none rounded-md border bg-background p-2.5 font-mono text-xs leading-relaxed outline-none focus-visible:ring-1 focus-visible:ring-ring"
          @input="changeJson(read($event))"
        />
        <Button v-if="jsonDirty && layout" size="sm" variant="ghost" class="self-start" @click="json = JSON.stringify(layout, null, 2); jsonDirty = false; error = ''">
          {{ $t('timelineEditor.recipes.discardJson') }}
        </Button>
        <p v-if="error" role="alert" class="text-xs text-destructive">
          {{ error }}
        </p>
      </template>
    </section>
  </Teleport>
</template>
