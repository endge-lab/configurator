<script setup lang="ts">
import type { ComponentSFCTimelineColumnSource, ComponentSFCTimelineRecipeSource, ComponentSFCTimelineVisualNode, ComponentSFCVisualAttribute, TimelineAppearanceSelection, TimelineConfiguredMarker, TimelineGroupAppearance, TimelineGroupColumnAppearance, TimelineGroupingSettings, TimelineInteractionAppearance, TimelineMarkerSettings, TimelinePersonalMarkerVariant, TimelinePresetDefinition, TimelinePresetLocalState, TimelinePresetRecipe, TimelineRecipeLayout, TimelineRecipeLayoutVariant, TimelineRecipeTarget, TimelineRecipeTooltip, TimelineSortSettings, TimelineTooltipDefinition, TimelineTooltipLayoutVariant, TimelineTooltipRule, TimelineTooltipSettings, TimelineTooltipTiming } from '@endge/core'
import type { TimelinePreviewSelection, TimelineRecipeChartPreview, TimelineTimeScalePresentation } from '@endge/ui-vue'
import type { ComponentPublicInstance } from 'vue'
import type { TimelineSettingsField as Field } from './timeline-settings-field'
import { compileComponentSFC, compileComponentSFCExpression, createTimelineGroupCellRecipeLayout, createTimelineRecipeLayout, createTimelineTooltipDefinition, Endge, evaluateComponentSFCExpression, isTimelineMarkerExpression, listTimelineConfiguredMarkers, listTimelinePersonalMarkerVariants, MAX_TIMELINE_TOOLTIP_DELAY, MAX_TIMELINE_TOOLTIP_LAYOUT_VARIANTS, mergeTimelineMarkerSettings, parseComponentSFC, patchComponentSFCTimelineColumns, patchComponentSFCTimelineRecipe, patchComponentSFCTimelineSource, readComponentSFCTranslationFallback, readTimelineTooltipSettings, resolveTimelinePresetValue, resolveTimelineTooltipTiming, timelinePresetAttributes, timelinePresetLocalState, timelinePresetManagedPaths, timelinePresetManages, timelinePresetStateKey, timelineRecipeField, timelineTooltipRecipe, validateTimelineRecipeLayout } from '@endge/core'
import { compatibleTimelinePresetSettings, listTimelinePresets, resolveTimelineGrid, resolveTimelinePresetContribution, timelinePreviewFocusKey, timelinePreviewGroupsHiddenKey, timelinePreviewInteractionKey, timelinePreviewSelectionKey, timelineRecipePreviewKey } from '@endge/ui-vue'
import { createReusableTemplate, useElementSize, useMediaQuery } from '@vueuse/core'
import { ArrowDown, ArrowUp, ChevronDown, Clock3, CodeXml, Copy, CornerDownRight, Eye, Flag, Grid2x2, GripVertical, List, ListFilter, ListTree, MessageSquareText, MousePointer2, MoveHorizontal, PanelBottom, PanelLeft, Plus, RotateCcw, Settings, Settings2, Trash2, Upload } from 'lucide-vue-next'
import { ContextMenuContent, ContextMenuItem, ContextMenuPortal, ContextMenuRoot, ContextMenuTrigger, PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger, SplitterGroup, SplitterPanel, SplitterResizeHandle } from 'reka-ui'
import { computed, nextTick, onScopeDispose, provide, ref, shallowReactive, shallowRef, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useConfiguratorSession } from '@/features/configurator-session/ui/configurator-session-context'
import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'
import { componentPreviewTranslation } from '@/features/endge-ide/services/preview-runtime/component-preview-translation'
import { useTimelineVisualPreview } from '@/features/endge-ide/services/preview-runtime/timeline-visual-preview'
import { resolveEndgeTypeDefinition } from '@/features/endge-ide/services/types/type-definition-resolver'
import { SearchableSelect } from '@/features/endge-ide/ui/components/searchable-select'
import SettingsNavigationPanel from '@/features/endge-ide/ui/components/settings/SettingsNavigationPanel.vue'
import EndgeAdapterRoot from '@/features/endge-ide/ui/runtime/EndgeAdapterRoot'
import { useConfiguratorState } from '@/shared/tools/use-configurator-state'
import { timelinePresetOwnerKey } from './timeline-preset-settings'
import { provideTimelinePreviewSource } from './timeline-preview-edits'
import TimelineBindingInput from './TimelineBindingInput.vue'
import TimelineBoundValue from './TimelineBoundValue.vue'
import TimelineFieldControl from './TimelineFieldControl.vue'
import TimelineGridEditor from './TimelineGridEditor.vue'
import TimelineGroupCellRecipeEditor from './TimelineGroupCellRecipeEditor.vue'
import TimelineInteractionAppearanceEditor from './TimelineInteractionAppearanceEditor.vue'
import TimelineMarkersEditor from './TimelineMarkersEditor.vue'
import TimelineNavigationPauseAction from './TimelineNavigationPauseAction.vue'
import TimelineNavigationPaused from './TimelineNavigationPaused.vue'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelinePersonalMarkerEditor from './TimelinePersonalMarkerEditor.vue'
import TimelinePresetPublishDialog from './TimelinePresetPublishDialog.vue'
import TimelineRecipesEditor from './TimelineRecipesEditor.vue'
import TimelineRowGroupingEditor from './TimelineRowGroupingEditor.vue'
import TimelineSamplePreview from './TimelineSamplePreview.vue'
import TimelineScrollbarsEditor from './TimelineScrollbarsEditor.vue'
import TimelineSelectField from './TimelineSelectField.vue'
import TimelineSelectionAppearanceEditor from './TimelineSelectionAppearanceEditor.vue'
import TimelineSettingsGroup from './TimelineSettingsGroup.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'
import TimelineSettingsSection from './TimelineSettingsSection.vue'
import TimelineSnapEditor from './TimelineSnapEditor.vue'
import TimelineSortRulesEditor from './TimelineSortRulesEditor.vue'
import TimelineTimeScaleAppearance from './TimelineTimeScaleAppearance.vue'
import TimelineTimeScaleEditor from './TimelineTimeScaleEditor.vue'
import TimelineTooltipEditor from './TimelineTooltipEditor.vue'
import TimelineZoomLimits from './TimelineZoomLimits.vue'
import { useTimelineSettingsReorder } from './use-timeline-settings-reorder'

interface Column {
  id: string
  field: string
  title?: string
  width?: number
  sortable?: boolean
  paused?: boolean
  valueExpression?: string
  titleExpression?: string
  authored?: ComponentSFCTimelineColumnSource['attributes']
}

interface TimelineEditorViewState {
  activeSection: string
  chartIndex?: number
  chartKey?: string
  appearanceColumnId?: string
  columnsExpanded?: boolean
  sidebarWidth: number
  previewOpen?: boolean
  previewGroupsHidden: boolean
  tooltipPreviewPins?: Record<string, true>
  constructorOpen: boolean
  jsonOpen: boolean
  markersTab?: 'configured' | 'user'
  markersExpanded?: boolean
  personalMarkersExpanded?: boolean
  sortingTab: 'groups' | 'tasks' | 'columns'
  filteringTab?: 'groups' | 'tasks'
  recipeSampleTask: string
  columnSampleGroup?: string
}

const props = defineProps<{
  source: string
  identity: string
  projection: ComponentSFCTimelineVisualNode
  toolbarHost?: HTMLElement | null
}>()
const emit = defineEmits<{ 'update:source': [source: string], 'openSource': [offset: number] }>()

const configurationSections = {
  'options': 'options',
  'column-presentation': 'columnPresentation',
  'group-appearance': 'groupAppearance',
  'interaction-appearance': 'interactionAppearance',
  'marker-settings': 'markers',
  'sort-settings': 'sorting',
  'grouping': 'grouping',
  'tooltip-settings': 'tooltips',
} as const

const splitterPanelIds = {
  settings: 'timeline-settings-panel',
  json: 'timeline-json-panel',
  preview: 'timeline-preview-panel',
}
const { t } = useI18n()
const columnSettingsTab = 'columns-settings'
const markerSettingsTab = 'markers-configured'
const personalMarkerTabPrefix = 'marker-personal-'
const markerTabPrefix = 'marker-rule-'
interface TimelineOptionSection {
  id: string
  label: string
  path?: string
  icon: typeof Clock3
  fields: Field[]
}

const [DefineSettingsMenu, SettingsMenu] = createReusableTemplate()
const [DefineOptionFields, OptionFields] = createReusableTemplate<{ section: TimelineOptionSection }>()
const [DefineSortEditor, SortEditor] = createReusableTemplate<{
  section: 'filters' | 'group-order' | 'task-order' | 'column'
  columnId?: string
}>()
const [DefineInheritedRecipe, InheritedRecipe] = createReusableTemplate<{
  entry: InheritedRecipeEntry
}>()

interface InheritedRecipeEntry {
  tab: string
  id: string
  name: string
  target?: TimelineRecipeTarget
  kind: 'recipe' | 'tooltip'
  paused: boolean
  authorPaused: boolean
  configuration: TimelinePresetRecipe | TimelineTooltipRule
}
const wideSettings = useMediaQuery('(min-width: 64rem)')
const settingsMenuOpen = ref(false)
const recipeContextMenuHost = ref<HTMLElement | null>(null)
const view = useConfiguratorState<TimelineEditorViewState>(`configurator.timeline.editor.${props.identity}`, {
  activeSection: 'general',
  sidebarWidth: 216,
  previewGroupsHidden: false,
  constructorOpen: true,
  jsonOpen: false,
  sortingTab: 'groups',
  recipeSampleTask: '',
})
const activeSection = computed({
  get: () => {
    if (view.value.activeSection === 'markers') {
      return view.value.markersTab === 'user' ? markerSettingsTab : 'markers-configured'
    }
    return view.value.activeSection
  },
  set: (section) => {
    if (view.value.previewOpen === undefined && opensPreviewByDefault(section)) {
      view.value.previewOpen = true
    }
    view.value.activeSection = section
  },
})
const tooltipListOpen = ref(false)
const draggedTooltip = shallowRef<{ id: string, parent?: string, source: string }>()
const tooltipLayoutSelection = shallowRef<{ tab: string, id: string | null }>()
const tooltipHost = ref<HTMLElement | null>(null)
const tooltipSettingsTab = 'tooltip-settings'
const tooltipSettings = computed<TimelineTooltipSettings>(() => {
  const authored = literal('tooltip-settings')
  if (authored != null) {
    try {
      return readTimelineTooltipSettings(authored)
    }
    catch {
      // Compilation reports invalid authored settings.
    }
  }
  return { rules: [] }
})
const tooltipTimingFields = computed(() => [
  { key: 'delay', label: t('timelineEditor.tooltips.delay') },
  { key: 'hideDelay', label: t('timelineEditor.tooltips.hideDelay') },
] as const)
const tooltipTimingId = useId()
const tooltipEntries = computed(() => tooltipSettings.value.rules.map((rule) => {
  const variants = rule.variants ?? []
  return {
    tab: `tooltip-rule-${rule.id}`,
    id: rule.id,
    name: rule.name,
    definition: rule,
    layouts: variants.length ? [{ id: null, name: t('timelineEditor.recipes.baseVariant'), paused: rule.basePaused }, ...variants] : [],
  }
}))
const filteringTab = computed({
  get: () => view.value.filteringTab ?? 'groups',
  set: (tab: 'groups' | 'tasks') => { view.value.filteringTab = tab },
})
provide(timelinePreviewInteractionKey, ref(true))
provide(timelinePreviewGroupsHiddenKey, computed(() => view.value.previewGroupsHidden))
const previewOpen = computed({
  get: () => view.value.previewOpen ?? (props.projection.tag === 'TimelineGroup' || opensPreviewByDefault(activeSection.value)),
  set: (open) => { view.value.previewOpen = open },
})
const settingsBody = ref<HTMLElement>()
const recipeHost = ref<HTMLElement | null>(null)
const presetProfilesHost = ref<HTMLElement | null>(null)
const publication = ref<Omit<TimelinePresetDefinition, 'name'>>()
const copyConfirmation = shallowRef<{ source: string, selection: typeof chartSelection.value, definition: TimelinePresetDefinition, entry: typeof resolvedPreset.value }>()
const copyOpen = computed({ get: () => Boolean(copyConfirmation.value), set: (open) => {
  if (!open) {
    copyConfirmation.value = undefined
  }
} })
const published = ref('')
const { state: sessionState } = useConfiguratorSession()
const mayPublish = computed(() => sessionState.value.status === 'authenticated' && sessionState.value.session.platformAdmin)
const jsonHost = ref<HTMLElement | null>(null)
const previewHost = ref<HTMLElement | null>(null)
const previewSampleHost = ref<HTMLElement | null>(null)
const { width: settingsWidth } = useElementSize(settingsBody)
const storedLayout = useConfiguratorState<Record<string, string>>('configurator.timeline.settings-layout', {})
function readPreviousSplitterLayout(): string | null {
  // Старые раскладки сохраняли размеры в порядке «Конструктор, JSON, Предпросмотр».
  const panelIds = [splitterPanelIds.settings, splitterPanelIds.json, splitterPanelIds.preview]
  const layouts: Record<string, { layout: number[] }> = {}
  for (const orientation of ['vertical', 'horizontal']) {
    try {
      const legacy: typeof layouts = JSON.parse(storedLayout.value[`reka:timeline-workspace-${orientation}`] ?? '{}')
      for (const [key, value] of Object.entries(legacy)) {
        const ids = Array.from(key.matchAll(/(?:^|,)([1-3]):\{/g), ([, order]) => panelIds[Number(order) - 1])
        if (ids.length) {
          layouts[ids.sort().join(',')] = value
        }
      }
    }
    catch {
      // Повреждённая раскладка не должна мешать открытию редактора.
    }
  }
  try {
    Object.assign(layouts, JSON.parse(storedLayout.value['reka:timeline-editor'] ?? '{}'))
  }
  catch {
    // Используем доступные раскладки прежних версий.
  }
  for (const [key, state] of Object.entries(layouts)) {
    const ids = key.split(',')
    const sizes = state?.layout
    if (ids.includes(splitterPanelIds.json) && ids.includes(splitterPanelIds.preview)
      && Array.isArray(sizes) && sizes.length === ids.length) {
      state.layout = [...sizes.slice(0, -2), sizes[sizes.length - 1], sizes[sizes.length - 2]]
    }
  }
  return Object.keys(layouts).length ? JSON.stringify(layouts) : null
}

const splitterStorage = {
  getItem: (key: string) => storedLayout.value[key] ?? readPreviousSplitterLayout(),
  setItem: (key: string, value: string) => {
    if (storedLayout.value[key] !== value) {
      storedLayout.value = { ...storedLayout.value, [key]: value }
    }
  },
}
const previewId = useId()
const chartIndex = computed(() => {
  const index = view.value.chartIndex
  return typeof index === 'number' && props.projection.charts[index] ? index : undefined
})
const error = ref('')
const selected = computed(() => props.projection.charts[chartIndex.value ?? -1] ?? props.projection)
const groupSelected = computed(() => selected.value.tag === 'TimelineGroup')
const activeTooltip = computed(() => !groupSelected.value ? tooltipEntries.value.find(entry => entry.tab === activeSection.value) : undefined)
const activeTooltipLayout = computed(() => {
  const selection = tooltipLayoutSelection.value
  const tooltip = activeTooltip.value
  return tooltip && selection?.tab === tooltip.tab
    ? tooltip.layouts.find(layout => layout.id === selection.id)
    : undefined
})
const tooltipSettingsOpen = computed(() => !groupSelected.value && activeSection.value === tooltipSettingsTab)
const chartSelection = computed({
  get: () => groupSelected.value ? 'group' : chartIndex.value,
  set: (value) => {
    const index = typeof value === 'number' ? value : undefined
    if (index !== chartIndex.value) {
      view.value.appearanceColumnId = undefined
      view.value.chartIndex = index
      view.value.chartKey = undefined
      if (index !== undefined && activeSection.value.startsWith('column-')) {
        activeSection.value = 'columns'
      }
    }
  },
})
const tooltipPreviewPinned = computed({
  get: () => view.value.tooltipPreviewPins?.[tooltipPreviewPinKey(activeSection.value)] === true,
  set: pinned => setTooltipPreviewPinned(activeSection.value, pinned),
})

function tooltipPreviewPinKey(tab: string): string {
  return `${chartSelection.value ?? 'root'}:${tab}`
}

function setTooltipPreviewPinned(tab: string, pinned: boolean): void {
  const key = tooltipPreviewPinKey(tab)
  if (pinned) {
    view.value.tooltipPreviewPins = { ...view.value.tooltipPreviewPins, [key]: true }
  }
  else if (view.value.tooltipPreviewPins) {
    delete view.value.tooltipPreviewPins[key]
  }
}

const moduleRevision = ref(0)
onScopeDispose(Endge.runtime.modules.subscribe(() => moduleRevision.value++))
onScopeDispose(Endge.configuration.subscribe(() => moduleRevision.value++))
const moduleScope = computed(() => EndgeIDE.runtimePreview.selectedEntry.value?.selectedModuleScope(props.identity))
const presets = computed(() => {
  void moduleRevision.value
  return listTimelinePresets(moduleScope.value)
})
const applicationPreset = computed(() => {
  void moduleRevision.value
  return Endge.configuration.isResolved ? Endge.configuration.current.defaultTimelinePreset : undefined
})
const previewCharts = shallowReactive(new Map<string, TimelineRecipeChartPreview>())
const chartInstances = computed(() => [...previewCharts.values()].filter(chart => chart.sourceStart === selected.value.sourceRange.start))
const focusedInstance = computed(() => chartInstances.value.find(chart => chart.chartKey === view.value.chartKey) ?? chartInstances.value[0])
const chartPreviews = computed(() => focusedInstance.value ? [focusedInstance.value] : [])
const chartChoices = computed(() => props.projection.charts.flatMap<{ value: string, label: string, index: number, chartKey?: string }>((chart, index) => {
  const instances = [...previewCharts.values()].filter(instance => instance.sourceStart === chart.sourceRange.start)
  return instances.length
    ? instances.map(instance => ({
        value: JSON.stringify([index, instance.chartKey]),
        label: instance.title ?? (instances.length > 1 ? instance.chartKey : chartLabel(chart, index)),
        index,
        chartKey: instance.chartKey,
      }))
    : [{ value: String(index), label: chartLabel(chart, index), index, chartKey: undefined }]
}))
const chartChoice = computed(() => chartIndex.value === undefined
  ? 'group'
  : chartChoices.value.find(choice => choice.index === chartIndex.value && choice.chartKey === focusedInstance.value?.chartKey)?.value ?? String(chartIndex.value))
const previewSelection = shallowRef<TimelinePreviewSelection & { chartKey: string }>()
provide(timelinePreviewFocusKey, computed(() => chartIndex.value === undefined
  ? undefined
  : { sourceStart: selected.value.sourceRange.start, chartKey: focusedInstance.value?.chartKey }))

function chooseChart(value: string): void {
  const choice = chartChoices.value.find(option => option.value === value)
  chartSelection.value = choice?.index ?? 'group'
  view.value.chartKey = choice?.chartKey
  previewSelection.value = undefined
  previewOpen.value = true
}
const selectedPreviewSample = computed(() => {
  const selection = previewSelection.value
  if (!selection) {
    return
  }
  const source = [...previewCharts.values()].find(chart => chart.chartKey === selection.chartKey)?.sourceData
  if (!source) {
    return
  }
  const collection = {
    task: source.tasks,
    summary: source.tasks,
    background: source.backgrounds,
    group: source.groups,
    point: source.points,
    link: source.links,
  }[selection.kind]
  const sample = collection?.find(item => item?.id === selection.id)
  if (!sample) {
    return
  }
  const kindLabel = {
    task: t('timelineEditor.recipes.selectionKindTask'),
    summary: t('timelineEditor.recipes.selectionKindSummary'),
    background: t('timelineEditor.recipes.selectionKindBackground'),
    group: t('timelineEditor.recipes.selectionKindGroup'),
    point: t('timelineEditor.recipes.selectionKindPoint'),
    link: t('timelineEditor.recipes.selectionKindLink'),
  }[selection.kind]
  const title = ['title', 'label', 'name'].map(key => timelineRecipeField(sample, key)).find(value => typeof value === 'string' && value.trim())
  return { sample, label: `${title ?? sample.id} · ${kindLabel}` }
})
const timeScaleEditor = shallowRef<InstanceType<typeof TimelineTimeScaleEditor> | null>(null)
function bindTimeScaleEditor(instance: Element | ComponentPublicInstance | null): void {
  timeScaleEditor.value = instance as typeof timeScaleEditor.value
}
const explicitPreset = computed(() => literal('preset'))
const effectivePresetName = computed(() => binding('preset')
  ? chartPreviews.value[0]?.presetName
  : explicitPreset.value ?? applicationPreset.value)
const resolvedPreset = computed(() => {
  void moduleRevision.value
  const name = effectivePresetName.value
  return typeof name === 'string' && name
    ? resolveTimelinePresetContribution(moduleScope.value ?? null, name, !attribute('preset'))
    : undefined
})
const preset = computed(() => resolvedPreset.value?.value.descriptor ?? presets.value.find(item => item.name === effectivePresetName.value))
const recipePresetName = computed(() => preset.value?.label ?? String(effectivePresetName.value ?? ''))
const inheritedDefinition = computed(() => resolvedPreset.value?.value.definition)
const presetKey = computed(() => timelinePresetStateKey(effectivePresetName.value, resolvedPreset.value?.reference?.identity))
const presetStates = computed(() => record(literal('preset-state')))
const presetState = computed(() => timelinePresetLocalState(presetStates.value, presetKey.value))
const inheritedEntries = computed<InheritedRecipeEntry[]>(() => {
  if (groupSelected.value) {
    return []
  }
  return [
    ...(inheritedDefinition.value?.recipes ?? []).map(recipe => ({
      tab: `preset-recipe-${recipe.id}`,
      id: recipe.id,
      name: recipe.name || recipe.id,
      kind: 'recipe' as const,
      target: recipe.target ?? 'task',
      authorPaused: recipe.paused === true,
      paused: recipe.paused === true || Boolean(presetState.value?.pausedRecipes?.includes(recipe.id)),
      configuration: recipe,
    })),
    ...(inheritedDefinition.value?.tooltips?.rules ?? []).map(rule => ({
      tab: `preset-tooltip-${rule.id}`,
      id: rule.id,
      name: rule.name || rule.id,
      kind: 'tooltip' as const,
      authorPaused: rule.paused === true,
      paused: rule.paused === true || Boolean(presetState.value?.pausedTooltips?.includes(rule.id)),
      configuration: rule,
    })),
  ]
})
const activeInheritedEntry = computed(() => inheritedEntries.value.find(entry => entry.tab === activeSection.value))
const managedPaths = computed(() => timelinePresetManagedPaths(inheritedDefinition.value, resolvedPreset.value?.value.descriptor.managed))
const activePresetPreview = computed(() => chartPreviews.value.find(chart =>
  chart.presetName === effectivePresetName.value && chart.presetModuleVersion === resolvedPreset.value?.reference?.version,
))
const inheritedOptions = computed(() => mergeOptionRecords(activePresetPreview.value?.presetOptions, inheritedDefinition.value?.options))
const options = computed(() => record(literal('options')))
const effectiveOptions = computed(() => record(resolveTimelinePresetValue(inheritedOptions.value, options.value, managedPaths.value, 'options')))
const inheritedColumns = computed(() => manages('columns') || manages('options.groups.columns'))
function manages(path: string): boolean {
  return timelinePresetManages(managedPaths.value, path)
}
function owner(path: string): string | undefined {
  return manages(path) ? recipePresetName.value : undefined
}
provide(timelinePresetOwnerKey, owner)
const tooltipTiming = computed(() => resolveTimelineTooltipTiming({
  rules: [],
  timing: effectiveTooltipTiming(),
}))
function effectiveTooltipTiming(): TimelineTooltipTiming | undefined {
  const local = tooltipSettings.value.timing
  const inherited = inheritedDefinition.value?.tooltips?.timing
  const timing = resolveTimelinePresetValue(inherited, local, managedPaths.value, 'tooltips.timing')
  return timing ? { ...resolveTimelineTooltipTiming({ rules: [] }), ...record(timing) } : undefined
}
function optionPath(path: string | undefined, key: string): string {
  return ['options', path, key].filter(Boolean).join('.')
}
function effectiveAttribute(key: string): unknown {
  if (key === 'timezone' && manages('options.timezone')) {
    return inheritedOptions.value.timezone
  }
  const presetValue = inheritedDefinition.value?.attributes?.[key as keyof NonNullable<TimelinePresetDefinition['attributes']>]
    ?? (key === 'height' ? activePresetPreview.value?.presetHeight : undefined)
  return resolveTimelinePresetValue(presetValue, literal(key), managedPaths.value, `attributes.${key}`)
}
function pauseInherited(entry: InheritedRecipeEntry, paused: boolean): void {
  if (!presetKey.value || entry.authorPaused) {
    return
  }
  const field = entry.kind === 'recipe' ? 'pausedRecipes' : 'pausedTooltips'
  const ids = new Set(presetState.value?.[field])
  if (paused) {
    ids.add(entry.id)
  }
  else {
    ids.delete(entry.id)
  }
  setPresetState({ ...presetState.value, [field]: [...ids] })
}
function setPresetState(state: TimelinePresetLocalState): void {
  set('preset-state', { ...presetStates.value, [presetKey.value]: state })
}

const publicationTarget = computed(() => {
  const entry = resolvedPreset.value
  return entry?.reference ? { ...entry.reference, name: entry.value.descriptor.name } : undefined
})
const compileOptions = {
  resolveComponentTag: (tag: string) => Endge.program.resolveComponentTag(tag),
  resolveTypeDefinition: resolveEndgeTypeDefinition,
}
const previewSource = provideTimelinePreviewSource(() => props.source)
const compilation = computed(() => compileComponentSFC(previewSource.value, compileOptions))
const previewErrors = computed(() => compilation.value.diagnostics.filter(item => item.severity === 'error'))
const recipeSections = computed(() => {
  const idOccurrences = new Map<string, number>()
  return selected.value.recipes.map((recipe, index) => {
    const occurrence = idOccurrences.get(recipe.id) ?? 0
    idOccurrences.set(recipe.id, occurrence + 1)
    const { variants, basePaused, tooltip, baseTooltip } = readRecipeLayoutState(recipe.json)
    return {
      id: `recipe-${index}`,
      key: `${occurrence}:${recipe.id}`,
      index,
      target: recipe.target ?? 'task',
      label: recipe.name || recipe.id || t('timelineEditor.recipes.unnamed'),
      paused: recipe.paused,
      tooltip,
      layouts: variants.length ? [{ id: null, name: t('timelineEditor.recipes.baseVariant'), paused: basePaused, tooltip: baseTooltip }, ...variants] : [],
    }
  })
})
const recipeCategories = computed(() => ([
  { target: 'task', label: t('timelineEditor.recipes.targets.task'), add: t('timelineEditor.recipes.addTask') },
  { target: 'background', label: t('timelineEditor.recipes.targets.background'), add: t('timelineEditor.recipes.addBackground') },
  { target: 'summary', label: t('timelineEditor.recipes.targets.summary'), add: t('timelineEditor.recipes.addSummary') },
] as const).map(category => ({
  ...category,
  settingsTab: `recipe-category-${category.target}`,
  settingsLabel: t('timelineEditor.recipes.categorySettings', { category: category.label }),
  recipes: recipeSections.value.filter(recipe => recipe.target === category.target),
  inherited: inheritedEntries.value.filter(recipe => recipe.target === category.target),
})))
const expandedRecipeGroups = ref<Record<TimelineRecipeTarget, boolean>>({ task: false, background: false, summary: false })
const draggedRecipe = ref<{ index: number, source: string }>()
const recipeDropTarget = ref<TimelineRecipeTarget>()
const recipeIndex = computed(() => recipeSections.value.findIndex(section => section.id === activeSection.value))
const recipeOpen = computed(() => !groupSelected.value && recipeIndex.value !== -1)
const recipeTarget = computed(() => recipeOpen.value ? recipeSections.value[recipeIndex.value]?.target : undefined)
const activeRecipeCategory = computed(() => !groupSelected.value
  ? recipeCategories.value.find(category => category.settingsTab === activeSection.value)
  : undefined)
const presetSettingsOpen = computed(() => !groupSelected.value && activeSection.value === 'general')
const showJson = computed(() => recipeOpen.value && view.value.jsonOpen)
const settingsOpen = computed(() => !recipeOpen.value || view.value.constructorOpen || (!showJson.value && !previewOpen.value))
const panelCount = computed(() => Number(settingsOpen.value) + Number(showJson.value) + Number(previewOpen.value))
const splitDirection = computed(() => settingsWidth.value >= (panelCount.value === 3 ? 1_030 : 740) ? 'horizontal' : 'vertical')
const freezePane = computed(() => recipeOpen.value && panelCount.value === 1)
const previewEnabled = computed(() => previewOpen.value || Boolean(activeTooltip.value) || recipeOpen.value || Boolean(activeRecipeCategory.value) || activeSection.value === 'columns' || activeSection.value.startsWith('column-') || activeSection.value === columnSettingsTab || activeSection.value === 'grouping' || activeSection.value === 'tasks' || activeSection.value === 'filters' || activeSection.value === 'grid' || activeSection.value === 'scroll' || activeSection.value === 'interaction-appearance' || isMarkerSection(activeSection.value)
  || (presetSettingsOpen.value && Boolean(binding('preset'))) || (!groupSelected.value && Boolean(effectivePresetName.value)))
const {
  data: previewData,
  status: previewStatus,
  error: previewError,
} = useTimelineVisualPreview(
  () => props.identity,
  computed(() => ({ props: compilation.value.previewProps ?? {}, options: compilation.value.previewOptions })),
  previewEnabled,
  previewId,
)
const programRevision = ref(0)
onScopeDispose(Endge.program.subscribe(() => programRevision.value++))
const previewTranslate = computed(() => {
  if (!previewEnabled.value) {
    return undefined
  }
  void programRevision.value
  const instance = EndgeIDE.runtimePreview.selectedEntry.value?.renderables.value
    .find(item => item.kind === 'component-sfc' && item.runtime.entityIdentity === props.identity)
  if (instance?.kind === 'component-sfc') {
    return (key: string, fallback?: string) => instance.runtime.translate(key, fallback)
  }
  return componentPreviewTranslation(props.identity)
})
const previewPresetErrors = computed(() => [...new Set([...previewCharts.values()].flatMap(chart =>
  chart.presetError ? [chart.presetError] : [],
))])
provide(timelineRecipePreviewKey, (preview) => {
  const key = JSON.stringify([preview.sourceStart, preview.chartKey])
  previewCharts.set(key, preview)
  return () => {
    if (previewCharts.get(key) === preview) {
      previewCharts.delete(key)
    }
  }
})
provide(timelinePreviewSelectionKey, (chartKey, selection) => {
  if (selection) {
    previewSelection.value = { ...selection, chartKey }
  }
  else if (previewSelection.value?.chartKey === chartKey) {
    previewSelection.value = undefined
  }
})

function patchRecipe(
  start: number | undefined,
  value: ComponentSFCTimelineRecipeSource | null,
  position: 'replace' | 'after' = 'replace',
): string | null {
  try {
    const next = patchComponentSFCTimelineRecipe(props.source, selected.value.sourceRange.start, start, value, position)
    if (value) {
      const diagnostic = compileComponentSFC(next, compileOptions).diagnostics.find(item => item.severity === 'error')
      if (diagnostic) {
        return diagnostic.message
      }
    }
    if (props.source !== next) {
      emit('update:source', next)
    }
    return null
  }
  catch (cause) {
    return cause instanceof Error ? cause.message : String(cause)
  }
}

const recipeVariantSelection = shallowRef<{ recipeKey: string, variantId: string | null }>()
watch(chartIndex, () => {
  recipeVariantSelection.value = undefined
  tooltipLayoutSelection.value = undefined
}, { flush: 'sync' })

function openRecipe(index: number, variantId?: string | null): void {
  const recipe = recipeSections.value[index]
  activeSection.value = recipe?.id ?? 'general'
  recipeVariantSelection.value = recipe && variantId !== undefined ? { recipeKey: recipe.key, variantId } : undefined
  view.value.constructorOpen = true
}

function readRecipeLayoutState(json: string): Pick<TimelineRecipeLayout, 'basePaused' | 'tooltip' | 'baseTooltip'> & { variants: readonly TimelineRecipeLayoutVariant[] } {
  try {
    const layout = JSON.parse(json) as TimelineRecipeLayout
    return { variants: Array.isArray(layout.variants) ? layout.variants : [], basePaused: layout.basePaused, tooltip: layout.tooltip, baseTooltip: layout.baseTooltip }
  }
  catch {
    return { variants: [] }
  }
}

function changeRecipeLayout(index: number, change: (layout: TimelineRecipeLayout) => TimelineRecipeLayout): boolean {
  const recipe = selected.value.recipes[index]
  if (!recipe) {
    return false
  }
  try {
    const layout: unknown = JSON.parse(recipe.json)
    validateTimelineRecipeLayout(layout)
    const next = change(layout)
    const paused = !next.variants?.length && next.basePaused ? true : recipe.paused
    if (!next.variants?.length) {
      delete next.basePaused
      next.tooltip = next.baseTooltip ?? next.tooltip
      delete next.baseTooltip
    }
    error.value = patchRecipe(recipe.sourceRange.start, { ...recipe, paused, recipe: next }) ?? ''
    return !error.value
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause)
    return false
  }
}

