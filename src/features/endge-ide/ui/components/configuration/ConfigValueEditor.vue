<script setup lang="ts">
import type {
  ComponentSFCInteractionTrigger,
  ComponentSFCInteractionTriggerActivation,
  EndgeJSONValue,
  TypeProgramCatalogEntry,
  TypeSourceExpression,
} from '@endge/core'

import {
  Endge,
  inferConfigurationDefault,
  validateConfigurationValue,
} from '@endge/core'
import { Pencil, Plus, Trash2 } from 'lucide-vue-next'
import { computed } from 'vue'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { resolveConfigValueEditor } from '@/features/endge-ide/config/ConfigValueEditorRegistry'

import ConfigurationJSONEditor from './ConfigurationJSONEditor.vue'
import ConfigurationOrderedEnumEditor from './ConfigurationOrderedEnumEditor.vue'
import ConfigurationReferenceValueEditor from './ConfigurationReferenceValueEditor.vue'
import SFCEditingTriggerListEditor from './SFCEditingTriggerListEditor.vue'
import SFCInteractionTriggerActivationEditor from './SFCInteractionTriggerActivationEditor.vue'

const props = defineProps<{
  modelValue: EndgeJSONValue
  type: TypeSourceExpression
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  compact?: boolean
  catalog?: readonly TypeProgramCatalogEntry[]
}>()
const emit = defineEmits<{ 'update:modelValue': [value: EndgeJSONValue] }>()
const catalog = computed(
  () => props.catalog ?? Endge.configurationSchema.typeCatalog,
)
const registeredType = computed(() => {
  const type = props.type
  return type.kind === 'reference'
    ? catalog.value.find(item => item.identity === type.identity)
    : undefined
})
const effectiveType = computed<TypeSourceExpression>(
  () => registeredType.value?.definition ?? props.type,
)
const kind = computed(() => resolveConfigValueEditor(effectiveType.value))
const enumValues = computed(() =>
  effectiveType.value.kind === 'enum' ? effectiveType.value.values : [],
)
const objectFields = computed(() =>
  effectiveType.value.kind === 'object' ? effectiveType.value.fields : [],
)
const arrayItemType = computed(() =>
  effectiveType.value.kind === 'array'
    ? effectiveType.value.items
    : { kind: 'reference' as const, identity: 'Any' },
)
const unionVariants = computed(() =>
  effectiveType.value.kind === 'union' ? effectiveType.value.variants : [],
)
const recordValueType = computed(() =>
  effectiveType.value.kind === 'record'
    ? effectiveType.value.values
    : { kind: 'reference' as const, identity: 'Any' },
)
const unionIndex = computed(() =>
  Math.max(
    0,
    unionVariants.value.findIndex(
      variant =>
        validateConfigurationValue(variant, props.modelValue, catalog.value).ok,
    ),
  ),
)
const referenceType = computed(() =>
  registeredType.value?.category === 'reference' ? registeredType.value : null,
)
const orderedEnumOptions = computed(() => {
  const item = arrayItemType.value
  if (kind.value !== 'array' || item.kind !== 'reference') {
    return null
  }
  const definition = catalog.value.find(type => type.identity === item.identity)?.definition
  if (definition?.kind !== 'enum') {
    return null
  }
  const editor = Endge.program.getArtifact('type', item.identity)?.metadata.self.configurationEditor
  if (!editor || typeof editor !== 'object' || Array.isArray(editor) || editor.orderedSelection !== true) {
    return null
  }
  const labels = editor.labels
  return definition.values.map((value) => {
    const key = String(value)
    const label = labels && typeof labels === 'object' && !Array.isArray(labels) && Object.hasOwn(labels, key)
      ? labels[key]
      : undefined
    return { value, label: typeof label === 'string' ? label : key }
  })
})
const editInDialog = computed(() => props.compact && !referenceType.value
  && ['trigger-set', 'trigger-activation', 'json', 'array', 'object', 'record', 'union'].includes(kind.value))
