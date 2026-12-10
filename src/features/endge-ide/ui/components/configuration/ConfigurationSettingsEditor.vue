<script setup lang="ts">
import type {
  ComponentSFCInteractionKeyboardCondition,
  ComponentSFCInteractionTrigger,
  EndgeConfiguration,
  EndgeConfigurationContribution,
  EndgeConfigurationPatch,
  EndgeConfigurationSchemaEntry,
  EndgeDiagnosticsConfiguration,
  EndgeDiagnosticsConfigurationPatch,
  EndgeDiagnosticsSnapshotContentConfiguration,
  EndgeJSONValue,
  EndgeTooltipConfiguration,
  EndgeWorkspaceStateDriver,
} from '@endge/core'
import type { Component } from 'vue'
import type { DocumentMetadataSession } from '@/features/endge-ide/services/document-metadata-session'

import {
  applyEndgeConfigurationContribution,
  createDefaultEndgeConfiguration,
  DEFAULT_ENDGE_DIAGNOSTICS_RECORDING_CONTENT,
  DIAGNOSTICS_SHORTCUT_OPERATIONS,
  Endge,
  ENDGE_SFC_RENDER_ADAPTER_PROTOCOL,
  validateConfigurationValue,
} from '@endge/core'
import {
  Braces,
  ChevronRight,
  Clock3,
  FileJson2,
  HeartPulse,
  Languages,
  MessageSquareText,
  Palette,
  PanelsTopLeft,
  Pencil,
  Plus,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-vue-next'
import { computed, provide, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'

import { Configurator } from '@/app/Configurator'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EndgeIDE } from '@/features/endge-ide/EndgeIDE'
import DocumentMetadataEditor from '@/features/endge-ide/ui/components/DocumentMetadataEditor.vue'
import SettingsNavigationPanel from '@/features/endge-ide/ui/components/settings/SettingsNavigationPanel.vue'
import ComponentSFCInteractionBindingEditor from '@/features/endge-ide/ui/section/document/entity/component-sfc/ComponentSFCInteractionBindingEditor.vue'
import {
  useSmartTabSelection,
  useSmartTabSharedViewState,
  useSmartTabViewState,
} from '@/features/endge-ide/ui/smart-tabs'

import ConfigurationCollectionRowActions from './ConfigurationCollectionRowActions.vue'
import ConfigurationOverrideField from './ConfigurationOverrideField.vue'
import ConfigValueEditor from './ConfigValueEditor.vue'
import DiagnosticsConfigurationEditor from './DiagnosticsConfigurationEditor.vue'
import SFCEditingTriggerListEditor from './SFCEditingTriggerListEditor.vue'
import WorkspaceRendererSettings from './WorkspaceRendererSettings.vue'

type ConfigurationModel = EndgeConfiguration | EndgeConfigurationContribution
type CollectionName
  = 'vars' | 'locales' | 'themes' | 'timezones' | 'sfcAdapterIds'
type ScalarName
  = | 'defaultLocale'
    | 'fallbackLocale'
    | 'defaultTheme'
    | 'defaultTimezone'
    | 'defaultAuthProfileIdentity'
    | 'defaultSfcAdapterId'
type SystemConfigurationSection
  = | 'general'
    | 'environment'
    | 'ui'
    | 'editing'
    | 'tooltips'
    | 'auth'
    | 'locales'
    | 'themes'
    | 'timezones'
    | 'diagnostics'
type ConfigurationSection
  = SystemConfigurationSection | `configuration:${string}` | `additional:${string}` | 'metadata'
type ExpandableNavigationGroup = 'editing' | 'tooltips' | 'diagnostics'
type TooltipSection = 'ui' | 'trigger'
type SFCEditingField = 'cancelOn' | 'commitOn'
type DiagnosticsSection
  = | 'collection'
    | 'history'
    | 'outputs'
    | 'routing'
    | 'manual-snapshot'
    | 'hotkey-snapshot'
    | 'automatic-snapshots'
type TooltipField = keyof EndgeTooltipConfiguration
interface ConfigurationValueIssue {
  identity: string
  key: string
  kind: 'stale' | 'invalid'
  message: string
}
interface AdditionalConfigurationSection {
  identity: string
  label: string
  icon: Component
}

const props = withDefaults(defineProps<{
  variant: 'root' | 'contribution'
  modelValue: ConfigurationModel
  upstream?: EndgeConfiguration
  disabled?: boolean
  contributionMode?: 'select' | 'inherit-only' | 'contribution-only'
  documentMetadata?: boolean
  metadataSession?: DocumentMetadataSession | null
  afterGeneralSection?: AdditionalConfigurationSection
}>(), {
  contributionMode: 'select',
  documentMetadata: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: ConfigurationModel]
  'sectionChange': [value: ConfigurationSection]
}>()

const { t } = useI18n()
const stateDrivers = computed(() => [
  { value: 'local', label: t('userSettings.drivers.local') },
  { value: 'indexeddb', label: t('userSettings.drivers.indexeddb') },
  { value: 'backend', label: t('userSettings.drivers.backend') },
  { value: 'disabled', label: t('userSettings.drivers.disabled') },
])
const canOpenUserSettings = computed(() =>
  Configurator.session.state.status === 'authenticated' && Configurator.context.workspaceRole !== null,
)
const contributionOnly = computed(() => props.contributionMode === 'contribution-only')
const localPreviewUpstream = createDefaultEndgeConfiguration()
const contributionUpstream = computed(() => contributionOnly.value ? localPreviewUpstream : props.upstream!)
provide('endge-configuration-contribution-only', contributionOnly)

const EXCLUDED_VALUE_LABEL = 'Исключено из наследования'
const excludedRowDrafts = new WeakMap<object, unknown>()
const afterGeneralSectionId = props.afterGeneralSection
  ? `additional:${props.afterGeneralSection.identity}` as const
  : null
const activeSection = useSmartTabSelection<ConfigurationSection>(
  'configuration.active-section',
  'general',
  [
    'general',
    'environment',
    'ui',
    'editing',
    'tooltips',
    'auth',
    'locales',
    'themes',
    'timezones',
    'diagnostics',
    'metadata',
    ...(afterGeneralSectionId ? [afterGeneralSectionId] : []),
    ...Endge.configurationSchema
      .list()
      .map(item => `configuration:${item.identity}` as const),
  ],
)
watch(activeSection, value => emit('sectionChange', value), { immediate: true })
const navigationWidth = useSmartTabViewState<number>(
  'configuration.navigation-width',
  {
    defaultValue: () => 272,
    validate: value =>
      typeof value === 'number'
      && Number.isFinite(value)
      && value >= 192
      && value <= 420,
  },
)
const editingSection = useSmartTabSelection<SFCEditingField>(
  'configuration.editing-section',
  'cancelOn',
  ['cancelOn', 'commitOn'],
)
const tooltipSection = useSmartTabSelection<TooltipSection>(
  'configuration.tooltips-section',
  'ui',
  ['ui', 'trigger'],
)
const diagnosticsSection = useSmartTabSelection<DiagnosticsSection>(
  'configuration.diagnostics-section',
  'collection',
  [
    'collection',
    'history',
    'outputs',
    'routing',
    'manual-snapshot',
    'hotkey-snapshot',
    'automatic-snapshots',
  ],
)
const expandedNavigationGroups = useSmartTabSharedViewState<Record<ExpandableNavigationGroup, boolean>>(
  'configuration.navigation-expansion',
  {
    defaultValue: () => ({ editing: true, tooltips: true, diagnostics: true }),
    validate: isNavigationExpansionState,
  },
)
const systemSections = [
  {
    id: 'general',
    label: 'Основное',
    icon: Settings2,
  },
  {
    id: 'environment',
    label: 'Среда',
    icon: Braces,
  },
  {
    id: 'ui',
    label: 'UI',
    icon: PanelsTopLeft,
  },
  {
    id: 'editing',
    label: 'Редактирование',
    icon: Pencil,
  },
  {
    id: 'tooltips',
    label: 'Тултипы',
    icon: MessageSquareText,
  },
  {
    id: 'auth',
    label: 'Авторизация',
    icon: ShieldCheck,
  },
  {
    id: 'locales',
    label: 'Локализация',
    icon: Languages,
  },
  {
    id: 'themes',
    label: 'Темы',
    icon: Palette,
  },
  {
    id: 'timezones',
    label: 'Временные зоны',
    icon: Clock3,
  },
  {
    id: 'diagnostics',
    label: 'Диагностика',
    icon: HeartPulse,
  },
] as const
const configurationCategories = computed(() =>
  Endge.configurationSchema
    .list()
    .filter(
      (
        entry,
      ): entry is EndgeConfigurationSchemaEntry & {
        document: NonNullable<EndgeConfigurationSchemaEntry['document']>
      } => entry.document != null,
    ),
)
const afterGeneralSection = computed(() => props.afterGeneralSection && afterGeneralSectionId
  ? {
      id: afterGeneralSectionId,
      label: props.afterGeneralSection.label,
      icon: props.afterGeneralSection.icon,
    }
  : null)
const systemSectionCount = computed(() => systemSections.length + (afterGeneralSection.value ? 1 : 0))
const metadataSession = computed<DocumentMetadataSession | null>(() =>
  props.documentMetadata
    ? props.metadataSession !== undefined
      ? props.metadataSession
      : EndgeIDE.tabs.documentMetadataSession.value
    : null,
)
const sections = computed(() => [
  systemSections[0],
  ...(afterGeneralSection.value ? [afterGeneralSection.value] : []),
  ...systemSections.slice(1),
  ...configurationCategories.value.map(category => ({
    id: `configuration:${category.identity}` as const,
    label: category.displayName,
    icon: SlidersHorizontal,
  })),
  ...(metadataSession.value
    ? [{
        id: 'metadata' as const,
        label: t('documentMetadata.metadata'),
        icon: FileJson2,
      }]
    : []),
])

watchEffect(() => metadataSession.value?.refreshFromDocument())

const contribution = computed(() =>
  props.variant === 'contribution'
    ? (props.modelValue as EndgeConfigurationContribution)
    : null,
)

const isInherit = computed(() => contribution.value?.mode === 'inherit')

const patch = computed(() =>
  isInherit.value
    ? (
        contribution.value as Extract<
          EndgeConfigurationContribution,
          { mode: 'inherit' }
        >
      ).patch
    : null,
)

const editableConfiguration = computed(() =>
  props.variant === 'root'
    ? (props.modelValue as EndgeConfiguration)
    : contribution.value?.mode === 'replace'
      ? contribution.value.value
      : contributionUpstream.value,
)

const defaultRenderers = computed<EndgeConfiguration['defaultRenderers']>({
  get: () => editableConfiguration.value.defaultRenderers,
  set: (value) => {
    if (value) {
      editableConfiguration.value.defaultRenderers = value
    }
    else {
      delete editableConfiguration.value.defaultRenderers
    }
    notifyRootMutation()
  },
})

const defaultTimelinePreset = computed<string | undefined>({
  get: () => editableConfiguration.value.defaultTimelinePreset,
  set: (value) => {
    if (value) {
      editableConfiguration.value.defaultTimelinePreset = value
    }
    else {
      delete editableConfiguration.value.defaultTimelinePreset
    }
  },
})
const timelinePresets = computed<EndgeConfiguration['timelinePresets']>({
  get: () => editableConfiguration.value.timelinePresets,
  set: (value) => {
    if (value?.length) {
      editableConfiguration.value.timelinePresets = value
    }
    else {
      delete editableConfiguration.value.timelinePresets
    }
    notifyRootMutation()
  },
})

const rendererOverrides = computed({
  get: () => patch.value?.defaultRenderers,
  set: (value) => {
    if (patch.value) {
      if (value) {
        patch.value.defaultRenderers = value
      }
      else {
        delete patch.value.defaultRenderers
      }
      notifyRootMutation()
    }
  },
})

const rootAdapterOptions = computed(() => [...new Set([
  scalarValue('defaultSfcAdapterId'),
  ...editableConfiguration.value.sfcAdapterIds,
  ...Endge.uiRegistry.adapters.list()
    .filter(adapter => adapter.protocol === ENDGE_SFC_RENDER_ADAPTER_PROTOCOL && adapter.renderer === 'vue')
    .map(adapter => adapter.id),
].filter(Boolean))])

function setRootAdapter(id: unknown): void {
  if (typeof id !== 'string' || !rootAdapterOptions.value.includes(id) || id === scalarValue('defaultSfcAdapterId')) {
    return
  }
  if (isInherit.value && patch.value) {
    const entries = patch.value.sfcAdapterIds?.entries ?? []
    if (!contributionUpstream.value.sfcAdapterIds.includes(id) || entries.some(item => item.key === id && item.op === 'remove')) {
      patch.value.sfcAdapterIds = {
        entries: [...entries.filter(item => item.key !== id), { key: id, op: 'upsert', value: id }],
      }
    }
  }
  else if (!editableConfiguration.value.sfcAdapterIds.includes(id)) {
    editableConfiguration.value.sfcAdapterIds.push(id)
  }
  setScalar('defaultSfcAdapterId', id)
}

const configurationValueIssues = computed<ConfigurationValueIssue[]>(() => {
  const known = new Map(
    configurationCategories.value.map(category => [
      category.identity,
      new Map(category.document.values.map(field => [field.key, field])),
    ]),
  )
  const authored: Record<string, Record<string, EndgeJSONValue>> = {}
  if (isInherit.value) {
    for (const [identity, fields] of Object.entries(
      patch.value?.values ?? {},
    )) {
      authored[identity] = Object.fromEntries(
        Object.entries(fields)
          .filter(([, operation]) => operation.op === 'set')
          .map(([key, operation]) => [
            key,
            operation.op === 'set' ? operation.value : null,
          ]),
      )
    }
  }
  else {
    Object.assign(authored, editableConfiguration.value.values ?? {})
  }

  const issues: ConfigurationValueIssue[] = []
  for (const [identity, fields] of Object.entries(authored)) {
    for (const [key, value] of Object.entries(fields)) {
      const field = known.get(identity)?.get(key)
      if (!field) {
        issues.push({
          identity,
          key,
          kind: 'stale',
          message:
            'Документ или поле сейчас отсутствует; значение сохранено, но не входит в effective config.',
        })
        continue
      }
      const validation = validateConfigurationValue(
        field.type,
        value,
        Endge.configurationSchema.typeCatalog,
        `${identity}.${key}`,
      )
      if (!validation.ok) {
        issues.push({
          identity,
          key,
          kind: 'invalid',
          message:
            validation.diagnostics[0]?.message
            ?? 'Значение несовместимо с Type.',
        })
      }
    }
  }
  return issues
})

function openConfigurationDocument(identity: string): void {
  if (Endge.domain.getConfiguration(identity)) {
    EndgeIDE.tabs.openDocument(identity, 'configuration')
  }
}
const editingSections = [
  {
    id: 'cancelOn',
    label: 'Отмена',
    kind: 'cancel',
    description:
      'Альтернативные триггеры отмены для SFC editable-узлов без локального cancel-on.',
  },
  {
    id: 'commitOn',
    label: 'Сохранение',
    kind: 'commit',
    description:
      'Альтернативные триггеры сохранения для SFC editable-узлов без локального commit-on.',
  },
] as const
const tooltipSections = [
  { id: 'ui', label: 'Настройки UI' },
  { id: 'trigger', label: 'Триггер' },
] as const
const diagnosticsSections = [
  { id: 'collection', label: 'Сбор' },
  { id: 'history', label: 'История' },
  { id: 'outputs', label: 'Каналы вывода' },
  { id: 'routing', label: 'Маршрутизация' },
  { id: 'manual-snapshot', label: 'Ручной снимок' },
  { id: 'hotkey-snapshot', label: 'Горячие клавиши' },
  { id: 'automatic-snapshots', label: 'Автоматические снимки' },
] as const
const activeEditingSection = computed(
  () =>
    editingSections.find(section => section.id === editingSection.value)
    ?? editingSections[0],
)
const effective = computed(() => {
  if (props.variant === 'root') {
    return props.modelValue as EndgeConfiguration
  }
  return applyEndgeConfigurationContribution(
    contributionUpstream.value,
    props.modelValue as EndgeConfigurationContribution,
  )
})

const timezoneOptions = computed(() =>
  effective.value.timezones.filter(timezone => timezone.identity.trim() !== ''),
)
const selectedDefaultTimezone = computed(() => {
  const identity = scalarValue('defaultTimezone')
  return timezoneOptions.value.some(timezone => timezone.identity === identity) ? identity : ''
})

const stateDriver = computed(() => {
  if (patch.value) {
    const override = patch.value.userStateDriver
    return override?.op === 'set' ? override.value : 'inherit'
  }
  return editableConfiguration.value.userStateDriver ?? 'local'
})

function setStateDriver(value: EndgeWorkspaceStateDriver | 'inherit'): void {
  if (patch.value) {
    if (value === 'inherit') {
      delete patch.value.userStateDriver
    }
    else {
      patch.value.userStateDriver = { op: 'set', value }
    }
  }
  else if (value !== 'inherit') {
    editableConfiguration.value.userStateDriver = value
  }
  notifyRootMutation()
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function setActiveSection(value: unknown): void {
  if (sections.value.some(section => section.id === value)) {
    activeSection.value = value as ConfigurationSection
  }
}

function isNavigationExpansionState(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }
  const candidate = value as Partial<Record<ExpandableNavigationGroup, unknown>>
  return typeof candidate.editing === 'boolean'
    && typeof candidate.tooltips === 'boolean'
    && typeof candidate.diagnostics === 'boolean'
}

function toggleNavigationGroup(group: ExpandableNavigationGroup): void {
  expandedNavigationGroups.value = {
    ...expandedNavigationGroups.value,
    [group]: !expandedNavigationGroups.value[group],
  }
}

function setContributionMode(mode: string): void {
  if (mode === 'replace') {
    const replacement = clone(contributionUpstream.value)
    replacement.values = Endge.configurationSchema.resolveValues({})
    emit('update:modelValue', {
      mode: 'replace',
      value: replacement,
    })
    return
  }
  emit('update:modelValue', { mode: 'inherit', patch: {} })
}

function updateMetadataDraft(value: string): void {
  metadataSession.value?.updateDraft(value)
}

function updateMetadataValidation(error: string | null): void {
  if (metadataSession.value) {
    metadataSession.value.error = error
  }
}

function commitMetadata(): void {
  metadataSession.value?.prepareBeforeSave()
}

function notifyRootMutation(): void {
  emit('update:modelValue', props.modelValue)
}

function hasConfigurationValueOverride(identity: string, key: string): boolean {
  return patch.value?.values?.[identity]?.[key]?.op === 'set'
}

function configurationValue(
  identity: string,
  key: string,
  fallback: EndgeJSONValue,
): EndgeJSONValue {
  if (isInherit.value) {
    const local = patch.value?.values?.[identity]?.[key]
    return local?.op === 'set'
      ? local.value
      : (effective.value.values?.[identity]?.[key] ?? fallback)
  }
  return editableConfiguration.value.values?.[identity]?.[key] ?? fallback
}

function setConfigurationValue(
  identity: string,
  key: string,
  value: EndgeJSONValue,
): void {
  if (isInherit.value) {
    const target = patch.value as EndgeConfigurationPatch
    target.values ??= {}
    target.values[identity] ??= {}
    target.values[identity][key] = { op: 'set', value: clone(value) }
  }
  else {
    editableConfiguration.value.values ??= {}
    editableConfiguration.value.values[identity] ??= {}
    editableConfiguration.value.values[identity][key] = clone(value)
  }
  notifyRootMutation()
}

function enableConfigurationValueOverride(
  identity: string,
  key: string,
  fallback: EndgeJSONValue,
): void {
  const inherited = contributionUpstream.value.values?.[identity]?.[key] ?? fallback
  setConfigurationValue(identity, key, inherited)
}

function resetConfigurationValueOverride(identity: string, key: string): void {
  const values = patch.value?.values
  if (!values?.[identity]) {
    return
  }
  delete values[identity][key]
  if (!Object.keys(values[identity]).length) {
    delete values[identity]
  }
  if (!Object.keys(values).length) {
    delete patch.value!.values
  }
  notifyRootMutation()
}

function hasScalarOverride(name: ScalarName): boolean {
  return patch.value?.[name]?.op === 'set'
}

function scalarValue(name: ScalarName): string {
  if (isInherit.value) {
    const override = patch.value?.[name]
    return override?.op === 'set' ? String(override.value ?? '') : ''
  }
  return String(editableConfiguration.value[name] ?? '')
}

function setScalar(name: ScalarName, value: string): void {
  if (isInherit.value) {
    (patch.value as Record<string, unknown>)[name] = { op: 'set', value }
  }
  else {
    (editableConfiguration.value as unknown as Record<string, unknown>)[name]
      = name === 'defaultAuthProfileIdentity' && !value ? null : value
  }
  notifyRootMutation()
}

function enableScalar(name: ScalarName): void {
  setScalar(name, String(contributionUpstream.value[name] ?? ''))
}

function resetScalar(name: ScalarName): void {
  if (patch.value) {
    delete (patch.value as Record<string, unknown>)[name]
  }
  notifyRootMutation()
}

function hasSFCEditingOverride(name: SFCEditingField): boolean {
  return patch.value?.sfcEditing?.[name]?.op === 'set'
}

function sfcEditingTriggers(
  name: SFCEditingField,
): ComponentSFCInteractionTrigger[] {
  if (isInherit.value) {
    const override = patch.value?.sfcEditing?.[name]
    return override?.op === 'set'
      ? override.value
      : effective.value.sfcEditing[name]
  }
  return editableConfiguration.value.sfcEditing[name]
}

function enableSFCEditingOverride(name: SFCEditingField): void {
  const target = patch.value as EndgeConfigurationPatch
  target.sfcEditing ??= {}
  target.sfcEditing[name] = {
    op: 'set',
    value: clone(contributionUpstream.value.sfcEditing[name]),
  }
  notifyRootMutation()
}

function resetSFCEditingOverride(name: SFCEditingField): void {
  if (!patch.value?.sfcEditing) {
    return
  }
  delete patch.value.sfcEditing[name]
  if (!Object.keys(patch.value.sfcEditing).length) {
    delete patch.value.sfcEditing
  }
  notifyRootMutation()
}

function setSFCEditingTriggers(
  name: SFCEditingField,
  value: ComponentSFCInteractionTrigger[],
): void {
  if (isInherit.value) {
    if (!hasSFCEditingOverride(name)) {
      return
    }
    patch.value!.sfcEditing![name] = { op: 'set', value: clone(value) }
  }
  else {
    editableConfiguration.value.sfcEditing[name] = clone(value)
  }
  notifyRootMutation()
}

function setEditingSection(value: unknown): void {
  if (value === 'cancelOn' || value === 'commitOn') {
    activeSection.value = 'editing'
    editingSection.value = value
  }
}

function hasTooltipOverride(name: TooltipField): boolean {
  return patch.value?.tooltips?.[name]?.op === 'set'
}

function tooltipValue(
  name: TooltipField,
): EndgeTooltipConfiguration[TooltipField] {
  if (isInherit.value) {
    const override = patch.value?.tooltips?.[name]
    return override?.op === 'set'
      ? override.value
      : effective.value.tooltips[name]
  }
  return editableConfiguration.value.tooltips[name]
}

function setTooltipSection(value: unknown): void {
  if (value === 'ui' || value === 'trigger') {
    activeSection.value = 'tooltips'
    tooltipSection.value = value
  }
}

function setDiagnosticsSection(value: unknown): void {
  if (diagnosticsSections.some(section => section.id === value)) {
    activeSection.value = 'diagnostics'
    diagnosticsSection.value = value as DiagnosticsSection
  }
}

function enableTooltipOverride(name: TooltipField): void {
  const target = patch.value as EndgeConfigurationPatch
  target.tooltips ??= {};
  (target.tooltips as any)[name] = {
    op: 'set',
    value:
      name === 'keyboard'
        ? clone(contributionUpstream.value.tooltips.keyboard ?? {})
        : clone(contributionUpstream.value.tooltips[name]),
  }
  notifyRootMutation()
}

function resetTooltipOverride(name: TooltipField): void {
  if (!patch.value?.tooltips) {
    return
  }
  delete patch.value.tooltips[name]
  if (!Object.keys(patch.value.tooltips).length) {
    delete patch.value.tooltips
  }
  notifyRootMutation()
}

function setTooltipValue(name: TooltipField, value: string | number): void {
  const normalized
    = name === 'openDelay' || name === 'closeDelay'
      ? Math.max(0, Math.min(60_000, Number(value) || 0))
      : value
  if (isInherit.value) {
    if (!hasTooltipOverride(name)) {
      return
    }
    (patch.value!.tooltips as any)[name] = { op: 'set', value: normalized }
  }
  else {
    (editableConfiguration.value.tooltips as any)[name] = normalized
  }
  notifyRootMutation()
}

function tooltipKeyboard(): ComponentSFCInteractionKeyboardCondition | null {
  return (
    (tooltipValue('keyboard') as
      ComponentSFCInteractionKeyboardCondition | undefined) ?? null
  )
}

function setTooltipKeyboard(
  value: ComponentSFCInteractionKeyboardCondition | null,
): void {
  if (isInherit.value) {
    if (!hasTooltipOverride('keyboard')) {
      return
    }
    patch.value!.tooltips!.keyboard = { op: 'set', value: clone(value ?? {}) }
  }
  else {
    if (value) {
      editableConfiguration.value.tooltips.keyboard = clone(value)
    }
    else {
      delete editableConfiguration.value.tooltips.keyboard
    }
  }
  notifyRootMutation()
}

function collectionRows(name: CollectionName): any[] {
  if (!isInherit.value) {
    return editableConfiguration.value[name] as any[]
  }
  return (patch.value?.[name]?.entries ?? []) as any[]
}

function createCollectionValue(name: CollectionName, index: number): unknown {
  if (name === 'vars') {
    return { name: `ENV_VAR_${index + 1}`, defaultValue: '' }
  }
  if (name === 'locales') {
    return {
      code: `locale-${index + 1}`,
      displayName: '',
      shortLabel: '',
      direction: 'ltr',
    }
  }
  if (name === 'themes') {
    return { identity: `theme-${index + 1}`, displayName: '' }
  }
  if (name === 'timezones') {
    return {
      identity: index === 0 ? 'UTC' : `Etc/GMT${index}`,
      displayName: '',
    }
  }
  return `adapter-${index + 1}`
}

function collectionKey(name: CollectionName, value: any): string {
  if (name === 'vars') {
    return String(value?.name ?? '')
  }
  if (name === 'locales') {
    return String(value?.code ?? '')
  }
  if (name === 'themes' || name === 'timezones') {
    return String(value?.identity ?? '')
  }
  return String(value ?? '')
}

function ensureCollectionPatch(name: CollectionName): { entries: any[] } {
  const target = patch.value as EndgeConfigurationPatch
  if (!target[name]) {
    (target as any)[name] = { entries: [] }
  }
  return target[name] as { entries: any[] }
}

function rowValue(row: any, field: string): string {
  const target = isInherit.value ? row.value : row
  return String(target?.[field] ?? '')
}

function setRowValue(row: any, field: string, value: string): void {
  const target = isInherit.value ? row.value : row
  target[field] = value
  notifyRootMutation()
}

function addCollectionValue(name: CollectionName): void {
  const rows = collectionRows(name)
  const value = createCollectionValue(name, rows.length)
  if (isInherit.value) {
    ensureCollectionPatch(name).entries.push({
      key: collectionKey(name, value),
      op: 'upsert',
      value,
    })
  }
  else {
    (editableConfiguration.value[name] as any[]).push(value)
  }
  notifyRootMutation()
}

function removeCollectionRow(name: CollectionName, index: number): void {
  if (isInherit.value) {
    ensureCollectionPatch(name).entries.splice(index, 1)
  }
  (editableConfiguration.value[name] as any[]).splice(index, 1)
  notifyRootMutation()
}

function isCollectionRowExcluded(row: any): boolean {
  return isInherit.value && row?.op === 'remove'
}

function toggleCollectionRowExclusion(name: CollectionName, row: any): void {
  if (!isInherit.value) {
    return
  }

  if (row.op === 'remove') {
    row.op = 'upsert'
    row.value
      = excludedRowDrafts.get(row)
        ?? createCollectionValue(name, collectionRows(name).indexOf(row))
    updateEntryKey(name, row, row.key)
  }
  else {
    excludedRowDrafts.set(row, clone(row.value))
    row.op = 'remove'
    delete row.value
    notifyRootMutation()
  }
}

function updateEntryKey(name: CollectionName, entry: any, value: string): void {
  entry.key = value
  if (entry.op !== 'upsert') {
    return
  }
  if (name === 'vars') {
    entry.value.name = value
  }
  else if (name === 'locales') {
    entry.value.code = value
  }
  else if (name === 'themes' || name === 'timezones') {
    entry.value.identity = value
  }
  else {
    entry.value = value
  }
  notifyRootMutation()
}

// Применяет полную diagnostics model к root/replace или переводит её в минимальный inherit patch.
function setDiagnosticsConfiguration(
  value: EndgeDiagnosticsConfiguration,
): void {
  if (isInherit.value) {
    const diagnosticsPatch = createDiagnosticsPatch(
      contributionUpstream.value.diagnostics,
      value,
    )
    if (diagnosticsPatch) {
      patch.value!.diagnostics = diagnosticsPatch
    }
    else {
      delete patch.value!.diagnostics
    }
  }
  else {
    editableConfiguration.value.diagnostics = clone(value)
  }
  notifyRootMutation()
}

// Строит diagnostics contribution относительно upstream configuration.
function createDiagnosticsPatch(
  upstream: EndgeDiagnosticsConfiguration,
  value: EndgeDiagnosticsConfiguration,
): EndgeDiagnosticsConfigurationPatch | undefined {
  const collection = compactObject({
    enabled: scalarPatch(
      upstream.telemetry.collection.enabled,
      value.telemetry.collection.enabled,
    ),
    signals: collectionPatch(
      upstream.telemetry.collection.signals,
      value.telemetry.collection.signals,
      item => item,
    ),
    minSeverity: scalarPatch(
      upstream.telemetry.collection.minSeverity,
      value.telemetry.collection.minSeverity,
    ),
    maxRecords: scalarPatch(
      upstream.telemetry.collection.maxRecords,
      value.telemetry.collection.maxRecords,
    ),
  })
  const telemetry = compactObject({
    collection: hasKeys(collection) ? collection : undefined,
    outputs: collectionPatch(
      upstream.telemetry.outputs,
      value.telemetry.outputs,
      item => item.id,
    ),
    routes: collectionPatch(
      upstream.telemetry.routes,
      value.telemetry.routes,
      item => item.id,
    ),
  })
  const content = createDiagnosticsContentPatch(upstream.snapshots.content, value.snapshots.content)
  const automatic = compactObject({
    enabled: scalarPatch(
      upstream.snapshots.automatic.enabled,
      value.snapshots.automatic.enabled,
    ),
    errorCount: scalarPatch(
      upstream.snapshots.automatic.errorCount,
      value.snapshots.automatic.errorCount,
    ),
    windowSeconds: scalarPatch(
      upstream.snapshots.automatic.windowSeconds,
      value.snapshots.automatic.windowSeconds,
    ),
    cooldownSeconds: scalarPatch(
      upstream.snapshots.automatic.cooldownSeconds,
      value.snapshots.automatic.cooldownSeconds,
    ),
    outputIds: collectionPatch(
      upstream.snapshots.automatic.outputIds,
      value.snapshots.automatic.outputIds,
      item => item,
    ),
  })
  const shortcutContent = createDiagnosticsContentPatch(
    upstream.snapshots.shortcut.content,
    value.snapshots.shortcut.content,
  )
  const upstreamAction = upstream.snapshots.shortcut.action
  const currentAction = value.snapshots.shortcut.action
  const bindings = compactObject(Object.fromEntries(DIAGNOSTICS_SHORTCUT_OPERATIONS.map((operation) => {
    const previous = upstream.snapshots.shortcut.bindings?.[operation]
    const current = value.snapshots.shortcut.bindings?.[operation]
    return [operation, current !== undefined ? scalarPatch(previous, current) : previous && { op: 'remove' as const }]
  })))
  const shortcut = compactObject({
    triggerSet: scalarPatch(
      upstream.snapshots.shortcut.triggerSet,
      value.snapshots.shortcut.triggerSet,
    ),
    content: shortcutContent,
    action: currentAction
      ? scalarPatch(upstreamAction, currentAction)
      : upstreamAction && { op: 'remove' as const },
    bindings: hasKeys(bindings) ? bindings : undefined,
  })
  const snapshots = compactObject({
    content,
    shortcut: hasKeys(shortcut) ? shortcut : undefined,
    automatic: hasKeys(automatic) ? automatic : undefined,
  })
  const recording = compactObject({
    enabled: scalarPatch(upstream.recording?.enabled ?? false, value.recording?.enabled ?? false),
    content: createDiagnosticsContentPatch(
      upstream.recording?.content ?? DEFAULT_ENDGE_DIAGNOSTICS_RECORDING_CONTENT,
      value.recording?.content ?? DEFAULT_ENDGE_DIAGNOSTICS_RECORDING_CONTENT,
    ),
  })
  const result = compactObject({
    recording: hasKeys(recording) ? recording : undefined,
    telemetry: hasKeys(telemetry) ? telemetry : undefined,
    snapshots: hasKeys(snapshots) ? snapshots : undefined,
  }) as EndgeDiagnosticsConfigurationPatch
  return hasKeys(result) ? result : undefined
}

// Сравнивает состав снимка по полям, сохраняя наследование остальных флагов.
function createDiagnosticsContentPatch(
  upstream: EndgeDiagnosticsSnapshotContentConfiguration,
  value: EndgeDiagnosticsSnapshotContentConfiguration,
) {
  const keys = Object.keys(DEFAULT_ENDGE_DIAGNOSTICS_RECORDING_CONTENT) as (keyof EndgeDiagnosticsSnapshotContentConfiguration)[]
  const patch = compactObject(Object.fromEntries(keys.map(key => [key, scalarPatch(upstream[key], value[key])])))
  return hasKeys(patch) ? patch : undefined
}

// Создаёт required scalar override только при фактическом отличии.
function scalarPatch<T>(
  upstream: T,
  value: T,
): { op: 'set', value: T } | undefined {
  return isEqual(upstream, value)
    ? undefined
    : { op: 'set', value: clone(value) }
}

// Строит keyed upsert/remove operations относительно upstream collection.
function collectionPatch<T>(
  upstream: T[],
  value: T[],
  getKey: (item: T) => string,
): { entries: any[] } | undefined {
  const upstreamByKey = new Map(upstream.map(item => [getKey(item), item]))
  const valueByKey = new Map(value.map(item => [getKey(item), item]))
  const entries: any[] = []
  for (const [key] of upstreamByKey) {
    if (!valueByKey.has(key)) {
      entries.push({ key, op: 'remove' })
    }
  }
  for (const [key, item] of valueByKey) {
    if (!isEqual(upstreamByKey.get(key), item)) {
      entries.push({ key, op: 'upsert', value: clone(item) })
    }
  }
  return entries.length ? { entries } : undefined
}

// Удаляет отсутствующие поля из вложенного diagnostics patch.
function compactObject<T extends Record<string, unknown>>(
  value: T,
): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, item]) => item !== undefined),
  ) as Partial<T>
}