const maxRecipeVariants = 32

function nextVariantNumber(variants: readonly { id: string }[]): number {
  let number = 1
  while (variants.some(variant => variant.id === `layout-${number}`)) {
    number++
  }
  return number
}

function duplicateName(name: string, existingNames: readonly string[]): string {
  let index = 1
  let copy = t('timelineEditor.recipes.copyName', { name })
  while (existingNames.includes(copy)) {
    copy = t('timelineEditor.recipes.numberedCopyName', { name, index: ++index })
  }
  return copy
}

function addRecipeVariant(index: number) {
  let id = ''
  if (changeRecipeLayout(index, ({ variants = [], basePaused, tooltip, baseTooltip, ...base }) => {
    const number = nextVariantNumber(variants)
    id = `layout-${number}`
    return { ...base, basePaused, tooltip, baseTooltip, variants: [...variants, { id, name: t('timelineEditor.recipes.variantName', { index: number }), recipe: base }] }
  })) {
    openRecipe(index, id)
    settingsMenuOpen.value = false
  }
}

function duplicateRecipeVariant(index: number, variantId: string | null) {
  let copyId = ''
  if (changeRecipeLayout(index, ({ variants = [], basePaused, tooltip, baseTooltip, ...base }) => {
    const offset = variants.findIndex(variant => variant.id === variantId)
    const variant = variantId === null ? { name: t('timelineEditor.recipes.baseVariant'), recipe: base, tooltip: baseTooltip } : variants[offset]
    if (!variant || variants.length >= maxRecipeVariants) {
      return { ...base, basePaused, tooltip, baseTooltip, variants }
    }
    copyId = `layout-${nextVariantNumber(variants)}`
    const name = duplicateName(variant.name, [t('timelineEditor.recipes.baseVariant'), ...variants.map(item => item.name)])
    variants.splice(offset + 1, 0, { ...variant, id: copyId, name })
    return { ...base, basePaused, tooltip, baseTooltip, variants }
  }) && copyId) {
    openRecipe(index, copyId)
    settingsMenuOpen.value = false
  }
}

function moveRecipeVariant(index: number, offset: number, delta: number) {
  changeRecipeLayout(index, ({ variants = [], ...base }) => {
    const target = offset + delta
    if (target >= 0 && target < variants.length) {
      const [variant] = variants.splice(offset, 1)
      if (variant) {
        variants.splice(target, 0, variant)
      }
    }
    return { ...base, variants }
  })
}

function commitRecipeTooltip(index: number, id: string | null | undefined, tooltip?: TimelineRecipeTooltip): boolean {
  return changeRecipeLayout(index, (layout) => {
    if (id === undefined) {
      return { ...layout, tooltip }
    }
    if (id === null) {
      return { ...layout, baseTooltip: tooltip }
    }
    return { ...layout, variants: layout.variants?.map(variant => variant.id === id ? { ...variant, tooltip } : variant) }
  })
}

function toggleRecipeTooltip(index: number, id?: string | null, tooltip?: TimelineRecipeTooltip): void {
  const value = tooltip ? undefined : createTimelineTooltipDefinition(t('timelineEditor.recipes.recipeTooltip'))
  if (commitRecipeTooltip(index, id, value) && value) {
    openRecipe(index, id)
    settingsMenuOpen.value = false
  }
}

function pauseRecipeVariant(index: number, id: string | null, paused: boolean): void {
  changeRecipeLayout(index, layout => id === null
    ? { ...layout, basePaused: paused || undefined }
    : { ...layout, variants: layout.variants?.map(variant => variant.id === id ? { ...variant, paused: paused || undefined } : variant) })
}

function removeRecipeVariant(index: number, variantId: string | null): void {
  const selection = recipeVariantSelection.value
  const selectedId = selection?.recipeKey === recipeSections.value[index]?.key ? selection?.variantId : undefined
  let promotedId: string | undefined
  let hasVariants = false
  const changed = changeRecipeLayout(index, ({ variants = [], basePaused, tooltip, baseTooltip, ...base }) => {
    const remaining = variants.filter(variant => variant.id !== variantId)
    // Promote the last variant so earlier conditions keep their priority.
    const promoted = variantId === null ? remaining.pop() : undefined
    promotedId = promoted?.id
    hasVariants = remaining.length > 0
    return {
      ...(promoted?.recipe ?? base),
      basePaused: promoted ? promoted.paused : basePaused,
      tooltip,
      baseTooltip: promoted ? promoted.tooltip : baseTooltip,
      variants: hasVariants ? remaining : undefined,
    }
  })
  if (changed && recipeIndex.value === index && selectedId !== undefined
    && (selectedId === variantId || selectedId === promotedId || !hasVariants)) {
    openRecipe(index, hasVariants ? null : undefined)
  }
}

function createRecipe(
  inherited?: Omit<ComponentSFCTimelineRecipeSource, 'id'>,
  target: TimelineRecipeTarget = 'task',
  afterIndex?: number,
): string | null {
  const recipes = selected.value.recipes
  const ids = new Set(recipes.map(recipe => recipe.id))
  const names = new Set(recipes.map(recipe => recipe.name))
  const after = afterIndex === undefined ? undefined : recipes[afterIndex]
  if (after) {
    for (const recipe of inheritedDefinition.value?.recipes ?? []) {
      ids.add(recipe.id)
    }
  }
  let index = 1
  while (ids.has(`recipe-${index}`) || names.has(t('timelineEditor.recipes.newName', { index }))) {
    index++
  }
  const result = patchRecipe(after?.sourceRange.start, {
    id: `recipe-${index}`,
    ...(inherited ?? {
      name: t('timelineEditor.recipes.newName', { index }),
      target,
      kind: '',
      when: '',
      recipe: createTimelineRecipeLayout(),
    }),
  }, after ? 'after' : 'replace')
  if (!result) {
    const index = afterIndex === undefined ? recipes.length : afterIndex + 1
    view.value.constructorOpen = true
    expandedRecipeGroups.value[inherited?.target ?? target] = true
    activeSection.value = `recipe-${index}`
    recipeVariantSelection.value = undefined
    settingsMenuOpen.value = false
  }
  return result
}

function duplicateRecipe(index: number): void {
  const recipes = selected.value.recipes
  const recipe = recipes[index]
  if (!recipe) {
    return
  }
  try {
    const layout: unknown = JSON.parse(recipe.json)
    validateTimelineRecipeLayout(layout)
    const { id, ...settings } = recipe
    const name = duplicateName(settings.name || id, recipes.map(item => item.name || item.id))
    error.value = createRecipe({ ...settings, name, recipe: layout }, settings.target, index) ?? ''
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause)
  }
}

function removeRecipe(index: number): void {
  const recipe = selected.value.recipes[index]
  if (!recipe) {
    return
  }
  const activeIndex = recipeIndex.value
  error.value = patchRecipe(recipe.sourceRange.start, null) ?? ''
  if (error.value) {
    return
  }
  if (index === activeIndex) {
    activeSection.value = 'general'
    recipeVariantSelection.value = undefined
  }
  else if (index < activeIndex) {
    activeSection.value = `recipe-${activeIndex - 1}`
  }
}

const useContextTimezone = computed(() => binding('timezone')?.trim() === '$context.timezone')
const timezoneOwner = computed(() => owner('attributes.timezone') ?? owner('options.timezone'))
const contextTimezoneSelected = computed(() => timezoneOwner.value ? effectiveAttribute('timezone') === '$context.timezone' : useContextTimezone.value)
const authoredTimezone = computed(() => scalar(effectiveAttribute('timezone') ?? effectiveOptions.value.timezone))
const scaleTimezone = computed(() => {
  if (!contextTimezoneSelected.value && typeof authoredTimezone.value === 'string' && !authoredTimezone.value.startsWith('$')) {
    return authoredTimezone.value
  }
  return chartPreviews.value[0]?.markerTimezone
})
const timezoneZones = ['UTC', ...(typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [])]
const inputs = computed(() => compilation.value.contract.inputs.map(input => input.name))
const expressionBindings = computed(() => chartPreviews.value[0]?.expressionBindings ?? {
  ...previewData.value,
  props: { ...Object.fromEntries(inputs.value.map(name => [name, undefined])), ...previewData.value },
})
const columnBindings = computed(() => ({
  ...expressionBindings.value,
  $group: chartPreviews.value[0]?.data.groups?.[0],
}))
const interactionBindings = computed(() => {
  const data = chartPreviews.value[0]?.data
  const task = data?.tasks?.find(item => item.id === view.value.recipeSampleTask) ?? data?.tasks?.[0]
  return {
    ...expressionBindings.value,
    $task: task,
    $group: data?.groups?.find(group => group.id === task?.groupId) ?? null,
  }
})
const columns = computed<Column[]>(() => {
  if (inheritedColumns.value) {
    return (inheritedDefinition.value?.columns ?? record(inheritedOptions.value.groups).columns ?? []) as Column[]
  }
  if (!selected.value.columns.length) {
    const value = literal('columns')
    const inherited = inheritedDefinition.value?.columns
    return Array.isArray(value) ? value as Column[] : (inherited ?? []) as unknown as Column[]
  }
  return selected.value.columns.map(({ attributes }) => {
    const authored: NonNullable<Column['authored']> = Object.fromEntries(attributes.map(({ name, value }) => [
      name,
      value.kind === 'expression'
        ? { value: value.source, binding: true }
        : { value: typeof value.value === 'boolean' ? value.value : String(value.value ?? '') },
    ]))
    const title = authored.title
    const width = Number(authored.width?.value)
    return {
      id: String(authored.key?.value ?? authored.id?.value ?? ''),
      field: String(authored.field?.value ?? ''),
      title: title?.binding ? undefined : typeof title?.value === 'string' ? title.value : undefined,
      width: Number.isFinite(width) ? width : undefined,
      sortable: authored.sortable?.value === true || authored.sortable?.value === 'true',
      paused: authored.paused?.value === true || (authored.paused?.binding && authored.paused.value === 'true'),
      valueExpression: authored.value?.binding ? String(authored.value.value) : undefined,
      titleExpression: title?.binding ? String(title.value) : undefined,
      authored,
    }
  })
})
const columnVariantSelection = shallowRef<{ columnId: string, variantId: string | null }>()
const columnEntries = computed(() => {
  const resolvedTitles = new Map(chartPreviews.value[0]?.groupColumns?.map(column => [column.id, column.title]))
  return columns.value.map((column, index) => {
    const expression = column.titleExpression
    const label = column.title || resolvedTitles.get(column.id)
      || (expression && columnExpressionTitle(expression))
      || column.field || column.id
    const appearance = columnAppearance(column.id) || undefined
    const layout = appearance?.cellRecipe?.layout
    const variants = layout?.variants ?? []
    const layouts = variants.length
      ? [{ id: null, name: t('timelineEditor.recipes.baseVariant'), paused: layout?.basePaused, tooltip: layout?.baseTooltip }, ...variants]
      : []
    return { column, index, label, tab: columnTab(column.id), layout, layouts }
  })
})
const columnListOpen = computed({
  get: () => view.value.columnsExpanded ?? Boolean(columnEntries.value.length || binding('columns')),
  set: (open: boolean) => { view.value.columnsExpanded = open },
})
const activeColumn = computed(() => !groupSelected.value && !binding('columns')
  ? columnEntries.value.find(entry => entry.tab === activeSection.value)
  : undefined)
const activeColumnLayout = computed(() => columnVariantSelection.value?.columnId === activeColumn.value?.column.id
  ? activeColumn.value?.layouts.find(item => item.id === columnVariantSelection.value?.variantId)
  : undefined)
const groupAppearance = computed(() => literal('group-appearance') as TimelineGroupAppearance | undefined)
const interactionAppearance = computed(() => literal('interaction-appearance') as TimelineInteractionAppearance | undefined)

function changeCategorySelection(target: TimelineRecipeTarget, value: false | TimelineAppearanceSelection | undefined): void {
  const next = { ...interactionAppearance.value }
  const selectionByTarget = { ...next.selectionByTarget }
  if (value === undefined) {
    delete selectionByTarget[target]
  }
  else {
    selectionByTarget[target] = value
  }
  if (Object.keys(selectionByTarget).length) {
    next.selectionByTarget = selectionByTarget
  }
  else {
    delete next.selectionByTarget
  }
  set('interaction-appearance', Object.keys(next).length ? next : null)
}

function columnAppearance(id: string): TimelineGroupColumnAppearance | false | undefined {
  const inherited = inheritedDefinition.value?.groupAppearance
  return resolveTimelinePresetValue(inherited?.[id], groupAppearance.value?.[id], managedPaths.value, `groupAppearance.${id}`) as TimelineGroupColumnAppearance | false | undefined
}

function columnTab(id: string): string {
  return `column-${id}`
}

function columnExpressionTitle(source: string): string | undefined {
  const context = chartPreviews.value[0]?.expressionContext
  if (context) {
    const { value } = compileComponentSFCExpression(source, {
      props: Object.keys(context.props),
      locals: Object.keys(context.locals),
    })
    try {
      const title = value.kind === 'literal' ? value.value : evaluateComponentSFCExpression(value.expression, context)
      if (typeof title === 'string') {
        return title
      }
    }
    catch {
      // The expression can need preview data that is not available yet.
    }
  }
  return readComponentSFCTranslationFallback(source) ?? readTextLiteral(source)
}

