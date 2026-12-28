<script setup lang="ts">
import type { VisualSchemaTypeOption } from '@/features/endge-ide/services/visual-schema-editor.types'
import { computed, ref, watch } from 'vue'

import { useEndgeSourceMonaco } from '@/features/endge-ide/tools/source-editor/use-endge-source-monaco'

const props = defineProps<{
  modelValue: string
  identity?: string
  readonly?: boolean
  types?: VisualSchemaTypeOption[]
}>()

const emit = defineEmits<{
  (event: 'update:modelValue', value: string): void
  (event: 'open:type', identity: string): void
}>()

const container = ref<HTMLDivElement | null>(null)
const source = computed({
  get: () => props.modelValue ?? '',
  set: value => emit('update:modelValue', value),
})

const symbols = computed(() => props.types?.map(type => ({
  identity: type.identity,
  displayName: type.label,
  category: type.category,
  qualifiedIdentity: type.qualifiedIdentity,
})))
const monacoAdapter = useEndgeSourceMonaco({
  container,
  sourceKind: 'type',
  value: () => source.value,
  onChange: (value) => { source.value = value },
  owner: 'endge-type-source',
  readOnly: props.readonly,
  typeSymbols: () => symbols.value,
  openType: props.types ? identity => emit('open:type', identity) : undefined,
  ownerIdentity: () => props.identity,
})

watch(
  () => props.modelValue,
  value => monacoAdapter.setValue(value),
)

defineExpose({ formatDocument: monacoAdapter.formatDocument })
</script>

<template>
  <div class="type-source-editor">
    <div ref="container" class="type-source-editor__monaco" />
  </div>
</template>

<style scoped>
.type-source-editor {
  display: flex;
  flex: 1 1 auto;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  background: var(--editor-surface);
}

.type-source-editor__monaco {
  flex: 1 1 auto;
  width: 100%;
  height: 100%;
  min-height: 280px;
  background: var(--editor-surface);
}
</style>
