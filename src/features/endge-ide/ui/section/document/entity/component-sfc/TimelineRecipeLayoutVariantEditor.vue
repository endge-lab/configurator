<script setup lang="ts">
import type { TimelineRecipeLayout, TimelineRecipeLayoutVariant } from '@endge/core'
import { ref, watch } from 'vue'
import { Input } from '@/components/ui/input'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineRecipeExpressionInput from './TimelineRecipeExpressionInput.vue'
import TimelineRecipeLayoutEditor from './TimelineRecipeLayoutEditor.vue'

const props = defineProps<{
  variant: TimelineRecipeLayoutVariant
  disabled: boolean
  bindings: Readonly<Record<string, unknown>>
  instants: string[]
  task?: { startTime: number, endTime: number }
  cell?: object
  width?: number
  height: number
  evaluate: (source: string) => unknown
  commit: (id: string, patch: Partial<TimelineRecipeLayoutVariant>) => boolean
}>()
const emit = defineEmits<{ error: [message: string] }>()
const expression = ref(props.variant.when ?? '')
watch(() => props.variant.when, (value) => {
  expression.value = value ?? ''
})

function update(patch: Partial<TimelineRecipeLayoutVariant>) {
  if (!props.commit(props.variant.id, patch)) {
    expression.value = props.variant.when ?? ''
  }
}

function updateWidth(key: 'minWidthPx' | 'maxWidthPx', value: number | null) {
  update({ [key]: value ?? undefined })
}

function updateLayout(recipe: TimelineRecipeLayout): boolean {
  return props.commit(props.variant.id, { recipe })
}
</script>

<template>
  <section class="grid min-w-0 gap-2 rounded-lg border border-border/70 bg-muted/30 p-2.5">
    <Input
      :model-value="variant.name" :disabled="disabled" :aria-label="$t('timelineEditor.recipes.layoutVariantName')"
      class="h-7 w-52 max-w-full border-transparent bg-transparent px-1 text-sm font-semibold shadow-none hover:border-border"
      @change="update({ name: ($event.target as HTMLInputElement).value.trim() || variant.name })"
    />
    <fieldset :disabled="disabled" class="grid min-w-0 gap-1.5">
      <legend class="mb-1 text-xs text-muted-foreground">
        {{ $t('timelineEditor.recipes.layoutVariantCondition') }}
      </legend>
      <div class="grid min-w-0 grid-cols-2 gap-1.5">
        <TimelineNumberField
          :model-value="variant.minWidthPx ?? null" :label="$t('timelineEditor.recipes.minLayoutWidth')"
          :placeholder="$t('timelineEditor.recipes.minLayoutWidth')" unit="px" min="0" @commit="updateWidth('minWidthPx', $event)"
        />
        <TimelineNumberField
          :model-value="variant.maxWidthPx ?? null" :label="$t('timelineEditor.recipes.maxLayoutWidth')"
          :placeholder="$t('timelineEditor.recipes.maxLayoutWidth')" unit="px" min="0" @commit="updateWidth('maxWidthPx', $event)"
        />
      </div>
      <TimelineRecipeExpressionInput
        v-model="expression" :bindings="bindings" :label="$t('timelineEditor.recipes.conditionExpression')"
        :placeholder="$t('timelineEditor.recipes.optionalCondition')" @commit="update({ when: expression.trim() || undefined })"
      />
    </fieldset>
    <TimelineRecipeLayoutEditor
      :layout="variant.recipe" :disabled="disabled" :bindings="bindings" :instants="instants"
      :task="task" :cell="cell" :width="width" :height="height" :evaluate="evaluate" :commit="updateLayout" @error="emit('error', $event)"
    />
  </section>
</template>