function openColumn(id: string, variantId?: string | null): void {
  columnListOpen.value = true
  view.value.appearanceColumnId = undefined
  activeSection.value = columnTab(id)
  columnVariantSelection.value = variantId === undefined ? undefined : { columnId: id, variantId }
  settingsMenuOpen.value = false
}

function setColumnRecipe(id: string, layout: TimelineRecipeLayout, enabled = true): boolean {
  if (binding('group-appearance')) {
    return false
  }
  const appearance = columnAppearance(id) || undefined
  return set('group-appearance', {
    ...groupAppearance.value,
    [id]: { ...appearance, cellRecipe: { enabled, layout } },
  })
}

function changeColumnLayout(id: string, update: (layout: TimelineRecipeLayout) => TimelineRecipeLayout, enabled?: boolean): boolean {
  const appearance = columnAppearance(id) || undefined
  return setColumnRecipe(id, update(appearance?.cellRecipe?.layout ?? createTimelineGroupCellRecipeLayout()), enabled ?? appearance?.cellRecipe?.enabled ?? false)
}

function addColumnVariant(id: string, from?: string | null): void {
  let variantId: string | undefined
  const saved = changeColumnLayout(id, ({ variants = [], basePaused, tooltip, baseTooltip, ...base }) => {
    if (variants.length >= maxRecipeVariants) {
      return {
        ...base,
        basePaused,
        tooltip,
        baseTooltip,
        variants,
      }
    }
    const index = nextVariantNumber(variants)
    variantId = `layout-${index}`
    const offset = variants.findIndex(variant => variant.id === from)
    const original = from === null ? { name: t('timelineEditor.recipes.baseVariant'), tooltip: baseTooltip, recipe: base } : variants[offset]
    const next = original
      ? { ...original, id: variantId, name: duplicateName(original.name, variants.map(item => item.name)) }
      : { id: variantId, name: t('timelineEditor.recipes.variantName', { index }), recipe: base }
    const layouts = [...variants]
    layouts.splice(from === undefined ? layouts.length : offset + 1, 0, next)
    return { ...base, basePaused, tooltip, baseTooltip, variants: layouts }
  })
  if (saved && variantId) {
    openColumn(id, variantId)
  }
}

function setColumnTooltip(columnId: string, variantId: string | null | undefined, tooltip?: TimelineRecipeTooltip): boolean {
  return changeColumnLayout(columnId, (layout) => {
    if (variantId === undefined) {
      return {
        ...layout,
        tooltip,
      }
    }
    if (variantId === null) {
      return {
        ...layout,
        baseTooltip: tooltip,
      }
    }
    return { ...layout, variants: layout.variants?.map(variant => variant.id === variantId ? { ...variant, tooltip } : variant) }
  })
}

function toggleColumnTooltip(columnId: string, variantId?: string | null, existing?: TimelineRecipeTooltip): void {
  const tooltip = existing ? undefined : createTimelineTooltipDefinition(t('timelineEditor.recipes.recipeTooltip'))
  if (setColumnTooltip(columnId, variantId, tooltip) && tooltip) {
    openColumn(columnId, variantId)
  }
}

function pauseColumnVariant(columnId: string, id: string | null, paused: boolean): void {
  changeColumnLayout(columnId, layout => id === null
    ? { ...layout, basePaused: paused || undefined }
    : { ...layout, variants: layout.variants?.map(variant => variant.id === id ? { ...variant, paused: paused || undefined } : variant) })
}

function moveColumnVariant(columnId: string, offset: number, delta: number): void {
  changeColumnLayout(columnId, (layout) => {
    const variants = [...(layout.variants ?? [])]
    const [item] = variants.splice(offset, 1)
    if (item) {
      variants.splice(offset + delta, 0, item)
    }
    return { ...layout, variants }
  })
}

function removeColumnVariant(columnId: string, id: string | null): void {
  const appearance = columnAppearance(columnId) || undefined
  const promoted = id === null ? appearance?.cellRecipe?.layout.variants?.at(-1) : undefined
  let remaining: TimelineRecipeLayoutVariant[] = []
  let promotedId: string | undefined
  if (changeColumnLayout(columnId, ({ variants = [], basePaused, tooltip, baseTooltip, ...base }) => {
    remaining = variants.filter(variant => variant.id !== id)
    const promoted = id === null ? remaining.pop() : undefined
    promotedId = promoted?.id
    const owned = promoted ? promoted.tooltip : baseTooltip
    return {
      ...(promoted?.recipe ?? base),
      tooltip: remaining.length ? tooltip : owned ?? tooltip,
      baseTooltip: remaining.length ? owned : undefined,
      basePaused: remaining.length ? (promoted ? promoted.paused : basePaused) : undefined,
      variants: remaining.length ? remaining : undefined,
    }
  }, promoted ? !promoted.paused : undefined) && activeColumn.value?.column.id === columnId) {
    const active = columnVariantSelection.value?.variantId
    if (active === id || active === promotedId || !remaining.length) {
      openColumn(columnId, remaining.length ? null : undefined)
    }
  }
}

const {
  draggedIndex: draggedColumnIndex,
  dropIndex: columnDropIndex,
  start: startColumnDrag,
  over: updateColumnDropTarget,
  drop: dropColumn,
  reset: resetColumnDrag,
} = useTimelineSettingsReorder(moveColumn)
const authoredGrouping = computed(() => literal('grouping') as TimelineGroupingSettings | undefined)
const authoredSorting = computed(() => literal('sort-settings') as TimelineSortSettings | undefined)
const authoredMarkers = computed(() => literal('marker-settings') as TimelineMarkerSettings | undefined)
const inheritedMarkers = computed(() => inheritedDefinition.value?.markers)
const markerSettings = computed(() => mergeTimelineMarkerSettings(undefined, resolveTimelinePresetValue(inheritedMarkers.value, authoredMarkers.value, managedPaths.value, 'markers') as TimelineMarkerSettings | undefined))
const configuredMarkersOwner = computed(() => owner('markers.configured') ?? owner('markers.rules'))
const personalMarkersOwner = computed(() => owner('markers.personalVariants') ?? owner('markers.user.enabled'))
const visibleInteractionAppearance = computed(() => valuesWithManagedPaths(
  'interactionAppearance',
  interactionAppearance.value,
  inheritedDefinition.value?.interactionAppearance,
) as TimelineInteractionAppearance | undefined)
const configuredMarkers = computed(() => listTimelineConfiguredMarkers(markerSettings.value))
const markerEntries = computed(() => configuredMarkers.value.map(marker => ({
  marker,
  tab: markerTabPrefix + marker.id,
  label: marker.name || (isTimelineMarkerExpression(marker.label) ? marker.label.expression : marker.label || marker.id),
})))
const activeMarker = computed(() => groupSelected.value || binding('marker-settings') ? undefined : markerEntries.value.find(entry => entry.tab === activeSection.value))
const markerSettingsOpen = computed(() => !groupSelected.value && activeSection.value === markerSettingsTab)
const personalMarkerEntries = computed(() => listTimelinePersonalMarkerVariants(markerSettings.value).map((marker, index) => ({
  marker,
  tab: personalMarkerTabPrefix + marker.id,
  label: marker.name || (marker.id === 'legacy' ? t('timelineEditor.markers.legacyVariant') : t('timelineEditor.markers.newVariant', { index: index + 1 })),
})))
const activePersonalMarker = computed(() => groupSelected.value || binding('marker-settings')
  ? undefined
  : personalMarkerEntries.value.find(entry => entry.tab === activeSection.value))
const personalMarkerListOpen = computed({
  get: () => view.value.personalMarkersExpanded ?? Boolean(personalMarkerEntries.value.length),
  set: (open: boolean) => { view.value.personalMarkersExpanded = open },
})
const markerListOpen = computed({
  get: () => view.value.markersExpanded ?? Boolean(markerEntries.value.length),
  set: (open: boolean) => { view.value.markersExpanded = open },
})
const markerPlacement = shallowRef<{ id: string, kind: TimelineConfiguredMarker['kind'], area?: TimelineConfiguredMarker['area'] }>()
const markerPlacementTarget = computed(() => previewOpen.value && !binding('marker-settings') ? chartPreviews.value[0]?.placeConfiguredMarker : undefined)
const markerPlacementHint = computed(() => !markerPlacementTarget.value
  ? t('timelineEditor.markers.placementPreview')
  : markerPlacement.value?.kind === 'line' ? t('timelineEditor.markers.placeLine') : t('timelineEditor.markers.placeRange'))
const hasInheritedMarkers = computed(() => Boolean(inheritedMarkers.value?.configured || inheritedMarkers.value?.dragGuides))
const hasLocalConfiguredMarkers = computed(() => authoredMarkers.value?.configured !== undefined || authoredMarkers.value?.dragGuides !== undefined)
const newMarkerDuration = 30 * 60_000

function isMarkerSection(section: string): boolean {
  return section === markerSettingsTab || section === 'markers-user' || section.startsWith(markerTabPrefix) || section.startsWith(personalMarkerTabPrefix)
}

function sampleMarkerStart(): number {
  return chartPreviews.value[0]?.data.tasks?.find(task => task && Number.isFinite(task.startTime))?.startTime ?? Date.now()
}

function setConfiguredMarkers(configured: TimelineConfiguredMarker[]): boolean {
  if (configuredMarkersOwner.value) {
    return false
  }
  if (binding('marker-settings')) {
    return false
  }
  const next = { ...authoredMarkers.value, configured }
  if (markerSettings.value.dragGuides) {
    next.dragGuides = false
  }
  return set('marker-settings', next)
}

function openMarker(tab: string) {
  markerListOpen.value = true
  activeSection.value = tab
  settingsMenuOpen.value = false
}

function setPersonalMarkers(personalVariants: TimelinePersonalMarkerVariant[]) {
  if (personalMarkersOwner.value) {
    return false
  }
  if (binding('marker-settings')) {
    return false
  }
  const next = { ...authoredMarkers.value, personalVariants }
  delete next.user
  return set('marker-settings', next)
}
function openPersonalMarker(tab: string) {
  personalMarkerListOpen.value = true
  activeSection.value = tab
  settingsMenuOpen.value = false
}
function addPersonalMarker() {
  const variants = personalMarkerEntries.value.map(entry => entry.marker)
  const names = new Set(variants.map(variant => variant.name))
  let index = variants.length + 1
  while (names.has(t('timelineEditor.markers.newVariant', { index }))) {
    index++
  }
  const id = `personal-${crypto.randomUUID()}`
  if (setPersonalMarkers([...variants, { id, name: t('timelineEditor.markers.newVariant', { index }), kind: 'line', trigger: [] }])) {
    openPersonalMarker(personalMarkerTabPrefix + id)
  }
}
function changePersonalMarker(id: string, patch: Partial<TimelinePersonalMarkerVariant>) {
  setPersonalMarkers(personalMarkerEntries.value.map(({ marker }) => marker.id === id ? { ...marker, ...patch } : marker))
}
function removePersonalMarker(id: string) {
  if (!setPersonalMarkers(personalMarkerEntries.value.flatMap(({ marker }) => marker.id === id ? [] : [marker]))) {
    return
  }
  if (activePersonalMarker.value?.marker.id === id || activeSection.value === personalMarkerTabPrefix + id) {
    const next = personalMarkerEntries.value.find(entry => entry.marker.id !== id)?.tab
    if (next) {
      openPersonalMarker(next)
    }
    else {
      openMarker(markerEntries.value[0]?.tab ?? markerSettingsTab)
    }
  }
}

function addConfiguredMarker(kind: TimelineConfiguredMarker['kind'] = 'line') {
  const markers = configuredMarkers.value
  const ids = new Set(markers.map(marker => marker.id))
  let index = markers.length + 1
  while (ids.has(`marker-${index}`)) {
    index++
  }
  const id = `marker-${index}`
  const name = t('timelineEditor.markers.newMarker', { index })
  const visibleRange = chartPreviews.value[0]?.timeScaleRange?.value
  const time = visibleRange ? Math.round(visibleRange.start + (visibleRange.end - visibleRange.start) / 2) : sampleMarkerStart()
  const endTime = kind === 'range' ? time + newMarkerDuration : undefined
  if (setConfiguredMarkers([...markers, { id, kind, time, endTime, name, label: name }])) {
    markerPlacement.value = undefined
    void nextTick(() => openMarker(markerTabPrefix + id))
  }
}

function beginMarkerPlacement() {
  const marker = activeMarker.value?.marker
  if (!marker || configuredMarkersOwner.value) {
    return
  }
  if (markerPlacement.value?.id === marker.id) {
    markerPlacement.value = undefined
    return
  }
  previewOpen.value = true
  markerPlacement.value = { id: marker.id, kind: marker.kind, area: marker.area }
}

function changeConfiguredMarker(id: string, patch: Partial<TimelineConfiguredMarker>) {
  if (markerPlacement.value?.id === id) {
    markerPlacement.value = undefined
  }
  setConfiguredMarkers(configuredMarkers.value.map((marker) => {
    if (marker.id !== id) {
      return marker
    }
    const next = { ...marker, ...patch }
    if (next.kind === 'line') {
      delete next.endTime
      delete next.openStart
      delete next.openEnd
    }
    else if (next.endTime === undefined) {
      const preview = chartPreviews.value[0]
      const start = isTimelineMarkerExpression(next.time)
        ? (preview?.liveMarkerTimes?.value ?? preview?.markerTimes)?.get(id)
        : new Date(next.time).getTime()
      next.endTime = (start !== undefined && Number.isFinite(start) ? start : sampleMarkerStart()) + newMarkerDuration
    }
    return next
  }))
}

function removeConfiguredMarker(id: string) {
  const index = markerEntries.value.findIndex(entry => entry.marker.id === id)
  if (index < 0) {
    return
  }
  const next = markerEntries.value[index + 1]?.tab ?? markerEntries.value[index - 1]?.tab ?? markerSettingsTab
  const selected = activeMarker.value?.marker.id === id
  if (setConfiguredMarkers(configuredMarkers.value.filter(marker => marker.id !== id)) && selected) {
    openMarker(next)
  }
}

watch([() => activeMarker.value?.marker.id, () => activeMarker.value?.marker.kind, chartIndex, configuredMarkersOwner], () => {
  markerPlacement.value = undefined
}, { flush: 'sync' })
watch(previewOpen, (open) => {
  if (!open) {
    markerPlacement.value = undefined
  }
})
watch([markerPlacement, markerPlacementTarget], ([placement, begin], _previous, onCleanup) => {
  if (!placement || !begin) {
    return
  }
  let active = true
  const cancel = begin(placement.kind, (position) => {
    if (!active || markerPlacement.value !== placement) {
      return
    }
    markerPlacement.value = undefined
    if (position?.kind === placement.kind) {
      changeConfiguredMarker(placement.id, { ...position, openStart: undefined, openEnd: undefined })
    }
  }, placement.area)
  onCleanup(() => {
    active = false
    cancel?.()
  })
}, { flush: 'post' })

function opensPreviewByDefault(section: string): boolean {
  return section.startsWith('preset-recipe-') || section.startsWith('preset-tooltip-') || section.startsWith('tooltip-') || section.startsWith('column-') || isMarkerSection(section) || section === columnSettingsTab || section === 'tasks' || section === 'filters' || section === 'interaction-appearance'
    || section === 'grouping' || section === 'grid' || section === 'scroll' || section === 'time-snap' || section === 'timeScale' || section.startsWith('recipe-')
}
const inheritedTimeScale = computed(() => record(inheritedOptions.value.timeScale))
const inheritedViewport = computed(() => record(inheritedOptions.value.viewport))
const localTimeScalePresentation = computed(() => record(visibleOptionValues('timeScale').presentation) as TimelineTimeScalePresentation)
const inheritedTimeScalePresentation = computed(() => record(inheritedTimeScale.value.presentation) as TimelineTimeScalePresentation)
const effectiveTimeScalePresentation = computed(() => ({ ...inheritedTimeScalePresentation.value, ...localTimeScalePresentation.value }))
const effectiveTimeScale = computed(() => record(effectiveOptions.value.timeScale))
const effectiveTimeScalePreset = computed(() => {
  const value = effectiveTimeScale.value.preset
  return value === 'ticks' || value === 'bands' || value === 'minimal' ? value : 'calendar'
})
const inheritedGrid = computed(() => record(inheritedOptions.value.grid))
const grid = computed(() => resolveTimelineGrid(binding('options')
  ? chartPreviews.value[0]?.grid ?? inheritedGrid.value
  : effectiveOptions.value.grid))
const previewDragMode = computed(() => {
  const mode = record(effectiveOptions.value.tasks).dragPreview
  return mode === 'task' || mode === 'shadow' ? mode : undefined
})
const legacySettingsActive = computed(() => presetStates.value.settingsOwner === undefined || presetStates.value.settingsOwner === presetKey.value)
const settings = computed(() => presetState.value?.settings
  ? compatibleTimelinePresetSettings(preset.value, presetState.value.settings)
  : legacySettingsActive.value ? record(literal('settings')) : {})
const authoredRecipes = computed(() => selected.value.recipes.flatMap((recipe) => {
  try {
    const layout: unknown = JSON.parse(recipe.json)
    validateTimelineRecipeLayout(layout)
    const { id, name, kind, when, target, paused, selectionHighlight } = recipe
    return [{ id, name, kind, when, target, paused, selectionHighlight, recipe: layout }]
  }
  catch {
    return []
  }
}))

const chartFields = computed<Field[]>(() => [
  { key: 'height', label: t('timelineEditor.fields.height'), type: 'number', unit: 'px', fallback: 320 },
  { key: 'min-height', label: t('timelineEditor.fields.minHeight'), type: 'number', unit: 'px', fallback: 80 },
  { key: 'max-height', label: t('timelineEditor.fields.maxHeight'), type: 'number', unit: 'px', hint: t('timelineEditor.fields.noLimitHint') },
])
const groupFields = computed<Field[]>(() => [
  { key: 'sync', label: t('timelineEditor.fields.sync'), type: 'select', values: ['none', 'time'], valueLabels: { none: t('timelineEditor.fields.syncNone'), time: t('timelineEditor.fields.syncTime') }, fallback: 'none' },
  { key: 'leader', label: t('timelineEditor.fields.leader'), type: 'text' },
  { key: 'label-width', label: t('timelineEditor.fields.labelWidth'), type: 'number', unit: 'px', fallback: 160 },
  { key: 'splitter', label: t('timelineEditor.fields.splitter'), type: 'boolean' },
])
const optionSections = computed<TimelineOptionSection[]>(() => [
  { id: 'timeScale', label: t('timelineEditor.sections.timeScale'), path: 'timeScale', icon: Clock3, fields: [
    { key: 'enabled', label: t('timelineEditor.fields.timeScaleEnabled'), type: 'boolean', fallback: true },
    { key: 'height', label: t('timelineEditor.fields.timeScaleHeight'), type: 'number', unit: 'px' },
    { key: 'minTickWidthPx', label: t('timelineEditor.fields.minTickWidth'), type: 'number', unit: 'px' },
  ] },
  { id: 'ungroupedPanel', label: t('timelineEditor.sections.ungroupedPanel'), path: 'ungroupedPanel', icon: PanelBottom, fields: [
    { key: 'enabled', label: t('timelineEditor.fields.ungroupedEnabled'), type: 'boolean', fallback: true },
    { key: 'title', label: t('timelineEditor.fields.ungroupedTitle'), type: 'text', fallback: 'Unassigned tasks', allowEmptyText: true },
    { key: 'height', label: t('timelineEditor.fields.ungroupedHeight'), type: 'number', unit: 'px' },
  ] },
  { id: 'tasks', label: t('timelineEditor.sections.tasks'), path: 'tasks', icon: List, fields: [
    { key: 'height', label: t('timelineEditor.fields.taskHeight'), type: 'number', unit: 'px' },
    { key: 'rowGap', label: t('timelineEditor.fields.rowGap'), type: 'number', unit: 'px' },
  ] },
])
const navigationSections = computed(() => {
  const general = { id: 'general', label: t('documentMetadata.general'), icon: Settings2 }
  if (groupSelected.value) {
    return [general]
  }
  const grid = { id: 'grid', label: t('timelineEditor.grid.title'), icon: Grid2x2 }
  const scroll = { id: 'scroll', label: t('timelineEditor.sections.scroll'), icon: MoveHorizontal }
  const [timeScale, ungroupedPanel, tasks] = optionSections.value
  const displaySections = binding('options') ? [timeScale!, grid, tasks!] : [timeScale!, grid, tasks!, ungroupedPanel!, scroll]
  return [
    general,
    { id: 'grouping', label: t('timelineEditor.grouping.title'), icon: ListTree },
    { id: 'filters', label: t('timelineEditor.sortRules.filtersTitle'), icon: ListFilter },
    ...displaySections,
    { id: 'interaction-appearance', label: t('timelineEditor.navigation.interactions'), icon: MousePointer2 },
    { id: 'time-snap', label: t('timelineEditor.snap.title'), icon: MoveHorizontal },
  ]
})
const availableSections = computed(() => [
  ...navigationSections.value,
  ...(!groupSelected.value
    ? [
        { id: 'columns', label: t('timelineEditor.columns') },
        { id: columnSettingsTab, label: t('timelineEditor.columnSettings.title') },
      ]
    : []),
])
const columnOptionFields = computed(() => {
  const sortCycle: Field = {
    key: 'sortCycle',
    label: t('timelineEditor.columnSettings.sortCycle'),
    type: 'select',
    fallback: 'asc-desc-none',
    values: ['asc-desc-none', 'asc-desc'],
    valueLabels: {
      'asc-desc-none': t('timelineEditor.columnSettings.sortCycleReset'),
      'asc-desc': t('timelineEditor.columnSettings.sortCycleReverse'),
    },
  }
  const resize: Field = {
    key: 'groupColumns',
    label: t('timelineEditor.columnSettings.resize'),
    type: 'select',
    fallback: 'lazy',
    values: ['lazy', 'live'],
    valueLabels: { lazy: t('timelineEditor.columnSettings.resizeOnRelease'), live: t('timelineEditor.columnSettings.resizeLive') },
  }
  return [{ path: 'groups', field: sortCycle }, { path: 'resize', field: resize }]
})
const activeRecipe = computed(() => recipeOpen.value ? recipeSections.value[recipeIndex.value] : undefined)
const activeRecipeVariant = computed(() => {
  const selection = recipeVariantSelection.value
  const recipe = activeRecipe.value
  return recipe && selection?.recipeKey === recipe.key
    ? recipe.layouts.find(variant => variant.id === selection.variantId)
    : undefined
})
watch([activeSection, () => activeRecipeVariant.value?.id, () => activeTooltipLayout.value?.id], () => {
  const page = (recipeHost.value ?? tooltipHost.value)?.closest('.timeline-settings-tab')
  if (page) {
    page.scrollTop = 0
  }
}, { flush: 'post' })
const activeSectionLabel = computed(() => activeInheritedEntry.value?.name ?? (activeColumnLayout.value?.name ?? activeColumn.value?.label
  ?? (tooltipSettingsOpen.value ? t('timelineEditor.tooltips.settings') : activeTooltipLayout.value?.name ?? activeTooltip.value?.name)
  ?? activeRecipeCategory.value?.settingsLabel
  ?? activeRecipeVariant.value?.name
  ?? activeRecipe.value?.label
  ?? activePersonalMarker.value?.label
  ?? (markerSettingsOpen.value ? t('timelineEditor.markers.configuredTitle') : activeMarker.value?.label)
  ?? availableSections.value.find(section => section.id === activeSection.value)?.label
  ?? t('timelineEditor.settings')))
