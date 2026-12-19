<script setup lang="ts">
import type { SourceKind } from '@endge/core'
import { ref, watch } from 'vue'

import { useEndgeSourceMonaco } from '@/features/endge-ide/tools/source-editor/use-endge-source-monaco'

// Source editor of a shared module document: the same Monaco language strategy,
// completions, diagnostics and reference navigation as workspace documents.
const props = defineProps<{
  modelValue: string
  sourceKind: SourceKind
  identity?: string
  readonly?: boolean
}>()

const emit = defineEmits<{
  (event: 'update:modelValue', value: string): void
}>()

const container = ref<HTMLDivElement | null>(null)
const monaco = useEndgeSourceMonaco({
  container,
  sourceKind: props.sourceKind,
  value: () => props.modelValue ?? '',
  onChange: (value) => {
    if (!props.readonly) {
      emit('update:modelValue', value)
    }
  },
  owner: 'endge-shared-module-source',
  ownerIdentity: () => props.identity,
  viewStateKey: `shared-module.${props.sourceKind}`,
  readOnly: props.readonly,
})

watch(() => props.modelValue, value => monaco.setValue(value))
</script>

<template>
  <div class="flex h-full min-h-[280px] flex-1 flex-col bg-[var(--editor-surface)]" :aria-readonly="readonly">
    <div ref="container" class="h-full min-h-[280px] w-full flex-1" />
  </div>
</template>