// Проверяет, содержит ли patch хотя бы одну операцию.
function hasKeys(value: object): boolean {
  return Object.keys(value).length > 0
}

// Сравнивает JSON-safe configuration values.
function isEqual(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col gap-4 overflow-hidden">
    <section
      v-if="variant === 'contribution' && (contributionMode === 'select' || !isInherit)"
      class="grid shrink-0 gap-3 rounded-lg border border-border/80 bg-card/80 px-4 py-3 shadow-xs md:grid-cols-[minmax(0,1fr)_18rem] md:items-center"
    >
      <div class="min-w-0">
        <p class="text-sm font-semibold text-foreground">
          {{ $t('uiText.configurationMode7281a3fc') }}
        </p>
        <p class="mt-0.5 text-xs leading-5 text-muted-foreground">
          {{
            isInherit
              ? $t('uiText.weInheritTheParentConfigurationAndSa73e4f196')
              : $t('uiText.fullyReplaceTheParentConfigurationWit21936c21')
          }}
        </p>
      </div>
      <Select
        :model-value="contribution?.mode"
        :disabled="disabled"
        @update:model-value="setContributionMode(String($event))"
      >
        <SelectTrigger class="w-full bg-background">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="inherit">
            {{ $t('uiText.inheritAndRefineD6217727') }}
          </SelectItem>
          <SelectItem value="replace">
            {{ $t('uiText.fullyReplace5aff8faf') }}
          </SelectItem>
        </SelectContent>
      </Select>
    </section>

    <section
      v-if="contributionOnly"
      class="shrink-0 rounded-lg border border-sky-500/30 bg-sky-500/5 px-4 py-3 text-xs leading-5 text-muted-foreground"
    >
      {{ $t('facets.contributionOnlyHint') }}
    </section>

    <section
      v-if="configurationValueIssues.length"
      class="shrink-0 rounded-lg border border-amber-500/40 bg-amber-500/5 px-4 py-3"
    >
      <p class="text-sm font-semibold">
        {{ $t('uiText.userConfigurationIssuesB5566f9a') }}
      </p>
      <div
        v-for="issue in configurationValueIssues"
        :key="`${issue.identity}.${issue.key}`"
        class="mt-2 flex items-start justify-between gap-3 text-xs"
      >
        <div data-copyable>
          <code>{{ issue.identity }}{{ $t('uiText.symbol3a52ce78') }}{{ issue.key }}</code><span
            class="ml-2"
            :class="
              issue.kind === 'invalid'
                ? 'text-destructive'
                : 'text-muted-foreground'
            "
          >{{ issue.message }}</span>
        </div>
        <Button
          v-if="Endge.domain.getConfiguration(issue.identity)"
          type="button"
          size="sm"
          variant="ghost"
          class="h-6 px-2"
          @click="openConfigurationDocument(issue.identity)"
        >
          {{ $t('uiText.open1259571a') }}
        </Button>
      </div>
    </section>

    <SettingsNavigationPanel
      v-model="activeSection"
      v-model:sidebar-width="navigationWidth"
      :default-sidebar-width="272"
      separator-label="Изменить ширину меню конфигурации"
      content-class="bg-background/60"
    >
      <template #navigation>
        <TabsList
          class="flex h-auto w-full shrink-0 flex-col items-stretch justify-start gap-1 overflow-hidden rounded-none bg-transparent p-2"
        >
          <template v-for="(section, index) in sections" :key="section.id">
            <div
              v-if="index === systemSectionCount || section.id === 'metadata'"
              class="my-1 border-t border-border/70"
              aria-hidden="true"
            />
            <div class="relative">
              <TabsTrigger
                :value="section.id"
                class="group h-9 w-full flex-none justify-start gap-2 rounded-md border-0 border-l-2 border-l-transparent px-2.5 text-left text-sm font-medium shadow-none data-[state=active]:border-l-primary data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-xs"
                :class="section.id === 'editing' || section.id === 'tooltips' || section.id === 'diagnostics' ? 'pr-9' : ''"
              >
                <component
                  :is="section.icon"
                  class="size-3.5 shrink-0 text-muted-foreground transition-colors group-data-[state=active]:text-primary"
                />
                <span>{{ section.label }}</span>
              </TabsTrigger>
              <button
                v-if="section.id === 'editing' || section.id === 'tooltips' || section.id === 'diagnostics'"
                type="button"
                class="absolute right-1 top-1 flex size-7 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-background/80 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                :aria-label="expandedNavigationGroups[section.id] ? `Свернуть ${section.label}` : `Развернуть ${section.label}`"
                :aria-expanded="expandedNavigationGroups[section.id]"
                @click="toggleNavigationGroup(section.id)"
              >
                <ChevronRight
                  class="size-3.5 transition-transform"
                  :class="expandedNavigationGroups[section.id] ? 'rotate-90' : ''"
                />
              </button>
            </div>

            <div
              v-if="section.id === 'editing' && expandedNavigationGroups.editing"
              class="ml-4 flex flex-col gap-0.5 border-l border-border/70 pl-2"
            >
              <button
                v-for="editingItem in editingSections"
                :key="editingItem.id"
                type="button"
                class="h-7 rounded px-2 text-left text-xs transition-colors hover:bg-background/70 hover:text-foreground"
                :class="
                  editingSection === editingItem.id
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground'
                "
                @click="setEditingSection(editingItem.id)"
              >
                {{ editingItem.label }}
              </button>
            </div>

            <div
              v-if="section.id === 'tooltips' && expandedNavigationGroups.tooltips"
              class="ml-4 flex flex-col gap-0.5 border-l border-border/70 pl-2"
            >
              <button
                v-for="tooltipItem in tooltipSections"
                :key="tooltipItem.id"
                type="button"
                class="h-7 rounded px-2 text-left text-xs transition-colors hover:bg-background/70 hover:text-foreground"
                :class="
                  tooltipSection === tooltipItem.id
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground'
                "
                @click="setTooltipSection(tooltipItem.id)"
              >
                {{ tooltipItem.label }}
              </button>
            </div>

            <div
              v-if="section.id === 'diagnostics' && expandedNavigationGroups.diagnostics"
              class="ml-4 flex flex-col gap-0.5 border-l border-border/70 pl-2"
            >
              <button
                v-for="diagnosticsItem in diagnosticsSections"
                :key="diagnosticsItem.id"
                type="button"
                class="h-7 rounded px-2 text-left text-xs transition-colors hover:bg-background/70 hover:text-foreground"
                :class="
                  diagnosticsSection === diagnosticsItem.id
                    ? 'bg-background text-foreground shadow-xs'
                    : 'text-muted-foreground'
                "
                @click="setDiagnosticsSection(diagnosticsItem.id)"
              >
                {{ diagnosticsItem.label }}
              </button>
            </div>
          </template>
        </TabsList>
      </template>

      <div class="contents">
        <div class="border-b border-border/70 px-4 py-3 lg:hidden">
          <Select
            :model-value="activeSection"
            @update:model-value="setActiveSection"
          >
            <SelectTrigger class="w-full bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <template v-for="(section, index) in sections" :key="section.id">
                <SelectSeparator v-if="index === systemSectionCount || section.id === 'metadata'" />
                <SelectItem :value="section.id">
                  {{ section.label }}
                </SelectItem>
              </template>
            </SelectContent>
          </Select>
          <Select
            v-if="activeSection === 'editing'"
            :model-value="editingSection"
            @update:model-value="setEditingSection"
          >
            <SelectTrigger class="mt-2 w-full bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                v-for="editingItem in editingSections"
                :key="editingItem.id"
                :value="editingItem.id"
              >
                {{ editingItem.label }}
              </SelectItem>
            </SelectContent>
          </Select>
          <Select
            v-if="activeSection === 'tooltips'"
            :model-value="tooltipSection"
            @update:model-value="setTooltipSection"
          >
            <SelectTrigger class="mt-2 w-full bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                v-for="tooltipItem in tooltipSections"
                :key="tooltipItem.id"
                :value="tooltipItem.id"
              >
                {{ tooltipItem.label }}
              </SelectItem>
            </SelectContent>
          </Select>
          <Select
            v-if="activeSection === 'diagnostics'"
            :model-value="diagnosticsSection"
            @update:model-value="setDiagnosticsSection"
          >
            <SelectTrigger class="mt-2 w-full bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem
                v-for="diagnosticsItem in diagnosticsSections"
                :key="diagnosticsItem.id"
                :value="diagnosticsItem.id"
              >
                {{ diagnosticsItem.label }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div v-show="activeSection !== 'metadata'" class="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <TabsContent value="general" class="m-0 space-y-6 p-5 outline-none">
            <slot name="general" />
            <section class="max-w-2xl space-y-3 rounded-md border p-4">
              <Label>{{ t('userSettings.storage') }}</Label>
              <div class="flex flex-wrap items-center gap-2">
                <Select :model-value="stateDriver" :disabled="disabled" @update:model-value="setStateDriver($event as EndgeWorkspaceStateDriver | 'inherit')">
                  <SelectTrigger class="w-52" :aria-label="t('userSettings.storage')">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem v-if="isInherit" value="inherit">
                      {{ t('userSettings.inherit') }}
                    </SelectItem>
                    <SelectItem v-for="driver in stateDrivers" :key="driver.value" :value="driver.value">
                      {{ driver.label }}
                    </SelectItem>
                  </SelectContent>
                </Select>
                <Button
                  v-if="canOpenUserSettings"
                  size="sm"
                  variant="outline"
                  @click="EndgeIDE.tabs.openUserSettings(t('userSettings.title'))"
                >
                  {{ t('userSettings.openStored') }}
                </Button>
              </div>
              <p class="text-xs text-muted-foreground">
                {{ t('userSettings.storageHelp', { driver: stateDrivers.find(driver => driver.value === (effective.userStateDriver ?? 'local'))?.label }) }}
              </p>
            </section>
          </TabsContent>

          <TabsContent
            v-if="afterGeneralSection"
            :value="afterGeneralSection.id"
            class="m-0 h-full min-h-0 outline-none"
          >
            <slot name="after-general" />
          </TabsContent>

          <TabsContent
            v-for="category in configurationCategories"
            :key="category.identity"
            :value="`configuration:${category.identity}`"
            class="m-0 space-y-5 p-5 outline-none"
          >
            <div>
              <h3
                class="text-base font-semibold tracking-tight text-foreground"
              >
                {{ category.displayName }}
              </h3>
              <p
                v-if="category.description"
                class="mt-1 text-xs leading-5 text-muted-foreground"
              >
                {{ category.description }}
              </p>
              <code
                data-copyable
                class="mt-1 block text-[10px] text-muted-foreground"
              >{{ $t('uiText.contextConfig3c20919b') }}{{ category.identity }}</code>
            </div>
            <div class="divide-y divide-border/60 border-t border-border/60">
              <div
                v-for="field in category.document.values"
                :key="field.key"
                class="py-5 last:pb-0"
              >
                <ConfigurationOverrideField
                  :label="field.label"
                  :uses-parent-value="isInherit"
                  :overridden="
                    hasConfigurationValueOverride(category.identity, field.key)
                  "
                  @enable="
                    enableConfigurationValueOverride(
                      category.identity,
                      field.key,
                      field.defaultValue,
                    )
                  "
                  @reset="
                    resetConfigurationValueOverride(
                      category.identity,
                      field.key,
                    )
                  "
                >
                  <template #default="{ disabled: fieldDisabled }">
                    <p
                      v-if="field.description"
                      class="mb-2 text-xs text-muted-foreground"
                    >
                      {{ field.description }}
                    </p>
                    <ConfigValueEditor
                      :model-value="
                        configurationValue(
                          category.identity,
                          field.key,
                          field.defaultValue,
                        )
                      "
                      :type="field.type"
                      :min="field.min"
                      :max="field.max"
                      :step="field.step"
                      :disabled="disabled || fieldDisabled"
                      @update:model-value="
                        setConfigurationValue(
                          category.identity,
                          field.key,
                          $event,
                        )
                      "
                    />
                    <code
                      data-copyable
                      class="mt-1.5 block text-[10px] text-muted-foreground"
                    >{{ category.identity }}{{ $t('uiText.symbol3a52ce78') }}{{ field.key }}</code>
                  </template>
                </ConfigurationOverrideField>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="environment" class="m-0 p-5 outline-none">
            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <Label>{{ $t('uiText.environmentVariables1173b2e1') }}</Label>
                <Button
                  size="sm"
                  variant="outline"
                  :disabled="disabled"
                  @click="addCollectionValue('vars')"
                >
                  <Plus class="mr-2 size-4" />{{ $t('uiText.add559a87f7') }}
                </Button>
              </div>
              <div class="rounded-md border">
                <div
                  v-for="(row, index) in collectionRows('vars')"
                  :key="index"
                  class="grid grid-cols-[1fr_1fr_auto] gap-2 border-b p-2 last:border-0"
                >
                  <Input
                    v-if="isInherit"
                    :model-value="row.key"
                    :disabled="disabled"
                    placeholder="Имя переменной"
                    @update:model-value="
                      updateEntryKey('vars', row, String($event ?? ''))
                    "
                  />
                  <Input
                    v-else
                    v-model="row.name"
                    :disabled="disabled"
                    placeholder="Имя переменной"
                  />
                  <Input
                    v-if="!isCollectionRowExcluded(row)"
                    :model-value="rowValue(row, 'defaultValue')"
                    :disabled="disabled"
                    placeholder="Default value"
                    @update:model-value="
                      setRowValue(row, 'defaultValue', String($event ?? ''))
                    "
                  />
                  <Input
                    v-else
                    :model-value="EXCLUDED_VALUE_LABEL"
                    disabled
                    class="text-destructive"
                  />
                  <ConfigurationCollectionRowActions
                    :excluded="isCollectionRowExcluded(row)"
                    :excludable="isInherit"
                    :disabled="disabled"
                    @toggle-excluded="toggleCollectionRowExclusion('vars', row)"
                    @remove="removeCollectionRow('vars', index)"
                  />
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="ui" class="m-0 space-y-6 p-5 outline-none">
            <ConfigurationOverrideField
              :label="$t('moduleCatalog.rootSfcAdapter')"
              :uses-parent-value="isInherit"
              :overridden="hasScalarOverride('defaultSfcAdapterId')"
              @enable="enableScalar('defaultSfcAdapterId')"
              @reset="resetScalar('defaultSfcAdapterId')"
            >
              <template
                #default="{ disabled: fieldDisabled, parentValuePlaceholder }"
              >
                <Select
                  :model-value="scalarValue('defaultSfcAdapterId') || undefined"
                  :disabled="disabled || fieldDisabled"
                  @update:model-value="setRootAdapter"
                >
                  <SelectTrigger :aria-label="$t('moduleCatalog.rootSfcAdapter')" class="w-full bg-background">
                    <SelectValue :placeholder="fieldDisabled ? parentValuePlaceholder : undefined" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem v-for="adapter in rootAdapterOptions" :key="adapter" :value="adapter">
                      {{ adapter }}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </template>
            </ConfigurationOverrideField>
            <WorkspaceRendererSettings
              v-if="variant === 'root' && activeSection === 'ui'"
              v-model="defaultRenderers"
              v-model:timeline-presets="timelinePresets"
              v-model:default-timeline-preset="defaultTimelinePreset"
              :disabled="disabled"
            />
            <WorkspaceRendererSettings
              v-else-if="isInherit && activeSection === 'ui'"
              v-model:overrides="rendererOverrides"
              facet
              :disabled="disabled"
            />
          </TabsContent>

          <TabsContent value="editing" class="m-0 space-y-5 p-5 outline-none">
            <div>
              <h3 class="text-sm font-semibold text-foreground">
                {{ activeEditingSection.label }}
              </h3>
              <p class="mt-1 text-xs leading-5 text-muted-foreground">
                {{ activeEditingSection.description }}
              </p>
            </div>

            <ConfigurationOverrideField
              :label="activeEditingSection.label"
              label-class="font-semibold"
              :uses-parent-value="isInherit"
              :overridden="hasSFCEditingOverride(activeEditingSection.id)"
              @enable="enableSFCEditingOverride(activeEditingSection.id)"
              @reset="resetSFCEditingOverride(activeEditingSection.id)"
            >
              <template #default="{ disabled: fieldDisabled }">
                <SFCEditingTriggerListEditor
                  :model-value="sfcEditingTriggers(activeEditingSection.id)"
                  :kind="activeEditingSection.kind"
                  :disabled="disabled || fieldDisabled"
                  @update:model-value="
                    setSFCEditingTriggers(activeEditingSection.id, $event)
                  "
                />
              </template>
            </ConfigurationOverrideField>
          </TabsContent>

          <TabsContent value="tooltips" class="m-0 p-5 outline-none">
            <div v-if="tooltipSection === 'ui'" class="space-y-5">
              <div>
                <h3 class="text-sm font-semibold text-foreground">
                  {{ $t('uiText.uiSettingsAb73ee20') }}
                </h3>
                <p class="mt-1 text-xs leading-5 text-muted-foreground">
                  {{ $t('uiText.positionAndDelaysOfASingleTooltipOvF8e242aa') }}
                </p>
              </div>

              <div class="grid gap-4 md:grid-cols-2">
                <ConfigurationOverrideField
                  label="Предпочтительная сторона"
                  :uses-parent-value="isInherit"
                  :overridden="hasTooltipOverride('side')"
                  @enable="enableTooltipOverride('side')"
                  @reset="resetTooltipOverride('side')"
                >
                  <template #default="{ disabled: fieldDisabled }">
                    <Select
                      :model-value="String(tooltipValue('side'))"
                      :disabled="disabled || fieldDisabled"
                      @update:model-value="
                        setTooltipValue('side', String($event))
                      "
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="top">
                          {{ $t('uiText.topAa6b22c2') }}
                        </SelectItem>
                        <SelectItem value="right">
                          {{ $t('uiText.right600c48eb') }}
                        </SelectItem>
                        <SelectItem value="bottom">
                          {{ $t('uiText.bottomFa188130') }}
                        </SelectItem>
                        <SelectItem value="left">
                          {{ $t('uiText.left4af2530f') }}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </template>
                </ConfigurationOverrideField>

                <ConfigurationOverrideField
                  label="Выравнивание"
                  :uses-parent-value="isInherit"
                  :overridden="hasTooltipOverride('align')"
                  @enable="enableTooltipOverride('align')"
                  @reset="resetTooltipOverride('align')"
                >
                  <template #default="{ disabled: fieldDisabled }">
                    <Select
                      :model-value="String(tooltipValue('align'))"
                      :disabled="disabled || fieldDisabled"
                      @update:model-value="
                        setTooltipValue('align', String($event))
                      "
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="start">
                          {{ $t('uiText.byStartE6b5ff44') }}
                        </SelectItem>
                        <SelectItem value="center">
                          {{ $t('uiText.byCenterFd17e2f9') }}
                        </SelectItem>
                        <SelectItem value="end">
                          {{ $t('uiText.byEnd2f852391') }}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </template>
                </ConfigurationOverrideField>

                <ConfigurationOverrideField
                  label="Задержка появления, мс"
                  :uses-parent-value="isInherit"
                  :overridden="hasTooltipOverride('openDelay')"
                  @enable="enableTooltipOverride('openDelay')"
                  @reset="resetTooltipOverride('openDelay')"
                >
                  <template #default="{ disabled: fieldDisabled }">
                    <Input
                      type="number"
                      min="0"
                      max="60000"
                      :model-value="String(tooltipValue('openDelay'))"
                      :disabled="disabled || fieldDisabled"
                      @update:model-value="
                        setTooltipValue('openDelay', String($event ?? '0'))
                      "
                    />
                  </template>
                </ConfigurationOverrideField>

                <ConfigurationOverrideField
                  label="Задержка исчезновения, мс"
                  :uses-parent-value="isInherit"
                  :overridden="hasTooltipOverride('closeDelay')"
                  @enable="enableTooltipOverride('closeDelay')"
                  @reset="resetTooltipOverride('closeDelay')"
                >
                  <template #default="{ disabled: fieldDisabled }">
                    <Input
                      type="number"
                      min="0"
                      max="60000"
                      :model-value="String(tooltipValue('closeDelay'))"
                      :disabled="disabled || fieldDisabled"
                      @update:model-value="
                        setTooltipValue('closeDelay', String($event ?? '0'))
                      "
                    />
                  </template>
                </ConfigurationOverrideField>
              </div>
            </div>

            <div v-else class="space-y-5">
              <div>
                <h3 class="text-sm font-semibold text-foreground">
                  {{ $t('uiText.trigger3ea1ce35') }}
                </h3>
                <p class="mt-1 text-xs leading-5 text-muted-foreground">
                  {{ $t('uiText.conditionOnKeyboardStateOnHoverOrFoA1955e03') }}
                </p>
              </div>

              <ConfigurationOverrideField
                label="Клавиатурное условие появления"
                :uses-parent-value="isInherit"
                :overridden="hasTooltipOverride('keyboard')"
                @enable="enableTooltipOverride('keyboard')"
                @reset="resetTooltipOverride('keyboard')"
              >
                <template #default="{ disabled: fieldDisabled }">
                  <div class="space-y-2">
                    <ComponentSFCInteractionBindingEditor
                      mode="condition"
                      :condition="tooltipKeyboard()"
                      :disabled="disabled || fieldDisabled"
                      @update:condition="setTooltipKeyboard"
                    />
                    <p class="text-xs text-muted-foreground">
                      {{ $t('uiText.ifNoConditionIsSpecifiedTheTooltipA84d2dc3b') }}
                    </p>
                  </div>
                </template>
              </ConfigurationOverrideField>
            </div>
          </TabsContent>

          <TabsContent value="auth" class="m-0 p-5 outline-none">
            <ConfigurationOverrideField
              label="Профиль авторизации по умолчанию"
              :uses-parent-value="isInherit"
              :overridden="hasScalarOverride('defaultAuthProfileIdentity')"
              @enable="enableScalar('defaultAuthProfileIdentity')"
              @reset="resetScalar('defaultAuthProfileIdentity')"
            >
              <template
                #default="{ disabled: fieldDisabled, parentValuePlaceholder }"
              >
                <Input
                  :model-value="scalarValue('defaultAuthProfileIdentity')"
                  :disabled="disabled || fieldDisabled"
                  :placeholder="
                    fieldDisabled ? parentValuePlaceholder : 'Не задан'
                  "
                  @update:model-value="
                    setScalar(
                      'defaultAuthProfileIdentity',
                      String($event ?? ''),
                    )
                  "
                />
              </template>
            </ConfigurationOverrideField>
          </TabsContent>

          <TabsContent value="locales" class="m-0 space-y-5 p-5 outline-none">
            <div class="grid gap-4 md:grid-cols-2">
              <ConfigurationOverrideField
                label="Локаль по умолчанию"
                :uses-parent-value="isInherit"
                :overridden="hasScalarOverride('defaultLocale')"
                @enable="enableScalar('defaultLocale')"
                @reset="resetScalar('defaultLocale')"
              >
                <template
                  #default="{ disabled: fieldDisabled, parentValuePlaceholder }"
                >
                  <Input
                    :model-value="scalarValue('defaultLocale')"
                    :disabled="disabled || fieldDisabled"
                    :placeholder="
                      fieldDisabled ? parentValuePlaceholder : undefined
                    "
                    @update:model-value="
                      setScalar('defaultLocale', String($event ?? ''))
                    "
                  />
                </template>
              </ConfigurationOverrideField>
              <ConfigurationOverrideField
                label="Резервная локаль"
                :uses-parent-value="isInherit"
                :overridden="hasScalarOverride('fallbackLocale')"
                @enable="enableScalar('fallbackLocale')"
                @reset="resetScalar('fallbackLocale')"
              >
                <template
                  #default="{ disabled: fieldDisabled, parentValuePlaceholder }"
                >
                  <Input
                    :model-value="scalarValue('fallbackLocale')"
                    :disabled="disabled || fieldDisabled"
                    :placeholder="
                      fieldDisabled ? parentValuePlaceholder : undefined
                    "
                    @update:model-value="
                      setScalar('fallbackLocale', String($event ?? ''))
                    "
                  />
                </template>
              </ConfigurationOverrideField>
            </div>
            <div class="flex items-center justify-between">
              <Label>{{ $t('uiText.availableLocalesFdfa58e1') }}</Label>
              <Button
                size="sm"
                variant="outline"
                :disabled="disabled"
                @click="addCollectionValue('locales')"
              >
                <Plus class="mr-2 size-4" />{{ $t('uiText.add559a87f7') }}
              </Button>
            </div>
            <div class="rounded-md border">
              <div
                v-for="(row, index) in collectionRows('locales')"
                :key="index"
                class="grid grid-cols-[0.7fr_1.4fr_0.7fr_0.8fr_auto] gap-2 border-b p-2 last:border-0"
              >
                <Input
                  v-if="isInherit"
                  :model-value="row.key"
                  :disabled="disabled"
                  placeholder="Код"
                  @update:model-value="
                    updateEntryKey('locales', row, String($event ?? ''))
                  "
                />
                <Input
                  v-else
                  v-model="row.code"
                  :disabled="disabled"
                  placeholder="Код"
                />
                <template v-if="!isCollectionRowExcluded(row)">
                  <Input
                    :model-value="rowValue(row, 'displayName')"
                    :disabled="disabled"
                    placeholder="Отображение"
                    @update:model-value="
                      setRowValue(row, 'displayName', String($event ?? ''))
                    "
                  />
                  <Input
                    :model-value="rowValue(row, 'shortLabel')"
                    :disabled="disabled"
                    placeholder="Кратко"
                    @update:model-value="
                      setRowValue(row, 'shortLabel', String($event ?? ''))
                    "
                  />
                  <Select
                    :model-value="rowValue(row, 'direction') || 'ltr'"
                    :disabled="disabled"
                    @update:model-value="
                      setRowValue(row, 'direction', String($event ?? 'ltr'))
                    "
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Direction" />
                    </SelectTrigger><SelectContent>
                      <SelectItem value="ltr">
                        {{ $t('uiText.ltr04d126ee') }}
                      </SelectItem><SelectItem value="rtl">
                        {{ $t('uiText.rtl031bb873') }}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </template>
                <Input
                  v-else
                  :model-value="EXCLUDED_VALUE_LABEL"
                  disabled
                  class="col-span-3 text-destructive"
                />
                <ConfigurationCollectionRowActions
                  :excluded="isCollectionRowExcluded(row)"
                  :excludable="isInherit"
                  :disabled="disabled"
                  @toggle-excluded="
                    toggleCollectionRowExclusion('locales', row)
                  "
                  @remove="removeCollectionRow('locales', index)"
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="themes" class="m-0 space-y-5 p-5 outline-none">
            <ConfigurationOverrideField
              label="Тема по умолчанию"
              :uses-parent-value="isInherit"
              :overridden="hasScalarOverride('defaultTheme')"
              @enable="enableScalar('defaultTheme')"
              @reset="resetScalar('defaultTheme')"
            >
              <template
                #default="{ disabled: fieldDisabled, parentValuePlaceholder }"
              >
                <Input
                  :model-value="scalarValue('defaultTheme')"
                  :disabled="disabled || fieldDisabled"
                  :placeholder="
                    fieldDisabled ? parentValuePlaceholder : undefined
                  "
                  @update:model-value="
                    setScalar('defaultTheme', String($event ?? ''))
                  "
                />
              </template>
            </ConfigurationOverrideField>
            <div class="flex items-center justify-between">
              <Label>{{ $t('uiText.availableThemesEbf412c9') }}</Label>
              <Button
                size="sm"
                variant="outline"
                :disabled="disabled"
                @click="addCollectionValue('themes')"
              >
                <Plus class="mr-2 size-4" />{{ $t('uiText.add559a87f7') }}
              </Button>
            </div>
            <div class="rounded-md border">
              <div
                v-for="(row, index) in collectionRows('themes')"
                :key="index"
                class="grid grid-cols-[1fr_1fr_auto] gap-2 border-b p-2 last:border-0"
              >
                <Input
                  v-if="isInherit"
                  :model-value="row.key"
                  :disabled="disabled"
                  placeholder="Identity"
                  @update:model-value="
                    updateEntryKey('themes', row, String($event ?? ''))
                  "
                />
                <Input
                  v-else
                  v-model="row.identity"
                  :disabled="disabled"
                  placeholder="Identity"
                />
                <Input
                  v-if="!isCollectionRowExcluded(row)"
                  :model-value="rowValue(row, 'displayName')"
                  :disabled="disabled"
                  placeholder="Отображение"
                  @update:model-value="
                    setRowValue(row, 'displayName', String($event ?? ''))
                  "
                />
                <Input
                  v-else
                  :model-value="EXCLUDED_VALUE_LABEL"
                  disabled
                  class="text-destructive"
                />
                <ConfigurationCollectionRowActions
                  :excluded="isCollectionRowExcluded(row)"
                  :excludable="isInherit"
                  :disabled="disabled"
                  @toggle-excluded="toggleCollectionRowExclusion('themes', row)"
                  @remove="removeCollectionRow('themes', index)"
                />
              </div>
            </div>
            <div
              class="rounded-md bg-muted/60 p-3 text-xs text-muted-foreground"
            >
              {{ $t('uiText.effectiveB1e1d441') }} {{ effective.locales.length }} {{ $t('uiText.localesAbddac97') }}
              {{ effective.themes.length }} {{ $t('uiText.themesDefaultTheme56304001') }}
              {{ effective.defaultTheme }}{{ $t('uiText.symbol3a52ce78') }}
            </div>
          </TabsContent>

          <TabsContent value="timezones" class="m-0 space-y-5 p-5 outline-none">
            <ConfigurationOverrideField
              label="Временная зона по умолчанию"
              :uses-parent-value="isInherit"
              :overridden="hasScalarOverride('defaultTimezone')"
              @enable="enableScalar('defaultTimezone')"
              @reset="resetScalar('defaultTimezone')"
            >
              <template
                #default="{ disabled: fieldDisabled, parentValuePlaceholder }"
              >
                <Select
                  :model-value="selectedDefaultTimezone"
                  :disabled="disabled || fieldDisabled || !timezoneOptions.length"
                  @update:model-value="
                    setScalar('defaultTimezone', String($event ?? ''))
                  "
                >
                  <SelectTrigger>
                    <SelectValue
                      :placeholder="
                        fieldDisabled
                          ? parentValuePlaceholder
                          : 'Выберите временную зону'
                      "
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem
                      v-for="timezone in timezoneOptions"
                      :key="timezone.identity"
                      :value="timezone.identity"
                    >
                      {{ timezone.displayName || timezone.identity }}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </template>
            </ConfigurationOverrideField>
            <div class="flex items-center justify-between">
              <div>
                <Label>{{ $t('uiText.availableTimeZonesA11abca9') }}</Label>
                <p class="mt-1 text-xs text-muted-foreground">
                  {{ $t('uiText.useIanaIdentityOrSystemLocalValue5fd6e760') }}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                :disabled="disabled"
                @click="addCollectionValue('timezones')"
              >
                <Plus class="mr-2 size-4" />{{ $t('uiText.add559a87f7') }}
              </Button>
            </div>
            <div class="rounded-md border">
              <div
                v-for="(row, index) in collectionRows('timezones')"
                :key="index"
                class="grid grid-cols-[1fr_1fr_auto] gap-2 border-b p-2 last:border-0"
              >
                <Input
                  v-if="isInherit"
                  :model-value="row.key"
                  :disabled="disabled"
                  placeholder="IANA identity"
                  @update:model-value="
                    updateEntryKey('timezones', row, String($event ?? ''))
                  "
                />
                <Input
                  v-else
                  v-model="row.identity"
                  :disabled="disabled"
                  placeholder="IANA identity"
                />
                <Input
                  v-if="!isCollectionRowExcluded(row)"
                  :model-value="rowValue(row, 'displayName')"
                  :disabled="disabled"
                  placeholder="Отображаемое имя"
                  @update:model-value="
                    setRowValue(row, 'displayName', String($event ?? ''))
                  "
                />
                <Input
                  v-else
                  :model-value="EXCLUDED_VALUE_LABEL"
                  disabled
                  class="text-destructive"
                />
                <ConfigurationCollectionRowActions
                  :excluded="isCollectionRowExcluded(row)"
                  :excludable="isInherit"
                  :disabled="disabled"
                  @toggle-excluded="
                    toggleCollectionRowExclusion('timezones', row)
                  "
                  @remove="removeCollectionRow('timezones', index)"
                />
              </div>
            </div>
            <div
              v-if="timezoneOptions.some(timezone => timezone.identity === effective.defaultTimezone)"
              class="rounded-md bg-muted/60 p-3 text-xs text-muted-foreground"
            >
              {{ $t('uiText.effectiveB1e1d441') }} {{ timezoneOptions.length }} {{ $t('uiText.text6560ed5e') }}
              {{ effective.defaultTimezone }}{{ $t('uiText.symbol3a52ce78') }}
            </div>
          </TabsContent>

          <TabsContent
            value="diagnostics"
            class="m-0 min-h-full p-0 outline-none"
          >
            <DiagnosticsConfigurationEditor
              :model-value="effective.diagnostics"
              :variant="variant"
              :section="diagnosticsSection"
              :disabled="disabled"
              @update:model-value="setDiagnosticsConfiguration"
            />
          </TabsContent>
        </div>
        <TabsContent
          v-if="metadataSession"
          value="metadata"
          class="m-0 flex min-h-0 flex-1 outline-none"
        >
          <DocumentMetadataEditor
            :model-value="metadataSession.draft"
            :read-only="metadataSession.readOnly || !metadataSession.projection.editable"
            :message="metadataSession.projection.message"
            :external-error="metadataSession.error"
            @update:model-value="updateMetadataDraft"
            @validation="updateMetadataValidation"
            @commit="commitMetadata"
          />
        </TabsContent>
      </div>
    </SettingsNavigationPanel>
  </div>
</template>