const navigationItemClass = 'h-8 w-full flex-none justify-start gap-2 rounded-md border-0 px-2 text-left text-sm font-medium shadow-none hover:bg-accent/70 hover:text-foreground data-[state=active]:bg-background data-[state=active]:font-medium data-[state=active]:text-foreground data-[state=active]:shadow-xs dark:data-[state=active]:bg-accent'
const navigationHeadingClass = 'timeline-navigation-heading flex h-7 w-full min-w-0 cursor-pointer items-center rounded-md text-left outline-none hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring/50'
const navigationGroupActionClass = 'absolute right-1 grid size-6 place-items-center rounded-md text-muted-foreground outline-none hover:bg-accent/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50'
const navigationSettingsClass = 'absolute grid size-6 flex-none place-items-center rounded-md border-0 p-0 text-muted-foreground shadow-none outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=active]:bg-primary/15 data-[state=active]:text-primary data-[state=active]:shadow-none'
const presetFields = computed<Field[]>(() => Object.entries(preset.value?.fields ?? {}).map(([key, field]) => ({
  key,
  label: field.label,
  type: field.type === 'string' ? (field.values ? 'select' : 'text') : field.type,
  values: 'values' in field ? field.values : undefined,
  fallback: field.default,
})))
const PRESET_INHERIT = '\u0000workspace'
const PRESET_NONE = '\u0000none'
const presetChoice = computed(() => explicitPreset.value === undefined && applicationPreset.value
  ? PRESET_INHERIT
  : String(explicitPreset.value || PRESET_NONE))
const presetOptions = computed(() => {
  const application = applicationPreset.value
    ? resolveTimelinePresetContribution(moduleScope.value ?? null, applicationPreset.value, true)?.value.descriptor
    : undefined
  const applicationLabel = application?.label ?? application?.name ?? applicationPreset.value
  return [
    { value: PRESET_NONE, label: t('timelineEditor.presets.local') },
    ...(applicationLabel ? [{ value: PRESET_INHERIT, label: t('timelineEditor.presets.inheritNamed', { name: applicationLabel }) }] : []),
    ...(explicitPreset.value && !preset.value ? [{ value: String(explicitPreset.value), label: String(explicitPreset.value) }] : []),
    ...presets.value.map(entry => ({ value: entry.name, label: entry.label ?? entry.name })),
  ]
})
const portablePreset = computed(() => {
  const provider = resolvedPreset.value?.value.provider
  if (!effectivePresetName.value) {
    return true
  }
  if (!provider || activePresetPreview.value?.presetError || provider.mounted || provider.columnHeaders || inheritedDefinition.value?.profiles) {
    return false
  }
  return !provider.configure || activePresetPreview.value?.presetPortable === true
})
const copyablePreset = computed(() => typeof effectivePresetName.value === 'string' && effectivePresetName.value
  && !binding('preset') && portablePreset.value)
const publicationBlocked = computed(() => !portablePreset.value || Boolean(binding('preset') && !activePresetPreview.value)
  || Object.keys(configurationSections).some(key => binding(key))
  || timelinePresetAttributes.some(key => binding(key) && !(key === 'timezone' && useContextTimezone.value))
  || Boolean(binding('columns')))

function choosePreset(value: string | string[] | null): void {
  if (typeof value === 'string') {
    changePreset(value === PRESET_INHERIT ? null : value === PRESET_NONE ? '' : value)
  }
}

function fieldControlId(scope: string, key: string): string {
  return `${previewId}-${scope}-${key}`
}

watch([availableSections, recipeSections, () => view.value, tooltipEntries, columnEntries, markerEntries, personalMarkerEntries, inheritedEntries], ([sections]) => {
  const section = activeSection.value
  if (section.startsWith('recipe-settings-')) {
    const recipe = recipeSections.value.find(item => section === `recipe-settings-${item.index}`)
    openRecipe(recipe?.index ?? -1)
    return
  }
  const legacyCategory = !groupSelected.value && recipeCategories.value.find(category =>
    section === `recipes-${category.target}` || (section === 'recipes' && category.target === 'task'),
  )
  if (legacyCategory) {
    expandedRecipeGroups.value[legacyCategory.target] = true
  }
  if (section === 'sorting' && !groupSelected.value) {
    if (view.value.sortingTab === 'columns' && columnEntries.value[0]) {
      openColumn(columnEntries.value[0].column.id)
    }
    else {
      activeSection.value = view.value.sortingTab === 'tasks' ? 'tasks' : 'grouping'
    }
    return
  }
  if (!groupSelected.value && (section === 'columns' || section.startsWith('column-'))) {
    if (!activeColumn.value) {
      const column = !binding('columns') && (columnEntries.value.find(entry => entry.column.id === view.value.appearanceColumnId) ?? columnEntries.value[0])
      activeSection.value = column ? column.tab : 'columns'
    }
    return
  }
  if (!groupSelected.value && isMarkerSection(section)) {
    if (section === 'markers-user') {
      activeSection.value = personalMarkerEntries.value[0]?.tab ?? markerSettingsTab
    }
    else if (!activeMarker.value && !activePersonalMarker.value && !markerSettingsOpen.value) {
      activeSection.value = markerSettingsTab
    }
    return
  }
  const sectionAvailable = sections.some(item => item.id === section)
  if (!sectionAvailable && !recipeOpen.value && !activeRecipeCategory.value && !activeTooltip.value && !tooltipSettingsOpen.value && !activeInheritedEntry.value) {
    activeSection.value = 'general'
  }
  if (activeTooltip.value || tooltipSettingsOpen.value || activeInheritedEntry.value?.kind === 'tooltip') {
    tooltipListOpen.value = true
  }
}, { immediate: true })
watch(activeSection, (section) => {
  if (section === 'columns' || section.startsWith('column-')) {
    columnListOpen.value = true
  }
}, { immediate: true })
watch(() => activeInheritedEntry.value?.kind, (kind) => {
  if (kind === 'tooltip') {
    tooltipListOpen.value = true
  }
})
watch(() => recipeTarget.value ?? activeRecipeCategory.value?.target ?? activeInheritedEntry.value?.target, (target) => {
  if (target) {
    expandedRecipeGroups.value[target] = true
  }
}, { immediate: true })
watch([activeSection, chartIndex], resetColumnDrag)

function attribute(name: string): ComponentSFCVisualAttribute | undefined {
  return selected.value.attributes.find(item => item.name === name)
}

function literal(name: string): unknown {
  const value = attribute(name)?.value
  return value?.kind === 'expression' ? undefined : value?.value
}

function binding(name: string): string | undefined {
  const value = attribute(name)?.value
  return value?.kind === 'expression' ? value.source : undefined
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function openBinding(name: string): void {
  const input = binding(name)?.match(/^props\.([\w$]+)$/)?.[1]
  const declaration = input ? parseComponentSFC(props.source).ast?.script?.props?.range : undefined
  emit('openSource', declaration?.start ?? attribute(name)?.sourceRange?.start ?? selected.value.sourceRange.start)
}

function configurationPath(name: string): string {
  return configurationSections[name as keyof typeof configurationSections]
    ?? (timelinePresetAttributes.some(key => key === name) ? `attributes.${name}` : name)
}

function canSet(name: string): boolean {
  return !manages(configurationPath(name)) && !(name === 'timezone' && manages('options.timezone'))
}

function set(name: string, value: unknown, binding = false): boolean {
  return setConfiguration([{ name, value, binding }])
}

function setConfiguration(changes: readonly { name: string, value: unknown, binding?: boolean }[]): boolean {
  if (!changes.length || changes.some(({ name }) => !canSet(name))) {
    return false
  }
  try {
    const chart = groupSelected.value || selected.value === props.projection ? undefined : chartIndex.value
    let source = props.source
    for (let { name, value, binding } of changes) {
      if (!binding) {
        value = valuesWithManagedPaths(configurationPath(name), value, literal(name)) ?? null
        if (name === 'tooltip-settings' && record(value).timing) {
          value = { ...record(value), timing: { ...resolveTimelineTooltipTiming({ rules: [] }), ...record(record(value).timing) } }
        }
      }
      source = patchComponentSFCTimelineSource(source, { chartIndex: chart, name, value, binding }, compileOptions)
    }
    if (source !== props.source) {
      if (changes.some(({ name }) => name === 'group-appearance' || name === 'interaction-appearance' || name === 'grouping' || name === 'tooltip-settings')) {
        const invalid = compileComponentSFC(source, compileOptions).diagnostics.find(item => item.severity === 'error')
        if (invalid) {
          throw new Error(invalid.message)
        }
      }
      emit('update:source', source)
    }
    error.value = ''
    return true
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause)
    return false
  }
}

function resetFields(value: unknown, path: string, keys: readonly string[]): Record<string, unknown> | null | undefined {
  const authored = record(value)
  const removable = keys.filter(key => Object.hasOwn(authored, key) && !manages(`${path}.${key}`))
  if (!removable.length) {
    return
  }
  const next = { ...authored }
  for (const key of removable) {
    delete next[key]
  }
  return Object.keys(next).length ? next : null
}

function sectionResetChanges(section: string): { name: string, value: unknown }[] {
  const changes: { name: string, value: unknown }[] = []
  const add = (name: string, value: unknown = null) => {
    if (attribute(name) && canSet(name) && (!binding(name) || (name === 'timezone' && useContextTimezone.value))) {
      changes.push({ name, value })
    }
  }
  const fields = (name: string, keys: readonly string[]) => {
    const next = resetFields(literal(name), configurationPath(name), keys)
    if (next !== undefined) {
      add(name, next)
    }
  }
  const nextOptions = { ...options.value }
  const optionFields = (key: string, keys: readonly string[]) => {
    const next = resetFields(nextOptions[key], `options.${key}`, keys)
    if (next === null) {
      delete nextOptions[key]
    }
    else if (next !== undefined) {
      nextOptions[key] = next
    }
  }
  const optionKeys = (keys: readonly string[]) => {
    for (const key of keys.filter(key => !manages(`options.${key}`))) {
      delete nextOptions[key]
    }
  }

  switch (section) {
    case 'general': {
      for (const field of groupSelected.value ? groupFields.value : chartFields.value) {
        add(field.key)
      }
      if (!groupSelected.value) {
        if (legacySettingsActive.value) {
          add('settings')
        }
        if (presetState.value?.settings) {
          const states = { ...presetStates.value }
          const state = { ...record(states[presetKey.value]) }
          delete state.settings
          if (Object.keys(state).length) {
            states[presetKey.value] = state
          }
          else {
            delete states[presetKey.value]
          }
          add('preset-state', Object.keys(states).length ? states : null)
        }
      }
      break
    }
    case 'grouping':
      add('grouping')
      fields('sort-settings', ['groupOrder'])
      break
    case 'filters':
      fields('sort-settings', ['groupFilter', 'taskFilter'])
      break
    case 'timeScale':
      optionFields('timeScale', ['enabled', 'height', 'minTickWidthPx', 'preset', 'presentation', 'zoomLevels'])
      optionFields('viewport', ['minDurationMs', 'maxDurationMs'])
      optionKeys(['timezone'])
      add('timezone')
      break
    case 'grid':
    case 'scroll':
      optionKeys([section])
      break
    case 'tasks':
      optionFields('tasks', ['height', 'rowGap'])
      fields('sort-settings', ['taskOrder'])
      break
    case 'ungroupedPanel':
      optionFields('ungroupedPanel', ['enabled', 'height', 'title'])
      break
    case 'interaction-appearance':
      fields('interaction-appearance', ['groupHover', 'selection', 'taskHover', 'dragPreview', 'dragShadow', 'dragOrigin', 'dragAppearance'])
      break
    case 'time-snap':
      optionKeys(['snap', 'snapProximityPx'])
      break
  }
  if (Object.keys(options.value).some(key => options.value[key] !== nextOptions[key])) {
    add('options', Object.keys(nextOptions).length ? nextOptions : null)
  }
  return changes
}

function changeTooltipTiming(key: keyof TimelineTooltipTiming, value: number | null): void {
  if (value !== null) {
    set('tooltip-settings', {
      ...tooltipSettings.value,
      timing: { ...resolveTimelineTooltipTiming(tooltipSettings.value), [key]: Math.max(0, Math.min(MAX_TIMELINE_TOOLTIP_DELAY, value)) },
    })
  }
}

function changeTooltip(id: string, patch: Partial<Omit<TimelineTooltipRule, 'id'>>): boolean {
  if (binding('tooltip-settings')) {
    return false
  }
  const settings = tooltipSettings.value
  return set('tooltip-settings', { ...settings, rules: settings.rules.map(rule => rule.id === id ? { ...rule, ...patch } : rule) })
}

function openTooltip(tab: string, id?: string | null): void {
  tooltipLayoutSelection.value = id === undefined ? undefined : { tab, id }
  activeSection.value = tab
}

function addTooltip(copyFrom?: string): void {
  const settings = tooltipSettings.value
  const { rules } = settings
  const used = new Set(rules.map(rule => rule.id))
  let index = rules.length + 1
  while (used.has(`rule-${index}`)) {
    index++
  }
  const id = `rule-${index}`
  const offset = rules.findIndex(rule => rule.id === copyFrom)
  const original = rules[offset]
  const rule = original
    ? { ...original, id, name: duplicateName(original.name, rules.map(item => item.name)) }
    : { ...createTimelineTooltipDefinition(t('timelineEditor.tooltips.newRule', { index })), id, area: 'task' as const, when: 'false' }
  const next = [...rules]
  next.splice(copyFrom === undefined ? next.length : offset + 1, 0, rule)
  if (set('tooltip-settings', { ...settings, rules: next })) {
    tooltipListOpen.value = true
    settingsMenuOpen.value = false
    void nextTick(() => openTooltip(`tooltip-rule-${id}`))
  }
}

function removeTooltip(tooltip: typeof tooltipEntries.value[number], index: number): void {
  const settings = tooltipSettings.value
  const nextTab = tooltipEntries.value[index + 1]?.tab ?? tooltipEntries.value[index - 1]?.tab ?? tooltipSettingsTab
  const next = { ...settings, rules: settings.rules.filter(rule => rule.id !== tooltip.id) }
  if (set('tooltip-settings', next)) {
    if (activeSection.value === tooltip.tab) {
      openTooltip(nextTab)
    }
    setTooltipPreviewPinned(tooltip.tab, false)
  }
}

function changeTooltipVariants(id: string, update: (variants: TimelineTooltipLayoutVariant[], definition: TimelineTooltipDefinition) => boolean): boolean {
  const definition = tooltipSettings.value.rules.find(rule => rule.id === id)
  if (!definition) {
    return false
  }
  const variants = [...(definition.variants ?? [])]
  return update(variants, definition) && changeTooltip(id, { variants: variants.length ? variants : undefined })
}

function addTooltipVariant(tooltip: typeof tooltipEntries.value[number], copyFrom?: string | null): void {
  let id = ''
  if (changeTooltipVariants(tooltip.id, (variants, definition) => {
    if (variants.length >= MAX_TIMELINE_TOOLTIP_LAYOUT_VARIANTS) {
      return false
    }
    const index = nextVariantNumber(variants)
    id = `layout-${index}`
    const offset = variants.findIndex(variant => variant.id === copyFrom)
    const original = variants[offset]
    if (typeof copyFrom === 'string' && !original) {
      return false
    }
    const variant = original
      ? { ...original, id, name: duplicateName(original.name, variants.map(item => item.name)) }
      : {
          id,
          name: copyFrom === null
            ? duplicateName(t('timelineEditor.recipes.baseVariant'), variants.map(item => item.name))
            : t('timelineEditor.recipes.variantName', { index }),
          content: timelineTooltipRecipe(definition.content),
        }
    variants.splice(copyFrom === undefined ? variants.length : offset + 1, 0, variant)
    return true
  })) {
    settingsMenuOpen.value = false
    void nextTick(() => openTooltip(tooltip.tab, id))
  }
}

function pauseTooltipVariant(tooltip: typeof tooltipEntries.value[number], id: string | null, paused: boolean): void {
  if (id === null) {
    changeTooltip(tooltip.id, { basePaused: paused || undefined })
  }
  else {
    changeTooltipVariants(tooltip.id, (variants) => {
      const variant = variants.findIndex(item => item.id === id)
      if (variant === -1) {
        return false
      }
      variants[variant] = { ...variants[variant]!, paused: paused || undefined }
      return true
    })
  }
}

function removeTooltipVariant(tooltip: typeof tooltipEntries.value[number], id: string | null): void {
  const remaining = (tooltip.definition.variants ?? []).filter(variant => variant.id !== id)
  const promoted = id === null ? remaining.pop() : undefined
  const basePaused = promoted ? promoted.paused : tooltip.definition.basePaused
  const selectedId = activeTooltip.value?.tab === tooltip.tab ? activeTooltipLayout.value?.id : undefined
  if (changeTooltip(tooltip.id, {
    content: promoted?.content ?? tooltip.definition.content,
    variants: remaining.length ? remaining : undefined,
    basePaused: remaining.length ? basePaused : undefined,
    paused: !remaining.length && basePaused ? true : tooltip.definition.paused,
  }) && selectedId !== undefined && (selectedId === id || selectedId === promoted?.id || !remaining.length)) {
    openTooltip(tooltip.tab, remaining.length ? null : undefined)
  }
}

function reorderTooltipItems(items: { id: string }[], source: string, target: string): boolean {
  const from = items.findIndex(item => item.id === source)
  const to = items.findIndex(item => item.id === target)
  if (from < 0 || to < 0 || from === to) {
    return false
  }
  const [item] = items.splice(from, 1)
  items.splice(to, 0, item!)
  return true
}

function moveTooltip(source: string, target: string, parent?: string): void {
  if (parent !== undefined) {
    changeTooltipVariants(parent, variants => reorderTooltipItems(variants, source, target))
  }
  else {
    const settings = tooltipSettings.value
    const rules = [...settings.rules]
    if (reorderTooltipItems(rules, source, target)) {
      set('tooltip-settings', { ...settings, rules })
    }
  }
}

function startTooltipDrag(event: DragEvent, id: string, parent?: string): void {
  if (event.dataTransfer) {
    draggedTooltip.value = { id, parent, source: props.source }
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('application/x-endge-timeline-tooltip', id)
  }
}

function allowTooltipDrop(event: DragEvent, target: string, parent?: string): void {
  const drag = draggedTooltip.value
  if (drag && drag.parent === parent && drag.id !== target && target && drag.source === props.source) {
    event.preventDefault()
  }
}

function dropTooltip(event: DragEvent, target: string, parent?: string): void {
  allowTooltipDrop(event, target, parent)
  if (event.defaultPrevented && draggedTooltip.value) {
    moveTooltip(draggedTooltip.value.id, target, parent)
  }
  draggedTooltip.value = undefined
}
function setOption(path: string | undefined, key: string, value: unknown): void {
  const next = { ...optionValues(path) }
  if (value == null) {
    delete next[key]
  }
  else {
    next[key] = value
  }
  set('options', path ? { ...options.value, [path]: next } : next)
}

function setTimeScaleOption(key: 'zoomLevels' | 'presentation', value: unknown): void {
  const scale = { ...optionValues('timeScale') }
  if (value === undefined) {
    if (!Object.hasOwn(scale, key)) {
      return
    }
    delete scale[key]
  }
  else {
    scale[key] = value
  }
  setOption(undefined, 'timeScale', Object.keys(scale).length ? scale : null)
}

function setSnapOption(key: 'snap' | 'snapProximityPx', value: unknown): void {
  if (value === undefined) {
    setOption(undefined, key, undefined)
    return
  }
  set('options', { ...options.value, [key]: value })
}

function mergeOptionRecords(base: unknown, override: unknown): Record<string, unknown> {
  const left = record(base)
  const right = record(override)
  return Object.fromEntries([...new Set([...Object.keys(left), ...Object.keys(right)])].map((key) => {
    if (!Object.hasOwn(right, key)) {
      return [key, left[key]]
    }
    const value = right[key]
    return [key, value && typeof value === 'object' && !Array.isArray(value) ? mergeOptionRecords(left[key], value) : value]
  }))
}

function setGridOption(path: readonly string[], value: string | number): void {
  if (binding('options')) {
    return
  }
  const patch = path.reduceRight<unknown>((child, key) => ({ [key]: child }), value)
  setOption(undefined, 'grid', mergeOptionRecords(options.value.grid, patch))
}

function optionValues(path: string | undefined): Record<string, unknown> {
  return path ? record(options.value[path]) : options.value
}

function valuesWithManagedPaths(path: string, local: unknown, inherited: unknown): unknown {
  if (manages(path)) {
    return inherited
  }
  if (!managedPaths.value.some(key => key.startsWith(`${path}.`))) {
    return local
  }
  const authored = record(local)
  const defaults = record(inherited)
  const values = [...new Set([...Object.keys(authored), ...Object.keys(defaults)])].flatMap((key) => {
    const value = valuesWithManagedPaths(`${path}.${key}`, authored[key], defaults[key])
    return value === undefined ? [] : [[key, value]]
  })
  return values.length || Object.keys(authored).length ? Object.fromEntries(values) : local
}

function visibleOptionValues(path: string): Record<string, unknown> {
  return record(valuesWithManagedPaths(`options.${path}`, options.value[path], inheritedOptions.value[path]))
}

function changePreset(value: unknown): void {
  if (value === literal('preset') || binding('preset')) {
    return
  }
  try {
    const chartIndexValue = selected.value === props.projection ? undefined : chartIndex.value
    let source = props.source
    const patch = (name: string, input: unknown) => {
      source = patchComponentSFCTimelineSource(source, { chartIndex: chartIndexValue, name, value: input }, compileOptions)
    }
    if (binding('settings') && presetStates.value.settingsOwner === undefined) {
      patch('preset-state', { ...presetStates.value, settingsOwner: presetKey.value })
    }
    else if (!binding('settings') && attribute('settings')) {
      if (presetKey.value && !presetState.value?.settings) {
        patch('preset-state', { ...presetStates.value, [presetKey.value]: { ...presetState.value, settings: record(literal('settings')) } })
      }
      patch('settings', null)
    }
    patch('preset', value)
    emit('update:source', source)
    error.value = ''
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause)
  }
}

function inheritedOption(path: string | undefined, key: string): unknown {
  const base = inheritedDefinition.value?.options
  const authored = (path ? record(base?.[path]) : base)?.[key]
  const provided = record(activePresetPreview.value?.presetOptions)
  const value = authored ?? (path ? record(provided[path]) : provided)[key]
  return ['string', 'number', 'boolean'].includes(typeof value) ? value : undefined
}

function updateRecipe(index: number, patch: Pick<ComponentSFCTimelineRecipeSource, 'target' | 'paused'>): boolean {
  const recipe = selected.value.recipes[index]
  if (!recipe) {
    return false
  }
  try {
    const layout: unknown = JSON.parse(recipe.json)
    validateTimelineRecipeLayout(layout)
    error.value = patchRecipe(recipe.sourceRange.start, { ...recipe, ...patch, recipe: layout }) ?? ''
    return !error.value
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause)
    return false
  }
}

function startRecipeDrag(event: DragEvent, index: number): void {
  if (!event.dataTransfer) {
    return
  }
  draggedRecipe.value = { index, source: props.source }
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('application/x-endge-timeline-recipe', String(index))
}