const valuePreview = computed(() => JSON.stringify(props.modelValue)?.slice(0, 180) ?? '')
function emitText(value: unknown): void {
  emit('update:modelValue', String(value ?? ''))
}
function emitNumber(value: unknown): void {
  emit('update:modelValue', Number(value))
}
function triggerValue(): ComponentSFCInteractionTrigger[] {
  return props.modelValue as unknown as ComponentSFCInteractionTrigger[]
}
function emitTriggers(value: ComponentSFCInteractionTrigger[]): void {
  emit(
    'update:modelValue',
    JSON.parse(JSON.stringify(value)) as EndgeJSONValue,
  )
}
function triggerActivationValue(): ComponentSFCInteractionTriggerActivation {
  return props.modelValue as unknown as ComponentSFCInteractionTriggerActivation
}
function emitTriggerActivation(value: ComponentSFCInteractionTriggerActivation): void {
  emit(
    'update:modelValue',
    JSON.parse(JSON.stringify(value)) as EndgeJSONValue,
  )
}
function objectValue(): Record<string, EndgeJSONValue> {
  return props.modelValue
    && typeof props.modelValue === 'object'
    && !Array.isArray(props.modelValue)
    ? props.modelValue
    : {}
}
function arrayValue(): EndgeJSONValue[] {
  return Array.isArray(props.modelValue) ? props.modelValue : []
}
function updateObjectField(key: string, value: EndgeJSONValue): void {
  emit('update:modelValue', { ...objectValue(), [key]: value })
}
function updateArrayItem(index: number, value: EndgeJSONValue): void {
  const next = [...arrayValue()]
  next[index] = value
  emit('update:modelValue', next)
}
function addArrayItem(): void {
  const inferred = inferConfigurationDefault(
    arrayItemType.value,
    catalog.value,
  )
  emit('update:modelValue', [
    ...arrayValue(),
    inferred.ok ? inferred.value : null,
  ])
}
function removeArrayItem(index: number): void {
  emit(
    'update:modelValue',
    arrayValue().filter((_, itemIndex) => itemIndex !== index),
  )
}
function addRecordEntry(): void {
  const current = objectValue()
  let index = Object.keys(current).length + 1
  while (`key${index}` in current) {
    index++
  }
  const inferred = inferConfigurationDefault(
    recordValueType.value,
    catalog.value,
  )
  emit('update:modelValue', {
    ...current,
    [`key${index}`]: inferred.ok ? inferred.value : null,
  })
}
function renameRecordEntry(previous: string, nextRaw: unknown): void {
  const next = String(nextRaw ?? '').trim()
  if (!next || next === previous || next in objectValue()) {
    return
  }
  const entries = Object.entries(objectValue()).map(([key, value]) => [
    key === previous ? next : key,
    value,
  ])
  emit(
    'update:modelValue',
    Object.fromEntries(entries) as Record<string, EndgeJSONValue>,
  )
}
function renameRecordEntryFromEvent(previous: string, event: Event): void {
  renameRecordEntry(previous, (event.target as HTMLInputElement | null)?.value)
}
function removeRecordEntry(key: string): void {
  emit(
    'update:modelValue',
    Object.fromEntries(
      Object.entries(objectValue()).filter(([item]) => item !== key),
    ) as Record<string, EndgeJSONValue>,
  )
}
function selectUnion(index: string): void {
  const variant = unionVariants.value[Number(index)]
  if (!variant) {
    return
  }
  const inferred = inferConfigurationDefault(variant, catalog.value)
  emit('update:modelValue', inferred.ok ? inferred.value : null)
}
function fieldType(
  field: (typeof objectFields.value)[number],
): TypeSourceExpression {
  return field.array ? { kind: 'array', items: field.type } : field.type
}
</script>

