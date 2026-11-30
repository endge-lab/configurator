<script setup lang="ts">
import type { TimelineRecipeStyleRule } from '@endge/core'
import { Braces, ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-vue-next'
import { PopoverRoot, PopoverTrigger } from 'reka-ui'
import { computed, ref, watch } from 'vue'
import { Input } from '@/components/ui/input'
import TimelineRecipeExpressionInput from './TimelineRecipeExpressionInput.vue'
import TimelineRecipePopover from './TimelineRecipePopover.vue'
import TimelineRecipeToolButton from './TimelineRecipeToolButton.vue'

const props = defineProps<{
  rules: readonly TimelineRecipeStyleRule[]
  bindings: Readonly<Record<string, unknown>>
  cell?: boolean
}>()
const emit = defineEmits<{ update: [rules: TimelineRecipeStyleRule[]] }>()
const active = defineModel<number>('active', { required: true })
const rule = computed(() => props.rules[active.value])
const expression = ref('')
watch(() => rule.value?.when, (when) => {
  expression.value = when ?? ''
}, { immediate: true })

function select(index: number) {
  active.value = index
}

function add(name: string) {
  if (props.rules.length >= 32) {
    return
  }
  emit('update', [...props.rules, { name, when: 'false', values: {} }])
  select(props.rules.length)
}

function update(patch: Partial<Pick<TimelineRecipeStyleRule, 'name' | 'when'>>) {
  if (!rule.value) {
    return
  }
  emit('update', props.rules.map((rule, index) => index === active.value ? { ...rule, ...patch } : rule))
}

function move(delta: number) {
  if (!rule.value) {
    return
  }
  const target = active.value + delta
  if (target < 0 || target >= props.rules.length) {
    return
  }
  const next = props.rules.slice()
  next.splice(active.value, 1)
  next.splice(target, 0, rule.value)
  emit('update', next)
  select(target)
}

function remove() {
  emit('update', props.rules.filter((_, index) => index !== active.value))
  select(-1)
}
</script>

<template>
  <PopoverRoot>
    <PopoverTrigger as-child>
      <TimelineRecipeToolButton
        :label="$t('timelineEditor.recipes.elementConditions')"
        :aria-pressed="active >= 0"
        :class="{ 'text-primary': active >= 0 || rules.length }"
      >
        <Braces class="size-4" aria-hidden="true" />
      </TimelineRecipeToolButton>
    </PopoverTrigger>
    <TimelineRecipePopover side="top" class="w-[33rem] max-w-[calc(100vw-1rem)]" :aria-label="$t('timelineEditor.recipes.elementConditions')">
      <div class="flex items-center justify-between gap-2">
        <h3 class="text-sm font-semibold">
          {{ $t('timelineEditor.recipes.elementConditions') }}
        </h3>
        <TimelineRecipeToolButton
          :label="$t('timelineEditor.recipes.addCondition')" :disabled="rules.length >= 32"
          @click="add($t('timelineEditor.recipes.conditionName', { index: rules.length + 1 }))"
        >
          <Plus class="size-4" aria-hidden="true" />
        </TimelineRecipeToolButton>
      </div>
      <div class="grid min-w-0 gap-2 sm:grid-cols-[minmax(8rem,1fr)_minmax(0,1.8fr)]">
        <div class="grid max-h-44 content-start gap-0.5 overflow-y-auto rounded-md bg-muted/60 p-1">
          <button
            type="button" class="rounded px-2 py-1.5 text-left text-xs hover:bg-accent aria-pressed:bg-primary/10 aria-pressed:text-primary"
            :aria-pressed="active < 0" @click="select(-1)"
          >
            {{ $t('timelineEditor.recipes.baseAppearance') }}
          </button>
          <button
            v-for="(item, index) in rules" :key="index" type="button"
            class="truncate rounded px-2 py-1.5 text-left text-xs hover:bg-accent aria-pressed:bg-primary/10 aria-pressed:text-primary"
            :aria-pressed="index === active" :data-tooltip="item.name ? undefined : item.when" :aria-label="item.name || item.when" @click="select(index)"
          >
            {{ item.name || $t('timelineEditor.recipes.conditionName', { index: index + 1 }) }}
          </button>
        </div>
        <div v-if="rule" :key="active" class="grid min-w-0 content-start gap-1.5">
          <div class="flex min-w-0 items-center gap-1">
            <Input
              class="h-7 min-w-0 text-xs" :model-value="rule.name ?? ''"
              :aria-label="$t('timelineEditor.recipes.name')"
              :placeholder="$t('timelineEditor.recipes.conditionName', { index: active + 1 })"
              @change="update({ name: ($event.target as HTMLInputElement).value.trim() || undefined })"
            />
            <TimelineRecipeToolButton :label="$t('timelineEditor.recipes.moveConditionUp')" :disabled="active <= 0" @click="move(-1)">
              <ChevronUp class="size-4" aria-hidden="true" />
            </TimelineRecipeToolButton>
            <TimelineRecipeToolButton :label="$t('timelineEditor.recipes.moveConditionDown')" :disabled="active >= rules.length - 1" @click="move(1)">
              <ChevronDown class="size-4" aria-hidden="true" />
            </TimelineRecipeToolButton>
            <TimelineRecipeToolButton :label="$t('timelineEditor.recipes.removeCondition')" @click="remove">
              <Trash2 class="size-4" aria-hidden="true" />
            </TimelineRecipeToolButton>
          </div>
          <TimelineRecipeExpressionInput
            v-model="expression" :bindings="bindings" :label="$t('timelineEditor.recipes.conditionExpression')"
            :scope="cell ? 'timeline-column' : undefined"
            :placeholder="cell ? '$group.closed' : '$task.delayMs > 0'" @commit="update({ when: expression.trim() || 'false' })"
          />
        </div>
        <p v-else class="self-center text-xs text-muted-foreground">
          {{ $t('timelineEditor.recipes.baseAppearanceHint') }}
        </p>
      </div>
    </TimelineRecipePopover>
  </PopoverRoot>
</template>