function resetRecipeDrag(): void {
  draggedRecipe.value = undefined
  recipeDropTarget.value = undefined
}

function updateRecipeDropTarget(event: DragEvent, target: TimelineRecipeTarget): void {
  const drag = draggedRecipe.value
  if (drag?.source !== props.source || recipeSections.value[drag.index]?.target === target) {
    return
  }
  event.preventDefault()
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move'
  }
  recipeDropTarget.value = target
}

function leaveRecipeDropTarget(event: DragEvent, target: TimelineRecipeTarget): void {
  if (recipeDropTarget.value === target && event.currentTarget instanceof HTMLElement
    && !(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) {
    recipeDropTarget.value = undefined
  }
}

function dropRecipe(event: DragEvent, target: TimelineRecipeTarget): void {
  const drag = draggedRecipe.value
  if (recipeDropTarget.value !== target || drag?.source !== props.source) {
    return
  }
  event.preventDefault()
  resetRecipeDrag()
  if (updateRecipe(drag.index, { target })) {
    expandedRecipeGroups.value[target] = true
  }
}

function presetSnapshot(includeLocal: boolean): TimelinePresetDefinition {
  const inherited = inheritedDefinition.value
  const name = String(effectivePresetName.value ?? '')
  const section = (key: keyof TimelinePresetDefinition, value: unknown) => includeLocal
    ? resolveTimelinePresetValue(inherited?.[key], value, managedPaths.value, key)
    : inherited?.[key]
  const attributes = Object.fromEntries(timelinePresetAttributes.flatMap((key) => {
    const value = includeLocal
      ? effectiveAttribute(key)
      : inherited?.attributes?.[key]
        ?? (key === 'height' ? activePresetPreview.value?.presetHeight : undefined)
    return value === undefined ? [] : [[key, value]]
  }))
  const recipeIds = new Set(includeLocal ? authoredRecipes.value.map(recipe => recipe.id) : [])
  const tooltipIds = new Set(includeLocal ? tooltipSettings.value.rules.map(rule => rule.id) : [])
  const distinctId = (id: string, ids: Set<string>) => {
    while (ids.has(id)) {
      id = `preset:${id}`
    }
    ids.add(id)
    return id
  }
  const recipes = (inherited?.recipes ?? []).map(recipe => ({
    ...recipe,
    id: distinctId(recipe.id, recipeIds),
    paused: recipe.paused || (includeLocal && presetState.value?.pausedRecipes?.includes(recipe.id)) || undefined,
  }))
  const rules = (inherited?.tooltips?.rules ?? []).map(rule => ({
    ...rule,
    id: distinctId(rule.id, tooltipIds),
    paused: rule.paused || (includeLocal && presetState.value?.pausedTooltips?.includes(rule.id)) || undefined,
  }))
  const literalColumns = literal('columns')
  const localColumns = selected.value.columns.length ? columns.value.map(({ authored, ...column }) => column) : literalColumns
  const optionsSnapshot = includeLocal ? effectiveOptions.value : inheritedOptions.value
  if (includeLocal && useContextTimezone.value && !owner('options.timezone') && !owner('attributes.timezone')) {
    attributes.timezone = '$context.timezone'
  }
  if (!includeLocal) {
    const conditional = (when: string) => Boolean(when.trim() && when.trim() !== 'true')
    rules.sort((a, b) => Number(conditional(b.when)) - Number(conditional(a.when)))
  }
  const timing = includeLocal ? effectiveTooltipTiming() : inherited?.tooltips?.timing
  return {
    name,
    attributes: Object.keys(attributes).length ? attributes : undefined,
    options: Object.keys(optionsSnapshot).length ? optionsSnapshot : undefined,
    columns: includeLocal && !inheritedColumns.value && Array.isArray(localColumns) ? localColumns : inherited?.columns,
    columnPresentation: section('columnPresentation', literal('column-presentation')) as TimelinePresetDefinition['columnPresentation'],
    groupAppearance: section('groupAppearance', groupAppearance.value) as TimelinePresetDefinition['groupAppearance'],
    interactionAppearance: section('interactionAppearance', interactionAppearance.value) as TimelinePresetDefinition['interactionAppearance'],
    markers: section('markers', authoredMarkers.value) as TimelinePresetDefinition['markers'],
    sorting: section('sorting', authoredSorting.value) as TimelinePresetDefinition['sorting'],
    grouping: section('grouping', authoredGrouping.value) as TimelinePresetDefinition['grouping'],
    recipes: includeLocal ? [...recipes, ...authoredRecipes.value] : recipes,
    tooltips: {
      rules: includeLocal ? [...rules, ...tooltipSettings.value.rules] : rules,
      timing,
    },
  }
}

function requestCopy(): void {
  if (copyablePreset.value) {
    copyConfirmation.value = { source: props.source, selection: chartSelection.value, definition: presetSnapshot(false), entry: resolvedPreset.value }
  }
}

function copyConfiguration(): void {
  const confirmation = copyConfirmation.value
  if (!confirmation) {
    return
  }
  copyConfirmation.value = undefined
  if (confirmation.source !== props.source || confirmation.selection !== chartSelection.value
    || confirmation.definition.name !== effectivePresetName.value || confirmation.entry?.value !== resolvedPreset.value?.value) {
    error.value = t('timelineEditor.presets.copyStale')
    return
  }
  const { definition } = confirmation
  const chartStart = selected.value.sourceRange.start
  const index = selected.value === props.projection ? undefined : chartIndex.value
  let source = props.source
  const patch = (name: string, value: unknown, binding = false) => {
    source = patchComponentSFCTimelineSource(source, { chartIndex: index, name, value, binding, replaceBinding: true }, compileOptions)
  }
  try {
    for (const recipe of [...selected.value.recipes].reverse()) {
      source = patchComponentSFCTimelineRecipe(source, chartStart, recipe.sourceRange.start, null)
    }
    for (const recipe of definition.recipes ?? []) {
      source = patchComponentSFCTimelineRecipe(source, chartStart, undefined, sourceRecipe(recipe))
    }
    source = patchComponentSFCTimelineColumns(source, chartStart, [])
    const declared = (definition.columns ?? []) as unknown as Column[]
    if (declared.some(column => column.valueExpression || column.titleExpression)) {
      patch('columns', null)
      source = patchComponentSFCTimelineColumns(source, chartStart, declared.map(column => ({ attributes: columnAttributes(column) })))
    }
    else {
      patch('columns', definition.columns ?? null)
    }
    for (const [attribute, key] of Object.entries(configurationSections)) {
      patch(attribute, definition[key] ?? null)
    }
    for (const key of timelinePresetAttributes) {
      const value = definition.attributes?.[key]
      patch(key, value ?? null, key === 'timezone' && value === '$context.timezone')
    }
    patch('preset', '')
    patch('settings', null)
    patch('preset-state', null)
    const invalid = compileComponentSFC(source, compileOptions).diagnostics.find(item => item.severity === 'error')
    if (invalid) {
      throw new Error(invalid.message)
    }
    emit('update:source', source)
    error.value = ''
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause)
  }
}

function sourceRecipe(recipe: TimelinePresetRecipe): ComponentSFCTimelineRecipeSource {
  return { ...recipe, name: recipe.name ?? '', kind: recipe.kind ?? '', when: recipe.when || (recipe.kind || recipe.target ? '' : 'true') }
}

function openPublication(): void {
  if (publicationBlocked.value) {
    return
  }
  if (authoredRecipes.value.length !== selected.value.recipes.length) {
    error.value = t('timelineEditor.presets.noEditable')
    return
  }
  const { name: _name, ...configuration } = presetSnapshot(true)
  publication.value = configuration
  published.value = ''
  error.value = ''
}

function setSetting(key: string, value: unknown): void {
  const next = { ...presetState.value?.settings, ...settings.value }
  if (value == null) {
    delete next[key]
  }
  else {
    next[key] = value
  }
  setPresetState({ ...presetState.value, settings: next })
}

function inputValue(event: Event, type: Field['type']): string | number | null {
  const target = event.target as HTMLInputElement
  if (target.value === '') {
    return null
  }
  return type === 'number' ? Number(target.value) : target.value
}

function scalar(value: unknown): string | number | undefined {
  return typeof value === 'string' || typeof value === 'number' ? value : undefined
}

function columnAttributes(column: Column): ComponentSFCTimelineColumnSource['attributes'] {
  const { id, field, title, width, sortable, paused, valueExpression, titleExpression, authored, ...extra } = column
  return {
    ...Object.fromEntries(Object.entries(extra).flatMap(([key, value]) => value === undefined
      ? []
      : [[key, typeof value === 'string' ? { value } : { value: JSON.stringify(value), binding: true }]])),
    key: { value: id },
    field: field ? { value: field } : undefined,
    title: titleExpression !== undefined
      ? { value: titleExpression, binding: true }
      : title === undefined ? undefined : { value: title },
    value: valueExpression === undefined ? undefined : { value: valueExpression, binding: true },
    width: width === undefined ? undefined : { value: String(width), binding: true },
    sortable: sortable ? { value: true } : undefined,
    paused: paused ? { value: true } : undefined,
  }
}

function columnSettingsAfterChange<T>(
  local: Record<string, T> | undefined,
  inherited: Record<string, T> | undefined,
  removed: ReadonlySet<string>,
  transfer?: { previous: string, next: string },
): Record<string, T> | undefined {
  const settings = { ...local }
  let changed = false
  for (const id of removed) {
    if (Object.hasOwn(settings, id)) {
      delete settings[id]
      changed = true
    }
  }
  if (transfer) {
    const { previous, next } = transfer
    const value = local && Object.hasOwn(local, previous)
      ? local[previous]
      : inherited && Object.hasOwn(inherited, previous) ? inherited[previous] : undefined
    if (value !== undefined) {
      return { ...settings, [next]: value }
    }
  }
  return changed ? settings : undefined
}

function setColumns(next: Column[], transfer?: { previous: string, next: string }): boolean {
  if (inheritedColumns.value) {
    return false
  }
  if (binding('columns')) {
    return false
  }
  try {
    const chartStart = selected.value.sourceRange.start
    const index = selected.value === props.projection ? undefined : chartIndex.value
    let source = !selected.value.columns.length && !next.some(column => column.valueExpression !== undefined || column.titleExpression !== undefined)
      ? patchComponentSFCTimelineSource(props.source, { chartIndex: index, name: 'columns', value: next }, compileOptions)
      : patchComponentSFCTimelineColumns(props.source, chartStart, next.map(column => ({
          attributes: column.authored ?? columnAttributes(column),
        })))
    const ids = new Set(next.map(column => column.id))
    const removed = new Set(columns.value.filter(column => !ids.has(column.id)).map(column => column.id))
    if (removed.size || transfer) {
      if (!binding('group-appearance')) {
        const appearance = columnSettingsAfterChange(groupAppearance.value, inheritedDefinition.value?.groupAppearance, removed, transfer)
        if (appearance) {
          source = patchComponentSFCTimelineSource(source, {
            chartIndex: index,
            name: 'group-appearance',
            value: Object.keys(appearance).length ? appearance : null,
          }, compileOptions)
        }
      }
      const sort = authoredSorting.value
      const sortedColumns = !binding('sort-settings')
        && columnSettingsAfterChange(sort?.columns, inheritedDefinition.value?.sorting?.columns, removed, transfer)
      if (sortedColumns && (transfer || sort)) {
        source = patchComponentSFCTimelineSource(source, {
          chartIndex: index,
          name: 'sort-settings',
          value: { ...sort, columns: sortedColumns },
        }, compileOptions)
      }
    }
    const diagnostic = compileComponentSFC(source, compileOptions).diagnostics.find(item => item.severity === 'error')
    if (diagnostic) {
      throw new Error(diagnostic.message)
    }
    emit('update:source', source)
    error.value = ''
    return true
  }
  catch (cause) {
    error.value = cause instanceof Error ? cause.message : String(cause)
    return false
  }
}

function changeColumn(index: number, patch: Partial<Column>): void {
  const previousId = columns.value[index]?.id
  const nextId = patch.id
  if (nextId !== undefined && (!nextId.trim() || columns.value.some((column, i) => i !== index && column.id === nextId))) {
    error.value = t('timelineEditor.appearance.uniqueColumn')
    return
  }
  const rename = previousId && nextId && previousId !== nextId ? { previous: previousId, next: nextId } : undefined
  const saved = setColumns(columns.value.map((column, i) => {
    if (i !== index) {
      return column
    }
    const next = { ...column, ...patch }
    if (column.authored) {
      const authored = { ...column.authored }
      const attributes = columnAttributes(next)
      const names = { id: 'key', field: 'field', title: 'title', width: 'width', sortable: 'sortable', paused: 'paused', titleExpression: 'title', valueExpression: 'value' } as const
      for (const name of Object.keys(names) as (keyof typeof names)[]) {
        if (Object.hasOwn(patch, name)) {
          authored[names[name]] = attributes[names[name]]
        }
      }
      if (rename && authored.id) {
        authored.id = { value: rename.next }
      }
      next.authored = authored
    }
    return next
  }), rename)
  if (rename && saved) {
    void nextTick(() => openColumn(rename.next))
  }
}

function readTextLiteral(source: string): string | undefined {
  try {
    const value: unknown = JSON.parse(source)
    return typeof value === 'string' ? value : undefined
  }
  catch {
    return undefined
  }
}

function nextColumnNumber(): number {
  const ids = new Set([
    ...columns.value.map(column => column.id),
    ...Object.keys(groupAppearance.value ?? {}),
    ...Object.keys(inheritedDefinition.value?.groupAppearance ?? {}),
    ...Object.keys(authoredSorting.value?.columns ?? {}),
    ...Object.keys(inheritedDefinition.value?.sorting?.columns ?? {}),
  ])
  let index = 1
  while (ids.has(`column-${index}`)) {
    index++
  }
  return index
}

function addColumn(): void {
  const index = nextColumnNumber()
  const id = `column-${index}`
  if (setColumns([...columns.value, { id, field: 'title', title: t('timelineEditor.columnName', { index }), width: 160, sortable: false }])) {
    void nextTick(() => openColumn(id))
  }
}

function duplicateColumn(index: number): void {
  const entry = columnEntries.value[index]
  if (!entry) {
    return
  }
  const { column, label } = entry
  const id = `column-${nextColumnNumber()}`
  const title = duplicateName(label, columnEntries.value.map(entry => entry.label))
  const titleExpression = column.titleExpression === undefined
    ? undefined
    : `(${column.titleExpression}) + ${JSON.stringify(title.slice(label.length))}`
  const copy: Column = { ...column, id, title, titleExpression }
  if (column.authored) {
    copy.authored = {
      ...column.authored,
      key: { value: id },
      id: undefined,
      title: columnAttributes(copy).title,
    }
  }
  const next = [...columns.value]
  next.splice(index + 1, 0, copy)
  if (setColumns(next, { previous: column.id, next: id })) {
    void nextTick(() => openColumn(id))
  }
}

function removeColumn(index: number): void {
  const wasActive = activeColumn.value?.index === index
  const next = columns.value.filter((_, i) => i !== index)
  if (setColumns(next) && wasActive) {
    const neighbor = next[index] ?? next[index - 1]
    if (neighbor) {
      void nextTick(() => openColumn(neighbor.id))
    }
    else {
      activeSection.value = 'columns'
    }
  }
}

function moveColumn(index: number, next: number): boolean {
  const column = columns.value[index]
  if (index === next || !column || !columns.value[next]) {
    return false
  }
  const columnsNext = [...columns.value]
  columnsNext.splice(index, 1)
  columnsNext.splice(next, 0, column)
  return setColumns(columnsNext)
}

function moveColumnWithKey(event: KeyboardEvent, index: number, step: -1 | 1): void {
  const handle = event.currentTarget as HTMLButtonElement
  if (moveColumn(index, index + step)) {
    void nextTick(() => handle.focus())
  }
}