<template>
  <Dialog v-if="editInDialog">
    <DialogTrigger as-child>
      <Button
        type="button"
        variant="outline"
        class="w-full min-w-0 justify-between px-2"
        :aria-label="$t('configurationEditor.editDefaultValue')"
        :data-tooltip="$t('configurationEditor.editDefaultValue')"
        :disabled="disabled"
      >
        <span class="min-w-0 truncate font-mono text-xs">{{ valuePreview }}</span>
        <Pencil class="size-3.5 text-muted-foreground" />
      </Button>
    </DialogTrigger>
    <DialogContent class="max-h-[85dvh] overflow-auto sm:max-w-3xl" :aria-describedby="undefined">
      <DialogHeader>
        <DialogTitle>{{ $t('configurationEditor.editDefaultValue') }}</DialogTitle>
      </DialogHeader>
      <ConfigValueEditor
        :model-value="modelValue"
        :type="type"
        :catalog="catalog"
        :disabled="disabled"
        :min="min"
        :max="max"
        :step="step"
        @update:model-value="$emit('update:modelValue', $event)"
      />
    </DialogContent>
  </Dialog>
  <Switch
    v-else-if="kind === 'boolean'"
    :checked="Boolean(modelValue)"
    :disabled="disabled"
    @update:checked="$emit('update:modelValue', Boolean($event))"
  />
  <Input
    v-else-if="kind === 'number'"
    :model-value="Number(modelValue)"
    type="number"
    :min="min"
    :max="max"
    :step="step"
    :disabled="disabled"
    @update:model-value="emitNumber"
  />
  <Input
    v-else-if="kind === 'time'"
    :model-value="String(modelValue ?? '')"
    type="time"
    :disabled="disabled"
    @update:model-value="emitText"
  />
  <Input
    v-else-if="kind === 'datetime'"
    :model-value="String(modelValue ?? '')"
    type="datetime-local"
    :disabled="disabled"
    @update:model-value="emitText"
  />
  <Select
    v-else-if="kind === 'enum'"
    :model-value="JSON.stringify(modelValue)"
    :disabled="disabled"
    @update:model-value="$emit('update:modelValue', JSON.parse(String($event)))"
  >
    <SelectTrigger><SelectValue /></SelectTrigger>
    <SelectContent>
      <SelectItem
        v-for="item in enumValues"
        :key="JSON.stringify(item)"
        :value="JSON.stringify(item)"
      >
        {{ String(item) }}
      </SelectItem>
    </SelectContent>
  </Select>
  <ConfigurationReferenceValueEditor
    v-else-if="referenceType"
    :model-value="modelValue"
    :type="referenceType"
    :disabled="disabled"
    @update:model-value="$emit('update:modelValue', $event)"
  />
  <SFCEditingTriggerListEditor
    v-else-if="kind === 'trigger-set'"
    :model-value="triggerValue()"
    kind="generic"
    :disabled="disabled"
    @update:model-value="emitTriggers"
  />
  <SFCInteractionTriggerActivationEditor
    v-else-if="kind === 'trigger-activation'"
    :model-value="triggerActivationValue()"
    kind="generic"
    :disabled="disabled"
    @update:model-value="emitTriggerActivation"
  />
  <ConfigurationOrderedEnumEditor
    v-else-if="orderedEnumOptions"
    :model-value="arrayValue()"
    :options="orderedEnumOptions"
    :disabled="disabled"
    @update:model-value="$emit('update:modelValue', $event)"
  />
  <div v-else-if="kind === 'array'" class="space-y-2">
    <div
      v-for="(item, index) in arrayValue()"
      :key="index"
      class="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-md border p-2"
    >
      <ConfigValueEditor
        :model-value="item"
        :type="arrayItemType"
        :catalog="catalog"
        :disabled="disabled"
        @update:model-value="updateArrayItem(index, $event)"
      />
      <Button
        type="button"
        size="icon"
        variant="ghost"
        :disabled="disabled"
        @click="removeArrayItem(index)"
      >
        <Trash2 class="size-4" />
      </Button>
    </div>
    <Button
      type="button"
      size="sm"
      variant="outline"
      :disabled="disabled"
      @click="addArrayItem"
    >
      <Plus class="mr-1.5 size-4" />{{ $t('uiText.add559a87f7') }}
    </Button>
  </div>
  <div v-else-if="kind === 'object'" class="space-y-3 rounded-md border p-3">
    <div v-for="field in objectFields" :key="field.key" class="space-y-1.5">
      <label class="text-xs font-medium">{{ field.key
      }}<span v-if="field.optional" class="text-muted-foreground">
        {{ $t('uiText.optional6e88b41b') }}</span></label>
      <ConfigValueEditor
        :model-value="objectValue()[field.key] ?? null"
        :type="fieldType(field)"
        :catalog="catalog"
        :disabled="disabled"
        @update:model-value="updateObjectField(field.key, $event)"
      />
    </div>
  </div>
  <div v-else-if="kind === 'union'" class="space-y-2">
    <Select
      :model-value="String(unionIndex)"
      :disabled="disabled"
      @update:model-value="selectUnion(String($event))"
    >
      <SelectTrigger><SelectValue /></SelectTrigger><SelectContent>
        <SelectItem
          v-for="(variant, index) in unionVariants"
          :key="index"
          :value="String(index)"
        >
          {{ $t('uiText.option794e06ab') }} {{ index + 1 }} {{ $t('uiText.symbol1fdf0d90') }}
          {{ variant.kind === "reference" ? variant.identity : variant.kind }}
        </SelectItem>
      </SelectContent>
    </Select>
    <ConfigValueEditor
      v-if="unionVariants[unionIndex]"
      :model-value="modelValue"
      :type="unionVariants[unionIndex]!"
      :catalog="catalog"
      :disabled="disabled"
      @update:model-value="$emit('update:modelValue', $event)"
    />
  </div>
  <div v-else-if="kind === 'record'" class="space-y-2">
    <div
      v-for="(item, key) in objectValue()"
      :key="key"
      class="grid grid-cols-[10rem_minmax(0,1fr)_auto] gap-2 rounded-md border p-2"
    >
      <Input
        :model-value="key"
        :disabled="disabled"
        @change="renameRecordEntryFromEvent(key, $event)"
      />
      <ConfigValueEditor
        :model-value="item"
        :type="recordValueType"
        :catalog="catalog"
        :disabled="disabled"
        @update:model-value="updateObjectField(key, $event)"
      />
      <Button
        type="button"
        size="icon"
        variant="ghost"
        :disabled="disabled"
        @click="removeRecordEntry(key)"
      >
        <Trash2 class="size-4" />
      </Button>
    </div>
    <Button
      type="button"
      size="sm"
      variant="outline"
      :disabled="disabled"
      @click="addRecordEntry"
    >
      <Plus class="mr-1.5 size-4" />{{ $t('uiText.addFieldDb0b1cb3') }}
    </Button>
  </div>
  <ConfigurationJSONEditor
    v-else-if="kind === 'json'"
    :model-value="modelValue"
    :disabled="disabled"
    @update:model-value="$emit('update:modelValue', $event)"
  />
  <Input
    v-else
    :model-value="String(modelValue ?? '')"
    :disabled="disabled"
    @update:model-value="emitText"
  />
</template>
