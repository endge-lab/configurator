<script setup lang="ts">
import type { TimelineRecipeTooltip } from '@endge/core'
import { timelineTooltipRecipe } from '@endge/core'
import { Trash2 } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { Button } from '@/components/ui/button'
import TimelineRecipeExpressionInput from './TimelineRecipeExpressionInput.vue'
import TimelineSettingsGroup from './TimelineSettingsGroup.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'
import TimelineTooltipLayout from './TimelineTooltipLayout.vue'

const props = defineProps<{
  definition: TimelineRecipeTooltip
  bindings: Readonly<Record<string, unknown>>
  datum: object
  evaluate: (source: string) => unknown
  commit: (tooltip?: TimelineRecipeTooltip) => boolean
  disabled?: boolean
}>()
const when = ref(props.definition.when ?? '')
const content = computed(() => timelineTooltipRecipe(props.definition.content))
watch(() => props.definition.when, (value) => {
  when.value = value ?? ''
})
function update(patch: Partial<TimelineRecipeTooltip>): boolean {
  return !props.disabled && props.commit({ ...props.definition, ...patch })
}
function commitWhen(): void {
  if (!update({ when: when.value.trim() || undefined })) {
    when.value = props.definition.when ?? ''
  }
}
</script>

<template>
  <TimelineSettingsGroup :title="$t('timelineEditor.recipes.recipeTooltip')">
    <template #actions>
      <Button type="button" size="sm" variant="ghost" class="h-7 gap-1.5 text-destructive" :disabled="disabled" @click="commit()">
        <Trash2 class="size-3.5" aria-hidden="true" />
        {{ $t('timelineEditor.recipes.removeTooltipAction') }}
      </Button>
    </template>
    <fieldset :disabled="disabled" class="grid min-w-0 gap-3">
      <TimelineSettingsRow stacked :label="$t('timelineEditor.tooltips.when')">
        <TimelineRecipeExpressionInput
          v-model="when" :bindings="bindings" :label="$t('timelineEditor.tooltips.when')" scope="timeline-tooltip"
          :placeholder="$t('timelineEditor.recipes.optionalCondition')" @commit="commitWhen"
        />
      </TimelineSettingsRow>
      <TimelineTooltipLayout
        :definition="definition" :content="content" :task="datum" :bindings="bindings"
        :evaluate="evaluate" :commit="next => update({ content: next })" :settings="update"
      />
    </fieldset>
  </TimelineSettingsGroup>
</template>