function chartLabel(chart: ComponentSFCTimelineVisualNode, index: number): string {
  const title = chart.attributes.find(item => item.name === 'title')?.value
  const label = title?.kind === 'literal' && typeof title.value === 'string' ? title.value : t('timelineEditor.chartTitle', { index: index + 1 })
  return chart.attributes.some(item => item.name === 'for') ? [label, t('timelineEditor.templateSuffix')].join(' ') : label
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
    <DefineInheritedRecipe v-slot="{ entry }">
      <ContextMenuRoot>
        <ContextMenuTrigger as-child>
          <div class="timeline-recipe-row min-w-0">
            <TabsTrigger
              :value="entry.tab" :class="navigationItemClass" class="h-7 truncate pl-7"
              :title="$t('timelineEditor.presets.from', { name: recipePresetName })"
              @mousedown.right.prevent @click="settingsMenuOpen = false"
            >
              <TimelineNavigationPaused v-if="entry.paused" />
              <span class="truncate">{{ entry.name }}</span>
            </TabsTrigger>
          </div>
        </ContextMenuTrigger>
        <ContextMenuPortal v-if="!entry.authorPaused">
          <ContextMenuContent class="z-50 min-w-40 rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
            <TimelineNavigationPauseAction :paused="entry.paused" @change="pauseInherited(entry, $event)" />
          </ContextMenuContent>
        </ContextMenuPortal>
      </ContextMenuRoot>
    </DefineInheritedRecipe>
    <DefineOptionFields v-slot="{ section }">
      <TimelineSettingsRow
        v-for="field in section.fields" :key="field.key"
        :label="field.label" :hint="field.hint" :for="fieldControlId(section.id, field.key)"
        :preset-owner="owner(optionPath(section.path, field.key))"
      >
        <TimelineFieldControl
          :id="fieldControlId(section.id, field.key)"
          :field="field"
          :value="owner(optionPath(section.path, field.key)) ? inheritedOption(section.path, field.key) : optionValues(section.path)[field.key]"
          :disabled="Boolean(owner(optionPath(section.path, field.key)))"
          :inherited="inheritedOption(section.path, field.key)"
          hide-default-option
          @commit="setOption(section.path, field.key, $event)"
        />
      </TimelineSettingsRow>
    </DefineOptionFields>
    <DefineSortEditor v-slot="{ section, columnId }">
      <TimelineBoundValue v-if="binding('sort-settings')" :expression="binding('sort-settings')!" @open="openBinding('sort-settings')" />
      <TimelineSortRulesEditor
        v-else :key="`${selected.sourceRange.start}:${section}:${columnId ?? ''}`" v-model:filter-tab="filteringTab"
        :section="section" :column-id="columnId" :local="authoredSorting" :inherited="inheritedDefinition?.sorting"
        :preview="chartPreviews[0]" :bindings="expressionBindings"
        @change="set('sort-settings', $event)"
      >
        <template v-if="section === 'column' && activeColumn?.column.id === columnId" #column-value>
          <TimelineSettingsRow :preset-owner="inheritedColumns ? recipePresetName : undefined" :label="$t('timelineEditor.columnSettings.byValue')">
            <Switch
              :aria-label="$t('timelineEditor.columnSettings.byValue')" :checked="activeColumn?.column.sortable ?? false"
              @update:checked="activeColumn && changeColumn(activeColumn.index, { sortable: $event })"
            />
          </TimelineSettingsRow>
        </template>
      </TimelineSortRulesEditor>
    </DefineSortEditor>
    <DefineSettingsMenu>
      <TabsList class="flex h-auto w-full flex-col items-stretch justify-start gap-0.5 rounded-none bg-transparent p-2">
        <ContextMenuRoot v-for="section in navigationSections" :key="section.id">
          <ContextMenuTrigger as-child>
            <TabsTrigger
              :value="section.id" :class="navigationItemClass" class="group"
              aria-haspopup="menu" @mousedown.right.prevent @click="settingsMenuOpen = false"
            >
              <component :is="section.icon" class="size-4 shrink-0 text-muted-foreground group-data-[state=active]:text-primary" aria-hidden="true" />
              <span class="truncate">{{ section.label }}</span>
            </TabsTrigger>
          </ContextMenuTrigger>
          <ContextMenuPortal :to="recipeContextMenuHost ?? undefined">
            <ContextMenuContent class="z-50 min-w-40 rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
              <ContextMenuItem
                :disabled="!sectionResetChanges(section.id).length"
                class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[disabled]:cursor-default data-[disabled]:opacity-50 data-[highlighted]:bg-accent"
                @select="setConfiguration(sectionResetChanges(section.id))"
              >
                <RotateCcw class="size-4" aria-hidden="true" />{{ $t('timelineEditor.settingsUi.resetSection') }}
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenuPortal>
        </ContextMenuRoot>
        <template v-if="!groupSelected">
          <Separator class="mt-2" />
          <Collapsible v-model:open="columnListOpen" class="mt-2">
            <div class="relative flex min-w-0 items-center">
              <CollapsibleTrigger :class="navigationHeadingClass" class="pr-16" :aria-label="$t('timelineEditor.columns')">
                <span class="truncate">{{ $t('timelineEditor.columns') }}</span>
              </CollapsibleTrigger>
              <TabsTrigger
                :value="columnSettingsTab" :class="navigationSettingsClass" class="right-8"
                :aria-label="$t('timelineEditor.columnSettings.title')" :data-tooltip="$t('timelineEditor.columnSettings.title')"
                @click="settingsMenuOpen = false"
              >
                <Settings class="size-3.5" aria-hidden="true" />
              </TabsTrigger>
              <button
                type="button" :class="navigationGroupActionClass" :disabled="Boolean(binding('columns')) || inheritedColumns"
                :aria-label="$t('timelineEditor.addColumn')" :data-tooltip="$t('timelineEditor.addColumn')"
                @click="addColumn"
              >
                <Plus class="size-3.5" aria-hidden="true" />
              </button>
            </div>
            <CollapsibleContent class="mt-0.5 grid gap-0.5">
              <TabsTrigger
                v-if="binding('columns')" value="columns" :class="navigationItemClass"
                @click="settingsMenuOpen = false"
              >
                {{ $t('timelineEditor.columnSource') }}
              </TabsTrigger>
              <template v-for="{ column, index, label, tab, layout, layouts } in columnEntries" v-else :key="tab">
                <ContextMenuRoot>
                  <ContextMenuTrigger as-child>
                    <div
                      class="timeline-recipe-row relative min-w-0" data-timeline-reorder-row
                      :class="{
                        'opacity-50': draggedColumnIndex === index,
                        'timeline-column-drop-before': columnDropIndex === index && draggedColumnIndex !== index && draggedColumnIndex !== index - 1,
                        'timeline-column-drop-after': index === columnEntries.length - 1 && columnDropIndex === columnEntries.length && draggedColumnIndex !== index,
                      }"
                      @dragover="updateColumnDropTarget($event, index)" @drop="dropColumn($event, index)"
                    >
                      <TabsTrigger
                        :value="tab" :class="navigationItemClass" class="h-7 pl-7"
                        :aria-label="label" aria-haspopup="menu"
                        :data-variant-page="activeColumn?.column.id === column.id && activeColumnLayout ? '' : undefined"
                        @mousedown.right.prevent @click="openColumn(column.id)"
                      >
                        <span class="min-w-0 truncate" :class="{ 'timeline-recipe-paused text-muted-foreground': column.paused }">{{ label }}</span>
                        <TimelineNavigationPaused v-if="column.paused" />
                      </TabsTrigger>
                      <button
                        v-if="!inheritedColumns && columnEntries.length > 1"
                        type="button" draggable="true" data-timeline-reorder-handle
                        class="timeline-recipe-action absolute inset-y-0 left-0 grid w-6 cursor-grab place-items-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 active:cursor-grabbing"
                        :aria-label="$t('timelineEditor.moveColumn', { column: label })" :data-tooltip="$t('timelineEditor.moveColumn', { column: label })"
                        aria-keyshortcuts="ArrowUp ArrowDown"
                        @dragstart="startColumnDrag($event, index)" @dragend="resetColumnDrag"
                        @keydown.up.prevent.stop="moveColumnWithKey($event, index, -1)"
                        @keydown.down.prevent.stop="moveColumnWithKey($event, index, 1)"
                      >
                        <GripVertical class="pointer-events-none size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </ContextMenuTrigger>
                  <ContextMenuPortal :to="recipeContextMenuHost ?? undefined">
                    <ContextMenuContent :collision-padding="8" class="z-[51] min-w-44 rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
                      <TimelineNavigationPauseAction v-if="!inheritedColumns" :paused="column.paused" @change="changeColumn(index, { paused: $event || undefined })" />
                      <ContextMenuItem
                        v-if="!binding('group-appearance') && !owner(`groupAppearance.${column.id}.cellRecipe`)" :disabled="layouts.length > maxRecipeVariants"
                        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[disabled]:opacity-50 data-[highlighted]:bg-accent"
                        @select="addColumnVariant(column.id)"
                      >
                        <ListTree class="size-4" aria-hidden="true" />{{ $t('timelineEditor.recipes.addLayoutVariant') }}
                      </ContextMenuItem>
                      <ContextMenuItem
                        v-if="!binding('group-appearance') && !owner(`groupAppearance.${column.id}.cellRecipe`)" class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                        @select="toggleColumnTooltip(column.id, undefined, layout?.tooltip)"
                      >
                        <component :is="layout?.tooltip ? Trash2 : MessageSquareText" class="size-4" aria-hidden="true" />
                        {{ layout?.tooltip ? $t('timelineEditor.recipes.removeRecipeTooltip') : $t('timelineEditor.recipes.overrideRecipeTooltip') }}
                      </ContextMenuItem>
                      <ContextMenuItem
                        v-if="!inheritedColumns"
                        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                        @select="duplicateColumn(index)"
                      >
                        <Copy class="size-4" aria-hidden="true" />{{ $t('uiText.duplicateC9a3458c') }}
                      </ContextMenuItem>
                      <ContextMenuItem
                        v-if="!inheritedColumns"
                        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-destructive outline-none data-[highlighted]:bg-destructive/10"
                        @select="removeColumn(index)"
                      >
                        <Trash2 class="size-4" aria-hidden="true" />{{ $t('timelineEditor.removeColumn') }}
                      </ContextMenuItem>
                    </ContextMenuContent>
                  </ContextMenuPortal>
                </ContextMenuRoot>
                <div v-if="layouts.length" class="ml-4 grid min-w-0 gap-0.5 border-l border-border/70 pl-1">
                  <ContextMenuRoot v-for="(variant, offset) in layouts" :key="variant.id ?? 'base'">
                    <ContextMenuTrigger as-child>
                      <button
                        type="button" class="flex h-7 min-w-0 items-center gap-1.5 rounded-md px-1.5 text-left text-xs text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 aria-current:bg-primary/10 aria-current:text-primary"
                        :aria-current="activeColumn?.column.id === column.id && activeColumnLayout?.id === variant.id ? 'true' : undefined"
                        :aria-label="variant.name"
                        @click="openColumn(column.id, variant.id)"
                      >
                        <CornerDownRight class="size-3.5 shrink-0" aria-hidden="true" />
                        <span class="truncate">{{ variant.name }}</span>
                        <TimelineNavigationPaused v-if="variant.paused" />
                      </button>
                    </ContextMenuTrigger>
                    <ContextMenuPortal v-if="!binding('group-appearance')" :to="recipeContextMenuHost ?? undefined">
                      <ContextMenuContent :collision-padding="8" class="z-[51] min-w-44 rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
                        <ContextMenuItem class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent" @select="toggleColumnTooltip(column.id, variant.id, variant.tooltip)">
                          <component :is="variant.tooltip ? Trash2 : MessageSquareText" class="size-4" aria-hidden="true" />
                          {{ variant.tooltip ? $t('timelineEditor.recipes.removeRecipeTooltip') : $t('timelineEditor.recipes.overrideRecipeTooltip') }}
                        </ContextMenuItem>
                        <TimelineNavigationPauseAction :paused="variant.paused" @change="pauseColumnVariant(column.id, variant.id, $event)" />
                        <ContextMenuItem :disabled="layouts.length > maxRecipeVariants" class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[disabled]:opacity-50 data-[highlighted]:bg-accent" @select="addColumnVariant(column.id, variant.id)">
                          <Copy class="size-4" aria-hidden="true" />{{ $t('uiText.duplicateC9a3458c') }}
                        </ContextMenuItem>
                        <ContextMenuItem v-if="offset > 1" class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent" @select="moveColumnVariant(column.id, offset - 1, -1)">
                          <ArrowUp class="size-4" aria-hidden="true" />{{ $t('timelineEditor.recipes.moveConditionUp') }}
                        </ContextMenuItem>
                        <ContextMenuItem v-if="offset > 0 && offset < layouts.length - 1" class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent" @select="moveColumnVariant(column.id, offset - 1, 1)">
                          <ArrowDown class="size-4" aria-hidden="true" />{{ $t('timelineEditor.recipes.moveConditionDown') }}
                        </ContextMenuItem>
                        <ContextMenuItem class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-destructive outline-none data-[highlighted]:bg-destructive/10" @select="removeColumnVariant(column.id, variant.id)">
                          <Trash2 class="size-4" aria-hidden="true" />{{ $t('timelineEditor.recipes.removeLayoutVariant') }}
                        </ContextMenuItem>
                      </ContextMenuContent>
                    </ContextMenuPortal>
                  </ContextMenuRoot>
                </div>
              </template>
              <TabsTrigger
                v-if="!binding('columns') && !columnEntries.length" value="columns" :class="navigationItemClass"
                @click="settingsMenuOpen = false"
              >
                {{ $t('timelineEditor.noColumns') }}
              </TabsTrigger>
            </CollapsibleContent>
          </Collapsible>
          <Collapsible
            v-for="category in recipeCategories" :key="category.target" v-model:open="expandedRecipeGroups[category.target]"
            class="mt-2"
            @dragover="updateRecipeDropTarget($event, category.target)"
            @dragleave="leaveRecipeDropTarget($event, category.target)"
            @drop="dropRecipe($event, category.target)"
          >
            <div
              class="relative flex min-w-0 items-center rounded-md"
              :class="{ 'ring-1 ring-inset ring-primary': recipeDropTarget === category.target }"
            >
              <CollapsibleTrigger
                :class="navigationHeadingClass" class="pr-16"
                :aria-label="category.label"
              >
                <span class="truncate">{{ category.label }}</span>
              </CollapsibleTrigger>
              <TabsTrigger
                :value="category.settingsTab" :class="navigationSettingsClass" class="right-8"
                :aria-label="category.settingsLabel" :data-tooltip="category.settingsLabel"
                @click="settingsMenuOpen = false"
              >
                <Settings class="size-3.5" aria-hidden="true" />
              </TabsTrigger>
              <button
                type="button"
                :class="navigationGroupActionClass"
                :aria-label="category.add" :data-tooltip="category.add"
                @click="error = createRecipe(undefined, category.target) ?? ''"
              >
                <Plus class="size-3.5" aria-hidden="true" />
              </button>
            </div>
            <CollapsibleContent v-if="expandedRecipeGroups[category.target]" class="mt-0.5 grid gap-0.5">
              <InheritedRecipe v-for="entry in category.inherited" :key="entry.tab" :entry="entry" />
              <template v-for="recipe in category.recipes" :key="recipe.key">
                <ContextMenuRoot>
                  <ContextMenuTrigger as-child>
                    <div class="timeline-recipe-row relative min-w-0" :class="{ 'opacity-50': draggedRecipe?.index === recipe.index }">
                      <TabsTrigger
                        :value="recipe.id" :aria-label="recipe.label" aria-haspopup="menu"
                        :data-variant-page="activeRecipe?.key === recipe.key && activeRecipeVariant ? '' : undefined"
                        :class="navigationItemClass" class="h-7 gap-1.5 pl-7"
                        @mousedown.right.prevent
                        @click="settingsMenuOpen = false; openRecipe(recipe.index)"
                      >
                        <span class="min-w-0 truncate" :class="{ 'timeline-recipe-paused text-muted-foreground': recipe.paused }">{{ recipe.label }}</span>
                        <TimelineNavigationPaused v-if="recipe.paused" />
                      </TabsTrigger>
                      <span
                        class="timeline-recipe-action absolute inset-y-0 left-0 grid w-6 cursor-grab place-items-center rounded-md text-muted-foreground hover:text-foreground active:cursor-grabbing"
                        draggable="true"
                        :data-tooltip="$t('timelineEditor.recipes.dragRecipeHint')" aria-hidden="true"
                        @dragstart="startRecipeDrag($event, recipe.index)" @dragend="resetRecipeDrag"
                      >
                        <GripVertical class="pointer-events-none size-3.5" />
                      </span>
                    </div>
                  </ContextMenuTrigger>
                  <ContextMenuPortal :to="recipeContextMenuHost ?? undefined">
                    <ContextMenuContent :collision-padding="8" class="z-[51] min-w-44 rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
                      <ContextMenuItem
                        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-accent"
                        :disabled="recipe.layouts.length > maxRecipeVariants" @select="addRecipeVariant(recipe.index)"
                      >
                        <ListTree class="size-4" aria-hidden="true" />{{ $t('timelineEditor.recipes.addLayoutVariant') }}
                      </ContextMenuItem>
                      <ContextMenuItem
                        v-if="recipe.target !== 'background'"
                        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                        @select="toggleRecipeTooltip(recipe.index, undefined, recipe.tooltip)"
                      >
                        <component :is="recipe.tooltip ? Trash2 : MessageSquareText" class="size-4" aria-hidden="true" />
                        {{ recipe.tooltip ? $t('timelineEditor.recipes.removeRecipeTooltip') : $t('timelineEditor.recipes.overrideRecipeTooltip') }}
                      </ContextMenuItem>
                      <TimelineNavigationPauseAction :paused="recipe.paused" @change="updateRecipe(recipe.index, { paused: $event })" />
                      <ContextMenuItem
                        class="flex cursor-pointer select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                        @select="duplicateRecipe(recipe.index)"
                      >
                        <Copy class="size-4" aria-hidden="true" />{{ $t('uiText.duplicateC9a3458c') }}
                      </ContextMenuItem>
                      <ContextMenuItem
                        class="flex cursor-pointer select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-destructive outline-none data-[highlighted]:bg-destructive/10"
                        @select="removeRecipe(recipe.index)"
                      >
                        <Trash2 class="size-4" aria-hidden="true" />
                        {{ $t('timelineEditor.recipes.remove') }}
                      </ContextMenuItem>
                    </ContextMenuContent>
                  </ContextMenuPortal>
                </ContextMenuRoot>
                <div v-if="recipe.layouts.length" class="ml-4 grid min-w-0 gap-0.5 border-l border-border/70 pl-1">
                  <ContextMenuRoot v-for="(variant, offset) in recipe.layouts" :key="variant.id === null ? 'base' : `variant:${variant.id}`">
                    <ContextMenuTrigger as-child>
                      <button
                        type="button" class="flex h-7 min-w-0 items-center gap-1.5 rounded-md px-1.5 text-left text-xs text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 aria-current:bg-primary/10 aria-current:text-primary"
                        :aria-current="activeRecipe?.key === recipe.key && activeRecipeVariant?.id === variant.id ? 'true' : undefined"
                        :aria-label="variant.name"
                        @click="openRecipe(recipe.index, variant.id); settingsMenuOpen = false"
                      >
                        <CornerDownRight class="size-3.5 shrink-0" aria-hidden="true" />
                        <span class="min-w-0 truncate">{{ variant.name }}</span>
                        <TimelineNavigationPaused v-if="variant.paused" />
                      </button>
                    </ContextMenuTrigger>
                    <ContextMenuPortal :to="recipeContextMenuHost ?? undefined">
                      <ContextMenuContent :collision-padding="8" class="z-[51] min-w-44 rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
                        <ContextMenuItem
                          v-if="recipe.target !== 'background'"
                          class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                          @select="toggleRecipeTooltip(recipe.index, variant.id, variant.tooltip)"
                        >
                          <component :is="variant.tooltip ? Trash2 : MessageSquareText" class="size-4" aria-hidden="true" />
                          {{ variant.tooltip ? $t('timelineEditor.recipes.removeRecipeTooltip') : $t('timelineEditor.recipes.overrideRecipeTooltip') }}
                        </ContextMenuItem>
                        <TimelineNavigationPauseAction :paused="variant.paused" @change="pauseRecipeVariant(recipe.index, variant.id, $event)" />
                        <ContextMenuItem
                          class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-accent"
                          :disabled="recipe.layouts.length > maxRecipeVariants"
                          @select="duplicateRecipeVariant(recipe.index, variant.id)"
                        >
                          <Copy class="size-4" aria-hidden="true" />{{ $t('uiText.duplicateC9a3458c') }}
                        </ContextMenuItem>
                        <ContextMenuItem
                          v-if="offset > 1" class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                          @select="moveRecipeVariant(recipe.index, offset - 1, -1)"
                        >
                          <ArrowUp class="size-4" aria-hidden="true" />{{ $t('timelineEditor.recipes.moveConditionUp') }}
                        </ContextMenuItem>
                        <ContextMenuItem
                          v-if="offset > 0 && offset < recipe.layouts.length - 1" class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                          @select="moveRecipeVariant(recipe.index, offset - 1, 1)"
                        >
                          <ArrowDown class="size-4" aria-hidden="true" />{{ $t('timelineEditor.recipes.moveConditionDown') }}
                        </ContextMenuItem>
                        <ContextMenuItem
                          class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-destructive outline-none data-[highlighted]:bg-destructive/10"
                          @select="removeRecipeVariant(recipe.index, variant.id)"
                        >
                          <Trash2 class="size-4" aria-hidden="true" />{{ $t('timelineEditor.recipes.removeLayoutVariant') }}
                        </ContextMenuItem>
                      </ContextMenuContent>
                    </ContextMenuPortal>
                  </ContextMenuRoot>
                </div>
              </template>
              <button
                v-if="!category.recipes.length"
                type="button"
                class="flex h-7 items-center gap-1.5 rounded-md px-2 text-left text-sm font-medium text-foreground outline-none dark:text-muted-foreground hover:bg-accent/70 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                @click="error = createRecipe(undefined, category.target) ?? ''"
              >
                <Plus class="size-3" aria-hidden="true" />
                {{ category.add }}
              </button>
            </CollapsibleContent>
          </Collapsible>
          <Collapsible v-model:open="tooltipListOpen" class="mt-2">
            <div class="relative flex items-center">
              <CollapsibleTrigger :class="navigationHeadingClass" class="pr-16">
                <span class="truncate">{{ $t('timelineEditor.tooltips.title') }}</span>
              </CollapsibleTrigger>
              <TabsTrigger
                :value="tooltipSettingsTab" :class="navigationSettingsClass" class="right-8"
                :aria-label="$t('timelineEditor.tooltips.settings')" :data-tooltip="$t('timelineEditor.tooltips.settings')"
                @click="settingsMenuOpen = false"
              >
                <Settings class="size-3.5" aria-hidden="true" />
              </TabsTrigger>
              <button
                type="button" :class="navigationGroupActionClass"
                :disabled="Boolean(binding('tooltip-settings'))"
                :aria-label="$t('timelineEditor.tooltips.add')" :data-tooltip="$t('timelineEditor.tooltips.add')"
                @click="addTooltip()"
              >
                <Plus class="size-3.5" aria-hidden="true" />
              </button>
            </div>
            <CollapsibleContent class="mt-0.5 grid gap-0.5">
              <InheritedRecipe v-for="entry in inheritedEntries.filter(item => item.kind === 'tooltip')" :key="entry.tab" :entry="entry" />
              <template v-for="(tooltip, index) in tooltipEntries" :key="tooltip.tab">
                <ContextMenuRoot>
                  <ContextMenuTrigger as-child>
                    <div class="timeline-recipe-row relative min-w-0" @dragover="allowTooltipDrop($event, tooltip.id)" @drop="dropTooltip($event, tooltip.id)">
                      <TabsTrigger
                        :value="tooltip.tab" :class="navigationItemClass" class="h-7 truncate pl-7"
                        :aria-label="tooltip.name"
                        :data-variant-page="activeTooltip?.tab === tooltip.tab && activeTooltipLayout ? '' : undefined"
                        @mousedown.right.prevent @click="openTooltip(tooltip.tab); settingsMenuOpen = false"
                      >
                        <span class="truncate" :class="{ 'timeline-recipe-paused text-muted-foreground': tooltip.definition.paused }">{{ tooltip.name }}</span>
                        <TimelineNavigationPaused v-if="tooltip.definition.paused" />
                      </TabsTrigger>
                      <span
                        v-if="!binding('tooltip-settings')"
                        draggable="true"
                        class="timeline-recipe-action absolute inset-y-0 left-0 grid w-6 cursor-grab place-items-center rounded-md text-muted-foreground hover:text-foreground active:cursor-grabbing"
                        :data-tooltip="$t('timelineEditor.tooltips.reorder')"
                        @dragstart="startTooltipDrag($event, tooltip.id)" @dragend="draggedTooltip = undefined"
                      >
                        <GripVertical class="pointer-events-none size-3.5" aria-hidden="true" />
                      </span>
                    </div>
                  </ContextMenuTrigger>
                  <ContextMenuPortal v-if="!binding('tooltip-settings')" :to="recipeContextMenuHost ?? undefined">
                    <ContextMenuContent :collision-padding="8" class="z-[51] min-w-44 rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
                      <ContextMenuItem
                        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-accent"
                        :disabled="tooltip.layouts.length > MAX_TIMELINE_TOOLTIP_LAYOUT_VARIANTS" @select="addTooltipVariant(tooltip)"
                      >
                        <ListTree class="size-4" aria-hidden="true" />{{ $t('timelineEditor.recipes.addLayoutVariant') }}
                      </ContextMenuItem>
                      <TimelineNavigationPauseAction :paused="tooltip.definition.paused" @change="changeTooltip(tooltip.id, { paused: $event || undefined })" />
                      <ContextMenuItem
                        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                        @select="addTooltip(tooltip.id)"
                      >
                        <Copy class="size-4" aria-hidden="true" />{{ $t('uiText.duplicateC9a3458c') }}
                      </ContextMenuItem>
                      <ContextMenuItem
                        v-if="index > 0" class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                        @select="moveTooltip(tooltip.id, tooltipEntries[index - 1]!.id)"
                      >
                        <ArrowUp class="size-4" aria-hidden="true" />{{ $t('timelineEditor.tooltips.up') }}
                      </ContextMenuItem>
                      <ContextMenuItem
                        v-if="index + 1 < tooltipEntries.length" class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                        @select="moveTooltip(tooltip.id, tooltipEntries[index + 1]!.id)"
                      >
                        <ArrowDown class="size-4" aria-hidden="true" />{{ $t('timelineEditor.tooltips.down') }}
                      </ContextMenuItem>
                      <ContextMenuItem
                        class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-destructive outline-none data-[highlighted]:bg-destructive/10"
                        @select="removeTooltip(tooltip, index)"
                      >
                        <Trash2 class="size-4" aria-hidden="true" />{{ $t('timelineEditor.tooltips.remove') }}
                      </ContextMenuItem>
                    </ContextMenuContent>
                  </ContextMenuPortal>
                </ContextMenuRoot>
                <div v-if="tooltip.layouts.length" class="ml-4 grid min-w-0 gap-0.5 border-l border-border/70 pl-1">
                  <ContextMenuRoot v-for="(variant, offset) in tooltip.layouts" :key="variant.id === null ? 'base' : `variant:${variant.id}`">
                    <ContextMenuTrigger as-child>
                      <div class="relative min-w-0" @dragover="variant.id !== null && allowTooltipDrop($event, variant.id, tooltip.id)" @drop="variant.id !== null && dropTooltip($event, variant.id, tooltip.id)">
                        <button
                          type="button"
                          class="flex h-7 w-full min-w-0 items-center gap-1.5 rounded-md py-0 pl-6 pr-1.5 text-left text-xs text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 aria-current:bg-primary/10 aria-current:text-primary"
                          :aria-current="activeTooltip?.tab === tooltip.tab && activeTooltipLayout?.id === variant.id ? 'true' : undefined"
                          :aria-label="variant.name"
                          @click="openTooltip(tooltip.tab, variant.id); settingsMenuOpen = false"
                        >
                          <CornerDownRight class="size-3.5 shrink-0" aria-hidden="true" />
                          <span class="min-w-0 truncate">{{ variant.name }}</span>
                          <TimelineNavigationPaused v-if="variant.paused" />
                        </button>
                        <span
                          v-if="variant.id !== null && !binding('tooltip-settings')" draggable="true"
                          class="absolute inset-y-0 left-0 grid w-6 cursor-grab place-items-center rounded-md text-muted-foreground hover:text-foreground active:cursor-grabbing"
                          :data-tooltip="$t('timelineEditor.tooltips.reorder')"
                          @dragstart="startTooltipDrag($event, variant.id, tooltip.id)" @dragend="draggedTooltip = undefined"
                        >
                          <GripVertical class="pointer-events-none size-3.5" aria-hidden="true" />
                        </span>
                      </div>
                    </ContextMenuTrigger>
                    <ContextMenuPortal v-if="!binding('tooltip-settings')" :to="recipeContextMenuHost ?? undefined">
                      <ContextMenuContent :collision-padding="8" class="z-[51] min-w-44 rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
                        <TimelineNavigationPauseAction :paused="variant.paused" @change="pauseTooltipVariant(tooltip, variant.id, $event)" />
                        <ContextMenuItem
                          class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-accent"
                          :disabled="tooltip.layouts.length > MAX_TIMELINE_TOOLTIP_LAYOUT_VARIANTS"
                          @select="addTooltipVariant(tooltip, variant.id)"
                        >
                          <Copy class="size-4" aria-hidden="true" />{{ $t('uiText.duplicateC9a3458c') }}
                        </ContextMenuItem>
                        <ContextMenuItem
                          v-if="offset > 1 && variant.id !== null" class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                          @select="moveTooltip(variant.id, tooltip.definition.variants![offset - 2]!.id, tooltip.id)"
                        >
                          <ArrowUp class="size-4" aria-hidden="true" />{{ $t('timelineEditor.tooltips.up') }}
                        </ContextMenuItem>
                        <ContextMenuItem
                          v-if="offset > 0 && offset + 1 < tooltip.layouts.length && variant.id !== null" class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                          @select="moveTooltip(variant.id, tooltip.definition.variants![offset]!.id, tooltip.id)"
                        >
                          <ArrowDown class="size-4" aria-hidden="true" />{{ $t('timelineEditor.tooltips.down') }}
                        </ContextMenuItem>
                        <ContextMenuItem
                          class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-destructive outline-none data-[highlighted]:bg-destructive/10"
                          @select="removeTooltipVariant(tooltip, variant.id)"
                        >
                          <Trash2 class="size-4" aria-hidden="true" />{{ $t('timelineEditor.recipes.removeLayoutVariant') }}
                        </ContextMenuItem>
                      </ContextMenuContent>
                    </ContextMenuPortal>
                  </ContextMenuRoot>
                </div>
              </template>
            </CollapsibleContent>
          </Collapsible>
          <Collapsible v-model:open="markerListOpen" class="mt-2">
            <ContextMenuRoot>
              <ContextMenuTrigger as-child>
                <div class="relative flex items-center">
                  <CollapsibleTrigger :class="navigationHeadingClass" class="pr-16">
                    <span class="truncate">{{ $t('timelineEditor.markers.configuredTitle') }}</span>
                  </CollapsibleTrigger>
                  <TabsTrigger
                    v-if="binding('marker-settings')"
                    :value="markerSettingsTab" :class="navigationSettingsClass" class="right-8"
                    :aria-label="$t('timelineEditor.markers.expression')" :data-tooltip="$t('timelineEditor.markers.expression')"
                    @click="openMarker(markerSettingsTab)"
                  >
                    <CodeXml class="size-3.5" aria-hidden="true" />
                  </TabsTrigger>
                  <button
                    type="button" :class="navigationGroupActionClass" :disabled="Boolean(binding('marker-settings') || configuredMarkersOwner)"
                    :aria-label="$t('timelineEditor.markers.add')" :data-tooltip="$t('timelineEditor.markers.add')"
                    @click="addConfiguredMarker()"
                  >
                    <Plus class="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </ContextMenuTrigger>
              <ContextMenuPortal v-if="!binding('marker-settings') && !configuredMarkersOwner" :to="recipeContextMenuHost ?? undefined">
                <ContextMenuContent :collision-padding="8" class="z-[51] min-w-44 rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
                  <ContextMenuItem
                    class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                    @select="addConfiguredMarker('line')"
                  >
                    <Plus class="size-4" aria-hidden="true" />{{ $t('timelineEditor.markers.addLineManually') }}
                  </ContextMenuItem>
                  <ContextMenuItem
                    class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none data-[highlighted]:bg-accent"
                    @select="addConfiguredMarker('range')"
                  >
                    <Plus class="size-4" aria-hidden="true" />{{ $t('timelineEditor.markers.addRangeManually') }}
                  </ContextMenuItem>
                </ContextMenuContent>
              </ContextMenuPortal>
            </ContextMenuRoot>
            <CollapsibleContent v-if="!binding('marker-settings')" class="mt-0.5 grid gap-0.5">
              <ContextMenuRoot v-for="{ marker, tab, label } in markerEntries" :key="tab">
                <ContextMenuTrigger as-child>
                  <div class="timeline-recipe-row relative min-w-0">
                    <TabsTrigger
                      :value="tab" :class="navigationItemClass" class="h-7"
                      :aria-label="label" @mousedown.right.prevent @click="openMarker(tab)"
                    >
                      <span class="size-2.5 shrink-0 rounded-full ring-1 ring-foreground/10" :style="{ background: marker.color ?? '#ef4444' }" aria-hidden="true" />
                      <span class="truncate" :class="{ 'timeline-recipe-paused text-muted-foreground': marker.paused }">{{ label }}</span>
                      <TimelineNavigationPaused v-if="marker.paused" />
                    </TabsTrigger>
                  </div>
                </ContextMenuTrigger>
                <ContextMenuPortal v-if="!configuredMarkersOwner" :to="recipeContextMenuHost ?? undefined">
                  <ContextMenuContent :collision-padding="8" class="z-[51] min-w-44 rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
                    <TimelineNavigationPauseAction :paused="marker.paused" @change="changeConfiguredMarker(marker.id, { paused: $event || undefined })" />
                    <ContextMenuItem
                      class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-destructive outline-none data-[highlighted]:bg-destructive/10"
                      @select="removeConfiguredMarker(marker.id)"
                    >
                      <Trash2 class="size-4" aria-hidden="true" />{{ $t('timelineEditor.markers.remove') }}
                    </ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenuPortal>
              </ContextMenuRoot>
              <p v-if="!markerEntries.length" class="px-2 py-1.5 text-xs text-muted-foreground">
                {{ $t('timelineEditor.markers.empty') }}
              </p>
            </CollapsibleContent>
          </Collapsible>
          <Collapsible v-model:open="personalMarkerListOpen" class="mt-2">
            <div class="relative flex items-center">
              <CollapsibleTrigger :class="navigationHeadingClass" class="pr-8">
                <span class="truncate">{{ $t('timelineEditor.markers.personalTitle') }}</span>
              </CollapsibleTrigger>
              <button
                type="button" :class="navigationGroupActionClass" :disabled="Boolean(binding('marker-settings') || personalMarkersOwner)"
                :aria-label="$t('timelineEditor.markers.addVariant')" :data-tooltip="$t('timelineEditor.markers.addVariant')" @click="addPersonalMarker"
              >
                <Plus class="size-3.5" aria-hidden="true" />
              </button>
            </div>
            <CollapsibleContent v-if="!binding('marker-settings')" class="mt-0.5 grid gap-0.5">
              <ContextMenuRoot v-for="{ marker, tab, label } in personalMarkerEntries" :key="tab">
                <ContextMenuTrigger as-child>
                  <div class="timeline-recipe-row relative min-w-0">
                    <TabsTrigger :value="tab" :class="navigationItemClass" @click="openPersonalMarker(tab)">
                      <Flag class="size-3.5 shrink-0" aria-hidden="true" />
                      <span class="truncate" :class="{ 'timeline-recipe-paused text-muted-foreground': marker.paused }">{{ label }}</span>
                      <TimelineNavigationPaused v-if="marker.paused" />
                    </TabsTrigger>
                  </div>
                </ContextMenuTrigger>
                <ContextMenuPortal v-if="!personalMarkersOwner" :to="recipeContextMenuHost ?? undefined">
                  <ContextMenuContent :collision-padding="8" class="z-[51] min-w-44 rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
                    <TimelineNavigationPauseAction :paused="marker.paused" @change="changePersonalMarker(marker.id, { paused: $event || undefined })" />
                    <ContextMenuItem
                      class="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-destructive outline-none data-[highlighted]:bg-destructive/10"
                      @select="removePersonalMarker(marker.id)"
                    >
                      <Trash2 class="size-4" aria-hidden="true" />{{ $t('timelineEditor.markers.removeVariant') }}
                    </ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenuPortal>
              </ContextMenuRoot>
              <p v-if="!personalMarkerEntries.length" class="px-2 py-1.5 text-xs text-muted-foreground">
                {{ $t('timelineEditor.markers.noVariants') }}
              </p>
            </CollapsibleContent>
          </Collapsible>
        </template>
      </TabsList>
    </DefineSettingsMenu>

    <SettingsNavigationPanel
      v-model="activeSection"
      v-model:sidebar-width="view.sidebarWidth"
      :activation-mode="wideSettings ? 'automatic' : 'manual'"
      :default-sidebar-width="216"
      class="h-full rounded-none border-0 shadow-none"
      navigation-class="bg-muted/20"
      :separator-label="$t('documentMetadata.resizeNavigation')"
    >
      <template #navigation>
        <SettingsMenu v-if="wideSettings" />
      </template>

      <div
        class="flex shrink-0 flex-wrap items-center gap-2 border-b border-border/70 px-3 pb-2"
        :class="{ 'lg:hidden': projection.tag !== 'TimelineGroup' && toolbarHost }"
      >
        <TimelineSelectField
          v-if="projection.tag === 'TimelineGroup'"
          :model-value="chartChoice"
          :options="[{ value: 'group', label: $t('timelineEditor.group') }, ...chartChoices]"
          :label="$t('timelineEditor.chart')"
          class="min-w-0 max-w-64 flex-1 lg:flex-initial @md/settings:w-64"
          @update:model-value="chooseChart($event)"
        />
        <PopoverRoot v-if="!wideSettings" v-model:open="settingsMenuOpen">
          <PopoverTrigger as-child>
            <Button type="button" variant="outline" size="sm" class="min-w-0 max-w-48 flex-1 justify-between" :aria-label="$t('timelineEditor.settings')">
              <span class="truncate">{{ activeSectionLabel }}</span>
              <ChevronDown class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </Button>
          </PopoverTrigger>
          <PopoverPortal>
            <PopoverContent
              align="start" :side-offset="4" :collision-padding="8" :aria-label="$t('timelineEditor.settings')"
              class="z-50 w-64 max-w-[calc(100vw-1rem)] rounded-md border bg-popover text-popover-foreground shadow-md"
            >
              <div class="max-h-[var(--reka-popover-content-available-height)] overflow-y-auto overscroll-contain">
                <SettingsMenu />
              </div>
              <div ref="recipeContextMenuHost" />
            </PopoverContent>
          </PopoverPortal>
        </PopoverRoot>
        <Teleport :to="toolbarHost ?? undefined" :disabled="!toolbarHost">
          <TooltipProvider>
            <div class="flex shrink-0 items-center gap-1" :class="{ 'rounded-md border bg-muted/40 p-0.5': toolbarHost }">
              <Tooltip v-if="recipeOpen">
                <TooltipTrigger as-child>
                  <Button size="icon" class="size-8" :variant="settingsOpen ? 'secondary' : 'ghost'" :aria-label="$t('timelineEditor.recipes.constructor')" :aria-pressed="settingsOpen" :aria-disabled="freezePane && settingsOpen" @click="!(freezePane && settingsOpen) && (view.constructorOpen = !settingsOpen)">
                    <PanelLeft class="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{{ $t('timelineEditor.recipes.constructor') }}</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger as-child>
                  <Button size="icon" class="size-8" :variant="previewOpen ? 'secondary' : 'ghost'" :aria-label="$t('runtimeWorkflow.preview')" :aria-pressed="previewOpen" :aria-controls="previewOpen ? previewId : undefined" :aria-disabled="freezePane && previewOpen" @click="!(freezePane && previewOpen) && (previewOpen = !previewOpen)">
                    <Eye class="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{{ $t('runtimeWorkflow.preview') }}</TooltipContent>
              </Tooltip>
              <Tooltip v-if="recipeOpen">
                <TooltipTrigger as-child>
                  <Button size="icon" class="size-8" :variant="showJson ? 'secondary' : 'ghost'" :aria-label="$t('timelineEditor.recipes.jsonPanel')" :aria-pressed="showJson" :aria-disabled="freezePane && showJson" @click="!(freezePane && showJson) && (view.jsonOpen = !showJson)">
                    <CodeXml class="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{{ $t('timelineEditor.recipes.jsonPanel') }}</TooltipContent>
              </Tooltip>
            </div>
          </TooltipProvider>
        </Teleport>
      </div>

      <p v-if="error" role="alert" class="mx-3 mt-3 shrink-0 rounded-md border border-destructive/25 bg-destructive/5 px-3 py-2 text-xs leading-5 text-destructive">
        {{ error }}
      </p>

      <div ref="settingsBody" class="flex min-h-0 flex-1 flex-col">
        <SplitterGroup :direction="splitDirection" auto-save-id="timeline-editor-v2" :storage="splitterStorage" class="min-h-0 min-w-0 flex-1">
          <SplitterPanel v-if="settingsOpen" :id="splitterPanelIds.settings" :order="1" :min-size="panelCount > 1 ? 18 : 0" :default-size="panelCount === 3 ? 42 : panelCount === 2 ? 50 : 100" class="flex min-h-0 min-w-0 flex-col">
            <TabsContent value="general" class="timeline-settings-tab">
              <TimelineSettingsSection>
                <TimelineSettingsGroup v-if="groupSelected">
                  <TimelineSettingsRow v-if="attribute('range')" :label="$t('timelineEditor.groupRange')">
                    <TimelineBoundValue :expression="binding('range') ?? $t('timelineEditor.initialRange')" @open="openBinding('range')" />
                  </TimelineSettingsRow>
                  <TimelineSettingsRow
                    v-for="field in groupFields" :key="field.key"
                    :label="field.label" :for="fieldControlId('group', field.key)"
                  >
                    <TimelineBoundValue v-if="binding(field.key)" :expression="binding(field.key)!" @open="openBinding(field.key)" />
                    <TimelineFieldControl v-else :id="fieldControlId('group', field.key)" :field="field" :value="literal(field.key)" @commit="set(field.key, $event)" />
                  </TimelineSettingsRow>
                </TimelineSettingsGroup>

                <template v-else>
                  <TimelineSettingsGroup :title="$t('timelineEditor.settingsUi.size')">
                    <TimelineSettingsRow v-if="binding('options')" :label="$t('timelineEditor.options')">
                      <TimelineBoundValue :expression="binding('options')!" @open="openBinding('options')" />
                    </TimelineSettingsRow>
                    <TimelineSettingsRow
                      v-for="field in chartFields" :key="field.key"
                      :label="field.label" :hint="field.hint" :for="fieldControlId('chart', field.key)"
                      :preset-owner="owner(`attributes.${field.key}`)"
                    >
                      <TimelineBoundValue v-if="binding(field.key) && !owner(`attributes.${field.key}`)" :expression="binding(field.key)!" @open="openBinding(field.key)" />
                      <TimelineFieldControl v-else :id="fieldControlId('chart', field.key)" :field="field" :value="effectiveAttribute(field.key)" :disabled="Boolean(owner(`attributes.${field.key}`))" @commit="set(field.key, $event)" />
                    </TimelineSettingsRow>
                  </TimelineSettingsGroup>

                  <TimelineSettingsGroup :title="$t('timelineEditor.presets.title')">
                    <div class="flex min-w-0 items-center gap-2 py-1">
                      <div class="min-w-0 flex-1">
                        <TimelineBoundValue v-if="binding('preset')" :expression="binding('preset')!" @open="openBinding('preset')" />
                        <SearchableSelect
                          v-else size="compact" trigger-class="w-full"
                          :model-value="presetChoice" :options="presetOptions"
                          :placeholder="$t('timelineEditor.presets.local')" :aria-label="$t('timelineEditor.preset')"
                          @update:model-value="choosePreset"
                        />
                      </div>
                      <Button
                        v-if="copyablePreset" type="button" variant="outline" size="icon" class="size-8 shrink-0"
                        :title="$t('timelineEditor.presets.copy')" :aria-label="$t('timelineEditor.presets.copy')"
                        @click="requestCopy"
                      >
                        <Copy class="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                    <p v-if="publicationTarget" class="mb-1 break-all font-mono text-xs text-muted-foreground">
                      {{ [publicationTarget.identity, publicationTarget.version].join('@') }}
                    </p>
                    <TimelineSettingsRow v-if="binding('settings') && legacySettingsActive && effectivePresetName" :label="$t('timelineEditor.presets.settings')">
                      <TimelineBoundValue :expression="binding('settings')!" @open="openBinding('settings')" />
                    </TimelineSettingsRow>
                    <template v-else>
                      <TimelineSettingsRow
                        v-for="field in presetFields" :key="field.key"
                        :label="field.label" :for="fieldControlId('setting', field.key)"
                      >
                        <TimelineFieldControl :id="fieldControlId('setting', field.key)" :field="field" :value="settings[field.key]" @commit="setSetting(field.key, $event)" />
                      </TimelineSettingsRow>
                    </template>
                    <p v-if="effectivePresetName && !portablePreset" class="text-xs leading-5 text-muted-foreground">
                      {{ $t('timelineEditor.presets.portability') }}
                    </p>
                    <div v-if="mayPublish" class="pt-2">
                      <Button
                        type="button" variant="outline" size="sm" class="h-8 gap-1.5 text-xs"
                        :disabled="publicationBlocked" @click="openPublication"
                      >
                        <Upload class="size-3.5" aria-hidden="true" />
                        {{ $t('timelineEditor.presets.saveShort') }}
                      </Button>
                      <p v-if="publicationBlocked && portablePreset" class="mt-1 text-xs text-muted-foreground">
                        {{ $t('timelineEditor.presets.dynamicConfiguration') }}
                      </p>
                    </div>
                    <p v-if="published" class="mt-3 rounded-md bg-muted/60 px-3 py-2 text-xs" role="status">
                      {{ $t('timelineEditor.presets.published', { module: published }) }}
                    </p>
                  </TimelineSettingsGroup>

                  <div ref="presetProfilesHost" class="empty:hidden" />
                </template>
              </TimelineSettingsSection>
            </TabsContent>

            <TabsContent v-if="!groupSelected && !activeColumn" value="columns" class="timeline-settings-tab">
              <TimelineSettingsSection>
                <TimelineBoundValue v-if="binding('columns')" :expression="binding('columns')!" @open="openBinding('columns')" />
                <p v-else class="text-sm text-muted-foreground">
                  {{ $t('timelineEditor.noColumns') }}
                </p>
              </TimelineSettingsSection>
            </TabsContent>

            <TabsContent v-if="!groupSelected" :value="columnSettingsTab" class="timeline-settings-tab">
              <TimelineSettingsSection>
                <TimelineSettingsGroup :title="$t('timelineEditor.columnSettings.title')">
                  <TimelineBoundValue v-if="binding('options')" :expression="binding('options')!" @open="openBinding('options')" />
                  <template v-else>
                    <TimelineSettingsRow
                      v-for="{ path, field } in columnOptionFields" :key="field.key"
                      :label="field.label" :for="fieldControlId(path, field.key)" :preset-owner="owner(optionPath(path, field.key))"
                    >
                      <TimelineFieldControl
                        :id="fieldControlId(path, field.key)" :field="field" :value="visibleOptionValues(path)[field.key]"
                        :disabled="Boolean(owner(optionPath(path, field.key)))" :inherited="inheritedOption(path, field.key)"
                        hide-default-option @commit="setOption(path, field.key, $event)"
                      />
                    </TimelineSettingsRow>
                  </template>
                </TimelineSettingsGroup>
              </TimelineSettingsSection>
            </TabsContent>

            <TabsContent v-if="activeColumn" :key="activeColumn.tab" :value="activeColumn.tab" :aria-label="activeColumnLayout?.name ?? activeColumn.label" class="timeline-settings-tab">
              <TimelineSettingsSection>
                <TimelineSettingsGroup
                  v-if="!activeColumnLayout"
                  :title="activeColumn.label"
                  :description="inheritedColumns ? $t('timelineEditor.presets.managed', { name: recipePresetName }) : undefined"
                >
                  <TimelineSettingsRow :preset-owner="inheritedColumns ? recipePresetName : undefined" :label="$t('timelineEditor.title')">
                    <TimelineBindingInput
                      class="w-full"
                      :value="activeColumn.column.titleExpression ?? activeColumn.column.title ?? ''"
                      :binding="activeColumn.column.titleExpression !== undefined"
                      :label="$t('timelineEditor.title')" :bindings="expressionBindings" scope="timeline-title"
                      expression-example="t('timeline:columns.name', 'Имя')"
                      @change="(value, bound) => activeColumn && changeColumn(activeColumn.index, bound ? { titleExpression: value } : { title: value, titleExpression: undefined })"
                    />
                  </TimelineSettingsRow>
                  <TimelineSettingsRow :preset-owner="inheritedColumns ? recipePresetName : undefined" :label="$t('timelineEditor.field')">
                    <TimelineBindingInput
                      class="w-full"
                      :value="activeColumn.column.valueExpression ?? activeColumn.column.field"
                      :binding="activeColumn.column.valueExpression !== undefined"
                      :label="$t('timelineEditor.field')" :bindings="columnBindings" scope="timeline-column"
                      expression-example="$group.resource.name"
                      @change="(value, bound) => activeColumn && changeColumn(activeColumn.index, bound ? { valueExpression: value } : { field: value, valueExpression: undefined })"
                    />
                  </TimelineSettingsRow>
                  <TimelineSettingsRow :preset-owner="inheritedColumns ? recipePresetName : undefined" :label="$t('timelineEditor.width')">
                    <TimelineNumberField
                      unit="px" :min="0" :label="$t('timelineEditor.width')" :model-value="activeColumn.column.width"
                      @commit="changeColumn(activeColumn.index, { width: $event ?? undefined })"
                    />
                  </TimelineSettingsRow>
                  <TimelineSettingsRow :preset-owner="inheritedColumns ? recipePresetName : undefined" :label="$t('timelineEditor.id')" :hint="$t('timelineEditor.settingsUi.columnIdHint')" :for="fieldControlId('column', 'id')">
                    <Input
                      :id="fieldControlId('column', 'id')"
                      class="h-8 w-full min-w-0 font-mono text-sm font-normal text-foreground md:text-sm @md/settings:w-56"
                      :model-value="activeColumn.column.id"
                      @change="changeColumn(activeColumn.index, { id: String(inputValue($event, 'text') ?? '') })"
                    />
                  </TimelineSettingsRow>
                </TimelineSettingsGroup>
                <SortEditor v-if="!activeColumnLayout" section="column" :column-id="activeColumn.column.id" />
                <TimelineSettingsRow v-if="binding('group-appearance')" :label="$t('timelineEditor.appearance.column')">
                  <TimelineBoundValue :expression="binding('group-appearance')!" @open="openBinding('group-appearance')" />
                </TimelineSettingsRow>
                <p v-else-if="owner(`groupAppearance.${activeColumn.column.id}.cellRecipe`)" class="text-xs text-muted-foreground">
                  {{ $t('timelineEditor.presets.managed', { name: recipePresetName }) }}
                </p>
                <TimelineGroupCellRecipeEditor
                  v-else
                  v-model:sample-group="view.columnSampleGroup"
                  :cell-recipe="(columnAppearance(activeColumn.column.id) || undefined)?.cellRecipe"
                  :variant-id="activeColumnLayout?.id"
                  :bindings="columnBindings" :column-id="activeColumn.column.id" :column-width="activeColumn.column.width"
                  :previews="chartPreviews" :prop-names="inputs" :preview-sample-host="previewSampleHost"
                  :preview-error="previewError || previewErrors[0]?.message"
                  :commit="layout => activeColumn ? changeColumnLayout(activeColumn.column.id, () => layout, typeof activeColumnLayout?.id === 'string' ? undefined : true) : false"
                  :commit-tooltip="value => activeColumn ? setColumnTooltip(activeColumn.column.id, activeColumnLayout?.id, value) : false"
                />
              </TimelineSettingsSection>
            </TabsContent>

            <TabsContent v-if="!groupSelected" value="filters" class="timeline-settings-tab">
              <TimelineSettingsSection>
                <SortEditor section="filters" />
              </TimelineSettingsSection>
            </TabsContent>

            <TabsContent v-if="!groupSelected" value="interaction-appearance" class="timeline-settings-tab">
              <TimelineSettingsSection>
                <TimelineBoundValue v-if="binding('interaction-appearance')" :expression="binding('interaction-appearance')!" @open="openBinding('interaction-appearance')" />
                <TimelineInteractionAppearanceEditor
                  v-else :local="visibleInteractionAppearance" :inherited="inheritedDefinition?.interactionAppearance"
                  :options-preview="previewDragMode" :bindings="interactionBindings" @change="set('interaction-appearance', $event ?? null)"
                />
              </TimelineSettingsSection>
            </TabsContent>

            <TabsContent v-if="!groupSelected" value="grouping" class="timeline-settings-tab">
              <TimelineSettingsSection>
                <TimelineBoundValue v-if="binding('grouping')" :expression="binding('grouping')!" @open="openBinding('grouping')" />
                <fieldset v-else :disabled="manages('grouping')" class="m-0 min-w-0 border-0 p-0">
                  <p v-if="owner('grouping')" class="mb-2 text-xs text-muted-foreground">
                    {{ $t('timelineEditor.presets.managed', { name: recipePresetName }) }}
                  </p>
                  <TimelineRowGroupingEditor
                    :key="selected.sourceRange.start" :local="manages('grouping') ? inheritedDefinition?.grouping : authoredGrouping" :inherited="inheritedDefinition?.grouping"
                    :columns="columnEntries.map(({ column, label }) => ({ value: column.id, label }))"
                    :preview="chartPreviews[0]" :bindings="expressionBindings" :prop-names="inputs"
                    :preview-sample-host="previewSampleHost" :disabled="manages('grouping')"
                    @change="set('grouping', $event ?? null)"
                  />
                </fieldset>
                <SortEditor section="group-order" />
              </TimelineSettingsSection>
            </TabsContent>

            <TabsContent v-if="activeRecipeCategory" :value="activeRecipeCategory.settingsTab" :aria-label="activeSectionLabel" class="timeline-settings-tab">
              <TimelineSettingsSection>
                <TimelineBoundValue v-if="binding('interaction-appearance')" :expression="binding('interaction-appearance')!" @open="openBinding('interaction-appearance')" />
                <TimelineSettingsGroup v-else :title="$t('timelineEditor.recipes.selection')">
                  <TimelineSelectionAppearanceEditor
                    :key="activeRecipeCategory.target" category
                    :value="visibleInteractionAppearance?.selectionByTarget?.[activeRecipeCategory.target]"
                    :preset-path="`interactionAppearance.selectionByTarget.${activeRecipeCategory.target}`"
                    :inherited="inheritedDefinition?.interactionAppearance?.selectionByTarget?.[activeRecipeCategory.target] ?? interactionAppearance?.selection ?? inheritedDefinition?.interactionAppearance?.selection"
                    @change="changeCategorySelection(activeRecipeCategory.target, $event)"
                  />
                </TimelineSettingsGroup>
              </TimelineSettingsSection>
            </TabsContent>

            <TabsContent v-if="tooltipSettingsOpen" :value="tooltipSettingsTab" :aria-label="activeSectionLabel" class="timeline-settings-tab">
              <TimelineSettingsSection>
                <TimelineBoundValue v-if="binding('tooltip-settings')" :expression="binding('tooltip-settings')!" @open="openBinding('tooltip-settings')" />
                <TimelineSettingsGroup v-else :title="$t('timelineEditor.tooltips.settings')" :description="$t('timelineEditor.tooltips.timingHint')">
                  <TimelineSettingsRow v-for="{ key, label } in tooltipTimingFields" :key="key" :label="label" :preset-owner="owner(`tooltips.timing.${key}`)" :for="`${tooltipTimingId}-${key}`">
                    <TimelineNumberField
                      :id="`${tooltipTimingId}-${key}`" :label="label" :min="0" :max="MAX_TIMELINE_TOOLTIP_DELAY"
                      :model-value="tooltipTiming[key]" :placeholder="tooltipTiming[key]" @commit="changeTooltipTiming(key, $event)"
                    />
                  </TimelineSettingsRow>
                </TimelineSettingsGroup>
              </TimelineSettingsSection>
            </TabsContent>

            <TabsContent v-if="activeInheritedEntry" :value="activeInheritedEntry.tab" class="timeline-settings-tab">
              <TimelineSettingsSection>
                <TimelineSettingsGroup :title="activeInheritedEntry.name" :description="$t('timelineEditor.presets.from', { name: recipePresetName })">
                  <TimelineSettingsRow :label="$t('timelineEditor.presets.active')">
                    <Switch
                      :checked="!activeInheritedEntry.paused" :disabled="activeInheritedEntry.authorPaused"
                      :aria-label="$t('timelineEditor.presets.active')"
                      @update:checked="pauseInherited(activeInheritedEntry, !$event)"
                    />
                  </TimelineSettingsRow>
                  <pre class="overflow-auto rounded-md bg-muted/70 p-3 text-xs leading-5">{{ JSON.stringify(activeInheritedEntry.configuration, null, 2) }}</pre>
                </TimelineSettingsGroup>
              </TimelineSettingsSection>
            </TabsContent>

            <TabsContent v-if="activeTooltip" :value="activeTooltip.tab" :aria-label="activeSectionLabel" class="timeline-settings-tab">
              <Button v-if="binding('tooltip-settings')" type="button" variant="outline" size="sm" @click="openBinding('tooltip-settings')">
                {{ $t('timelineEditor.tooltips.title') }} {{ $t('timelineEditor.sourceSuffix') }}
              </Button>
              <div v-else ref="tooltipHost" class="min-w-0">
                <TimelineTooltipEditor
                  :key="`${chartSelection}:${activeTooltip.tab}`"
                  v-model:pinned="tooltipPreviewPinned"
                  :definition="activeTooltip.definition" :when="activeTooltip.definition.when" :area="activeTooltip.definition.area ?? 'task'" :variant-id="activeTooltipLayout?.id"
                  :previews="chartPreviews" :preview-sample-host="previewSampleHost" :prop-names="inputs"
                  :commit="value => activeTooltip ? changeTooltip(activeTooltip.id, value) : false"
                  @when="changeTooltip(activeTooltip.id, { when: $event })"
                  @area="changeTooltip(activeTooltip.id, { area: $event })"
                />
              </div>
            </TabsContent>

            <TabsContent v-if="recipeOpen" :value="activeSection" :aria-label="activeSectionLabel" class="timeline-settings-tab">
              <TimelineSettingsSection>
                <div ref="recipeHost" class="min-w-0" />
              </TimelineSettingsSection>
            </TabsContent>

            <TabsContent v-if="markerSettingsOpen" :value="markerSettingsTab" :aria-label="activeSectionLabel" class="timeline-settings-tab">
              <TimelineSettingsSection>
                <TimelineBoundValue v-if="binding('marker-settings')" :expression="binding('marker-settings')!" @open="openBinding('marker-settings')" />
                <p v-else-if="!markerEntries.length" class="text-sm text-muted-foreground">
                  {{ $t('timelineEditor.markers.empty') }}
                </p>
              </TimelineSettingsSection>
            </TabsContent>

            <TabsContent v-if="activePersonalMarker" :key="activePersonalMarker.tab" :value="activePersonalMarker.tab" :aria-label="activePersonalMarker.label" class="timeline-settings-tab">
              <TimelineSettingsSection>
                <fieldset :disabled="Boolean(personalMarkersOwner)" class="m-0 min-w-0 border-0 p-0">
                  <p v-if="personalMarkersOwner" class="mb-2 text-xs text-muted-foreground">
                    {{ $t('timelineEditor.presets.managed', { name: personalMarkersOwner }) }}
                  </p>
                  <TimelinePersonalMarkerEditor
                    :value="activePersonalMarker.marker" :bindings="chartPreviews[0]?.expressionBindings" :context="chartPreviews[0]?.expressionContext"
                    @change="changePersonalMarker(activePersonalMarker.marker.id, $event)"
                  />
                </fieldset>
              </TimelineSettingsSection>
            </TabsContent>

            <TabsContent v-if="activeMarker" :key="activeMarker.tab" :value="activeMarker.tab" :aria-label="activeMarker.label" class="timeline-settings-tab">
              <TimelineSettingsSection>
                <p v-if="hasInheritedMarkers && !hasLocalConfiguredMarkers" class="text-xs text-muted-foreground">
                  {{ $t('timelineEditor.markers.inherited') }}
                </p>
                <fieldset :disabled="Boolean(configuredMarkersOwner)" class="m-0 min-w-0 border-0 p-0">
                  <p v-if="configuredMarkersOwner" class="mb-2 text-xs text-muted-foreground">
                    {{ $t('timelineEditor.presets.managed', { name: configuredMarkersOwner }) }}
                  </p>
                  <TimelineMarkersEditor
                    :marker="activeMarker.marker" :marker-title="activeMarker.label" :preview="chartPreviews[0]"
                    :placing="markerPlacement?.id === activeMarker.marker.id"
                    @marker="changeConfiguredMarker(activeMarker.marker.id, $event)"
                    @place="beginMarkerPlacement"
                  />
                </fieldset>
              </TimelineSettingsSection>
            </TabsContent>

            <TabsContent v-if="!groupSelected" value="grid" class="timeline-settings-tab">
              <TimelineSettingsSection>
                <TimelineBoundValue v-if="binding('options')" :expression="binding('options')!" @open="openBinding('options')" />
                <TimelineGridEditor
                  :key="`${chartIndex}:${effectivePresetName ?? ''}`"
                  :value="grid"
                  :theme-tokens="chartPreviews[0]?.gridThemeTokens"
                  :readonly="Boolean(binding('options')) || manages('options.grid')"
                  @change="setGridOption"
                />
              </TimelineSettingsSection>
            </TabsContent>

            <TabsContent v-if="!groupSelected" value="time-snap" class="timeline-settings-tab">
              <TimelineSettingsSection>
                <TimelineBoundValue v-if="binding('options')" :expression="binding('options')!" @open="openBinding('options')" />
                <TimelineSnapEditor v-else :local="effectiveOptions" :owners="{ snap: owner('options.snap'), scale: owner('options.snap.scale'), step: owner('options.snap.step'), snapProximityPx: owner('options.snapProximityPx') }" @change="setSnapOption" />
              </TimelineSettingsSection>
            </TabsContent>

            <template v-if="!groupSelected">
              <TabsContent v-if="!binding('options')" value="scroll" class="timeline-settings-tab">
                <TimelineSettingsSection>
                  <TimelineScrollbarsEditor
                    :key="`${chartIndex}:${effectivePresetName ?? ''}`"
                    :local="optionValues('scroll')" :effective="record(effectiveOptions.scroll)"
                    @change="setOption(undefined, 'scroll', $event)"
                  />
                </TimelineSettingsSection>
              </TabsContent>
              <TabsContent value="timeScale" class="timeline-settings-tab">
                <TimelineSettingsSection class="gap-3">
                  <TimelineBoundValue v-if="binding('options')" :expression="binding('options')!" @open="openBinding('options')" />
                  <TimelineTimeScaleEditor
                    v-else-if="activeSection === 'timeScale'" :key="chartIndex" :ref="bindTimeScaleEditor"
                    :value="visibleOptionValues('timeScale').zoomLevels" :inherited="inheritedTimeScale.zoomLevels"
                    :preset-owner="owner('options.timeScale.zoomLevels')" :inherited-preset="effectiveTimeScalePreset"
                    :inherited-presentation="effectiveTimeScalePresentation" :preview="chartPreviews[0]" :timezone="scaleTimezone"
                    :height="typeof effectiveTimeScale.height === 'number' ? effectiveTimeScale.height : undefined"
                    :min-tick-width="typeof effectiveTimeScale.minTickWidthPx === 'number' ? effectiveTimeScale.minTickWidthPx : undefined"
                    @change="setTimeScaleOption('zoomLevels', $event)" @open-preview="previewOpen = true"
                  />
                  <TimelineSettingsGroup v-if="!binding('options') && optionSections[0]" :title="$t('documentMetadata.general')">
                    <OptionFields :section="optionSections[0]" />
                    <TimelineZoomLimits
                      :key="chartIndex" :local="visibleOptionValues('viewport')" :inherited="inheritedViewport"
                      :preview-window-ms="previewOpen ? chartPreviews[0]?.timeScaleWindowMs?.value : undefined"
                      @change="setOption(undefined, 'viewport', $event)"
                    />
                    <TimelineTimeScaleAppearance
                      class="border-t pt-2" :preset="effectiveTimeScalePreset"
                      :local="localTimeScalePresentation" :inherited="inheritedTimeScalePresentation" :preview="chartPreviews[0]"
                      @change="setTimeScaleOption('presentation', $event)"
                    />
                  </TimelineSettingsGroup>
                  <TimelineSettingsGroup :title="$t('timelineEditor.timezone')">
                    <TimelineSettingsRow
                      v-if="timezoneOwner || !binding('timezone') || useContextTimezone"
                      :preset-owner="timezoneOwner" :label="$t('timelineEditor.useContextTimezone')"
                      :for="`${previewId}-context-timezone`"
                    >
                      <Switch
                        :id="`${previewId}-context-timezone`" :checked="contextTimezoneSelected" :disabled="Boolean(timezoneOwner)"
                        :aria-label="$t('timelineEditor.useContextTimezone')" @update:checked="set('timezone', $event ? '$context.timezone' : null, true)"
                      />
                    </TimelineSettingsRow>
                    <TimelineSettingsRow
                      v-if="!contextTimezoneSelected" :preset-owner="timezoneOwner"
                      :label="$t('timelineEditor.timeScale.fixedTimezone')" :for="`${previewId}-timezone`"
                    >
                      <TimelineBoundValue
                        v-if="(binding('timezone') || binding('options')) && !timezoneOwner"
                        :expression="(binding('timezone') ?? binding('options'))!" @open="openBinding(binding('timezone') ? 'timezone' : 'options')"
                      />
                      <template v-else>
                        <Input
                          :id="`${previewId}-timezone`" :list="`${previewId}-timezone-zones`"
                          class="h-8 w-full min-w-0 text-sm @md/settings:w-56" placeholder="Europe/Moscow" autocomplete="off" spellcheck="false"
                          :disabled="Boolean(timezoneOwner)" :model-value="authoredTimezone"
                          @change="literal('timezone') === undefined ? setOption(undefined, 'timezone', inputValue($event, 'text')) : set('timezone', inputValue($event, 'text'))"
                        />
                        <datalist :id="`${previewId}-timezone-zones`">
                          <option v-for="zone in timezoneZones" :key="zone" :value="zone" />
                        </datalist>
                      </template>
                    </TimelineSettingsRow>
                  </TimelineSettingsGroup>
                </TimelineSettingsSection>
              </TabsContent>
              <TabsContent v-for="section in optionSections.slice(1)" :key="section.id" :value="section.id" class="timeline-settings-tab">
                <TimelineSettingsSection>
                  <TimelineBoundValue v-if="binding('options')" :expression="binding('options')!" @open="openBinding('options')" />
                  <TimelineSettingsGroup v-else>
                    <OptionFields :section="section" />
                  </TimelineSettingsGroup>
                  <SortEditor v-if="section.id === 'tasks'" section="task-order" />
                </TimelineSettingsSection>
              </TabsContent>
            </template>
          </SplitterPanel>
          <SplitterResizeHandle v-if="settingsOpen && previewOpen" class="timeline-splitter" :aria-label="$t('timelineEditor.resizePreview')" />
          <SplitterPanel v-if="previewOpen" :id="splitterPanelIds.preview" :order="2" :min-size="panelCount > 1 ? 18 : 0" :default-size="panelCount === 3 ? 32 : panelCount === 2 ? 50 : 100" class="flex min-h-0 min-w-0 flex-col bg-card/60">
            <aside :id="previewId" class="flex min-h-0 flex-1 flex-col" :aria-label="$t('runtimeWorkflow.preview')">
              <div class="flex min-w-0 shrink-0 items-center justify-end gap-1 border-b px-3 py-1">
                <TooltipProvider>
                  <span v-if="activeSection === 'timeScale' && timeScaleEditor?.previewWindowLabel" class="mr-auto min-w-0 truncate text-xs text-muted-foreground">
                    {{ t('timelineEditor.timeScale.previewWindow', { duration: timeScaleEditor.previewWindowLabel }) }}
                  </span>
                  <Tooltip v-if="activeSection === 'timeScale' && timeScaleEditor?.canAddPreviewLevel">
                    <TooltipTrigger as-child>
                      <Button
                        type="button" size="icon" variant="ghost" class="size-7 shrink-0"
                        :aria-label="t('timelineEditor.timeScale.addPreviewLevel')" @click="timeScaleEditor?.addPreviewLevel()"
                      >
                        <Plus class="size-3.5" aria-hidden="true" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{{ t('timelineEditor.timeScale.addPreviewLevel') }}</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger as-child>
                      <Button
                        type="button" size="sm" class="h-7 gap-1.5 px-2 text-xs"
                        :variant="view.previewGroupsHidden ? 'ghost' : 'secondary'"
                        :aria-pressed="!view.previewGroupsHidden"
                        @click="view.previewGroupsHidden = !view.previewGroupsHidden"
                      >
                        <PanelLeft class="size-3.5" aria-hidden="true" />
                        {{ $t('timelineEditor.previewGroups') }}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{{ view.previewGroupsHidden ? $t('timelineEditor.showPreviewGroups') : $t('timelineEditor.hidePreviewGroups') }}</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <div v-if="markerPlacement" class="flex shrink-0 items-center justify-between gap-2 border-b bg-primary/5 px-3 py-1 text-xs">
                <div class="flex min-w-0 items-center gap-2" role="status">
                  <Flag class="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>{{ markerPlacementHint }}</span>
                </div>
                <Button type="button" variant="ghost" size="sm" class="h-7 shrink-0 text-xs" @click="markerPlacement = undefined">
                  {{ $t('timelineEditor.markers.cancelPlacement') }}
                </Button>
              </div>
              <div ref="previewHost" class="flex min-h-0 min-w-0 flex-1 flex-col" />
              <div v-if="(recipeOpen || activeTooltip || activeColumn || activeSection === 'grouping') && previewStatus === 'ready'" ref="previewSampleHost" class="min-w-0 shrink-0" />
              <TimelineSamplePreview
                v-if="previewStatus === 'ready' && selectedPreviewSample" kind="selection"
                :sample="selectedPreviewSample.sample" :label="selectedPreviewSample.label"
                :json-label="t('timelineEditor.recipes.showSelectionJson')"
                :json-title="`${t('timelineEditor.recipes.selectionJson')} · ${selectedPreviewSample.label}`"
              />
            </aside>
          </SplitterPanel>
          <SplitterResizeHandle v-if="showJson && (settingsOpen || previewOpen)" class="timeline-splitter" :aria-label="$t('timelineEditor.resizePanels')" />
          <SplitterPanel v-if="showJson" :id="splitterPanelIds.json" :order="3" :min-size="panelCount > 1 ? 16 : 0" :default-size="panelCount === 3 ? 26 : panelCount === 2 ? 50 : 100" class="flex min-h-0 min-w-0 flex-col overflow-auto">
            <div ref="jsonHost" class="flex min-h-0 flex-1 flex-col" />
          </SplitterPanel>
        </SplitterGroup>

        <TooltipProvider>
          <TimelineRecipesEditor
            v-if="recipeOpen || presetSettingsOpen"
            :key="chartSelection"
            v-model:sample-task="view.recipeSampleTask"
            :configuration-host="presetSettingsOpen ? presetProfilesHost : recipeHost"
            :show-preset="presetSettingsOpen && (!inheritedDefinition || Boolean(chartPreviews[0]?.profiles.length))"
            :json-host="jsonHost"
            :preview-sample-host="previewSampleHost"
            :recipes="selected.recipes"
            :recipe-index="recipeIndex"
            :variant-id="activeRecipeVariant?.id"
            :previews="chartPreviews"
            :preset-name="recipePresetName"
            :preview-error="previewError || previewErrors[0]?.message"
            :prop-names="inputs"
            :patch="patchRecipe"
            :commit-tooltip="(id, value) => commitRecipeTooltip(recipeIndex, id, value)"
            :create-recipe="createRecipe"
            @select-recipe="openRecipe"
          />
        </TooltipProvider>

        <AlertDialog v-model:open="copyOpen">
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{{ $t('timelineEditor.presets.copy') }}</AlertDialogTitle>
              <AlertDialogDescription>{{ $t('timelineEditor.presets.copyConfirm', { name: recipePresetName }) }}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{{ $t('moduleCatalog.cancel') }}</AlertDialogCancel>
              <Button type="button" variant="destructive" @click="copyConfiguration">
                {{ $t('timelineEditor.presets.copyConfirmAction') }}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <TimelinePresetPublishDialog
          v-if="publication" :configuration="publication"
          @close="publication = undefined"
          @saved="reference => { publication = undefined; published = reference }"
        />

        <Teleport v-if="previewEnabled" :to="previewHost ?? undefined" :disabled="!previewHost">
          <div v-show="previewHost" class="min-h-0 flex-1 overflow-auto overscroll-contain p-3">
            <p v-if="previewErrors.length" role="alert" class="text-sm text-destructive">
              {{ previewErrors[0]?.message }}
            </p>
            <p v-else-if="previewError" role="alert" class="text-sm text-destructive">
              {{ previewError }}
            </p>
            <p v-else-if="previewStatus === 'loading'" role="status" class="text-sm text-muted-foreground">
              {{ $t('timelineEditor.recipes.loading') }}
            </p>
            <template v-else-if="compilation.ir && previewStatus === 'ready'">
              <p v-if="previewPresetErrors.length" role="status" class="mb-2 rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                {{ previewPresetErrors.join(' ') }} {{ $t('timelineEditor.presetPreviewFallback') }}
              </p>
              <div :class="view.previewGroupsHidden ? 'min-w-0' : 'min-w-[34rem]'">
                <EndgeAdapterRoot root-key="sfc" :ir="compilation.ir" :props="previewData" :translate="previewTranslate" :runtime-scope-id="moduleScope?.id" />
              </div>
            </template>
          </div>
        </Teleport>
      </div>
    </SettingsNavigationPanel>
  </div>
</template>

<style scoped>
.endge-editor-surface .timeline-recipe-row > [data-state='active'][data-variant-page] {
  background-color: transparent;
  border-color: transparent;
  box-shadow: none;
  color: var(--foreground);
}

.endge-editor-surface .timeline-recipe-row > [data-state='active'][data-variant-page]:hover {
  background-color: var(--accent);
}

:is(.endge-editor-surface .timeline-recipe-row):has(> [data-state='active']:not([data-variant-page])) :is(.timeline-recipe-action, .timeline-recipe-paused) {
  color: var(--editor-active-tab-foreground);
}

:is(.endge-editor-surface .timeline-recipe-row):has(> [data-state='active']:not([data-variant-page])) .timeline-recipe-action:is(:hover, :focus-visible) {
  background-color: color-mix(in srgb, var(--editor-active-tab-foreground) 18%, transparent);
}

.timeline-splitter {
  flex: 0 0 7px;
  background: var(--muted);
  border-inline: 1px solid var(--border);
  outline: none;
  touch-action: none;
}

.timeline-splitter[data-state='hover'],
.timeline-splitter[data-state='drag'],
.timeline-splitter:focus-visible {
  background: color-mix(in srgb, var(--primary) 35%, var(--muted));
}

.timeline-splitter[data-orientation='vertical'] {
  border-inline: 0;
  border-block: 1px solid var(--border);
}

.timeline-settings-tab {
  min-width: 0;
  min-height: 0;
  flex: 1;
  margin: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding: 1.25rem 1.5rem 2rem;
}

.timeline-navigation-heading {
  padding-block: .25rem;
  padding-inline-start: .5rem;
  color: var(--muted-foreground);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: .06em;
  line-height: 1rem;
  text-transform: uppercase;
}

.timeline-navigation-heading:hover,
.timeline-navigation-heading[data-state='active'] {
  color: var(--primary);
}

.timeline-settings-tab[data-state='inactive'] {
  display: none;
}

.timeline-column-drop-before::after,
.timeline-column-drop-after::after {
  position: absolute;
  z-index: 1;
  inset-inline: 0;
  height: 2px;
  background: var(--primary);
  pointer-events: none;
  content: '';
}

.timeline-column-drop-before::after {
  top: 0;
}

.timeline-column-drop-after::after {
  bottom: 0;
}
</style>
