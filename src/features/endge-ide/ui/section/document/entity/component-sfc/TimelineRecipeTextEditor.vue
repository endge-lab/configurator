<script setup lang="ts">
import type { TimelineRecipeContent, TimelineRecipeStyleField, TimelineRecipeTextStyle } from '@endge/core'
import type { TimelineVisualFields } from './timeline-visual-field'
import { escapeTimelineRecipeText, formatTimelineRecipeTextExpression, timelineRecipeTaskPath } from '@endge/core'
import { AlignCenter, AlignLeft, AlignRight, AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, AlignVerticalJustifyStart, Bold, CaseSensitive, CircleHelp, Ellipsis, Italic, Scissors, SquarePen, TextSelect } from 'lucide-vue-next'
import { PopoverRoot, PopoverTrigger } from 'reka-ui'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ComponentSFCExpressionInput from './ComponentSFCExpressionInput.vue'
import { colorInputValue, DEFAULT_TIMELINE_FONT_FAMILY } from './timeline-recipe-appearance'
import TimelineColorField from './TimelineColorField.vue'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineRecipeBooleanControl from './TimelineRecipeBooleanControl.vue'
import TimelineRecipePopover from './TimelineRecipePopover.vue'
import TimelineRecipeToolButton from './TimelineRecipeToolButton.vue'
import TimelineSegmented from './TimelineSegmented.vue'
import TimelineSelectField from './TimelineSelectField.vue'

const props = defineProps<{
  content: TimelineRecipeContent
  bindings: Readonly<Record<string, unknown>>
  fields?: TimelineVisualFields<TimelineRecipeStyleField>
  formattingOnly?: boolean
  cell?: boolean
  tooltip?: boolean
}>()
const emit = defineEmits<{ update: [patch: Partial<TimelineRecipeContent>] }>()
const { t } = useI18n()
const style = computed(() => props.content.textStyle ?? {})
const families = ['sans-serif', 'serif', 'monospace', 'system-ui']
const text = computed(() => {
  const { expression, field, template, value } = props.content
  if (template) {
    return value
  }
  if (expression) {
    return formatTimelineRecipeTextExpression(expression, value)
  }
  if (field) {
    const path = timelineRecipeTaskPath(field)
    return formatTimelineRecipeTextExpression(props.cell ? path.replace(/^\$task/, '$group') : path, value)
  }
  return escapeTimelineRecipeText(value)
})
const draft = ref(text.value)
watch(text, value => draft.value = value)
const alignments = computed(() => [
  { value: 'left', icon: AlignLeft, label: t('timelineEditor.recipes.left') },
  { value: 'center', icon: AlignCenter, label: t('timelineEditor.recipes.center') },
  { value: 'right', icon: AlignRight, label: t('timelineEditor.recipes.right') },
] as const)
const alignmentIcon = computed(() => alignments.value.find(item => item.value === props.content.align)?.icon ?? AlignCenter)
const formats = computed(() => [
  { value: 'text', label: t('timelineEditor.tooltips.text') },
  { value: 'markdown', label: t('timelineEditor.tooltips.markdown') },
] as const)
const familyOptions = computed(() => [...new Set([...(style.value.family ? [style.value.family] : []), ...families])].map(family => ({ value: family, label: family })))
const verticalOptions = computed(() => [
  { value: 'top', icon: AlignVerticalJustifyStart, label: t('timelineEditor.recipes.alignTop') },
  { value: 'middle', icon: AlignVerticalJustifyCenter, label: t('timelineEditor.recipes.alignMiddle') },
  { value: 'bottom', icon: AlignVerticalJustifyEnd, label: t('timelineEditor.recipes.alignBottom') },
] as const)
const advanced = computed(() => [
  { key: 'lineHeight', label: t('timelineEditor.recipes.lineHeight'), min: 1, fallback: undefined, hint: undefined },
  { key: 'paddingX', label: t('timelineEditor.recipes.textPadding'), min: 0, fallback: 3, hint: undefined },
  { key: 'minWidth', label: t('timelineEditor.recipes.textMinWidth'), min: 0, fallback: 12, hint: t('timelineEditor.recipes.textMinWidthHint') },
  { key: 'minHeight', label: t('timelineEditor.recipes.textMinHeight'), min: 0, fallback: undefined, hint: t('timelineEditor.recipes.textMinHeightHint') },
] as const)
const emphasisOptions = computed(() => [
  { key: 'bold', icon: Bold, label: t('timelineEditor.recipes.bold') },
  { key: 'italic', icon: Italic, label: t('timelineEditor.recipes.italic') },
] as const)
const overflowOptions = computed(() => [
  { key: 'ellipsis', icon: Ellipsis, label: t('timelineEditor.recipes.ellipsis') },
  { key: 'clip', icon: Scissors, label: t('timelineEditor.recipes.clip') },
] as const)
function overflowBinding(key: typeof overflowOptions.value[number]['key']) {
  if (props.tooltip || props.content.format === 'markdown' || (props.cell && key === 'clip')) {
    return undefined
  }
  return props.fields?.(key)
}

function commitText() {
  if (draft.value !== text.value) {
    emit('update', { value: draft.value, template: true, expression: undefined, field: undefined })
  }
}

function patchStyle<K extends keyof TimelineRecipeTextStyle>(key: K, value: TimelineRecipeTextStyle[K]) {
  emit('update', { textStyle: { ...style.value, [key]: value } })
}
</script>

<template>
  <div class="flex min-w-0 flex-wrap items-center gap-0.5" role="group" :aria-label="$t('timelineEditor.recipes.textFormatting')">
    <PopoverRoot v-if="!formattingOnly">
      <PopoverTrigger as-child>
        <TimelineRecipeToolButton :label="$t('timelineEditor.recipes.editText')">
          <SquarePen class="size-4" aria-hidden="true" />
        </TimelineRecipeToolButton>
      </PopoverTrigger>
      <TimelineRecipePopover class="w-80" :aria-label="$t('timelineEditor.recipes.editText')">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-semibold">{{ $t('timelineEditor.recipes.text') }}</span>
          <TimelineSegmented
            :label="$t('timelineEditor.recipes.textFormat')" :options="formats"
            :model-value="content.format ?? 'text'" @update:model-value="emit('update', { format: $event })"
          />
        </div>
        <ComponentSFCExpressionInput
          v-model="draft" template-text :multiline="content.format === 'markdown'"
          scope="timeline-recipe" :bindings="bindings" :aria-label="$t('timelineEditor.recipes.text')"
          :placeholder="cell ? '$value' : '$task.title'"
          :input-class="content.format === 'markdown' ? 'min-h-20 font-mono' : 'h-9 w-full'"
          @commit="commitText"
        />
      </TimelineRecipePopover>
    </PopoverRoot>

    <PopoverRoot>
      <PopoverTrigger as-child>
        <TimelineRecipeToolButton :label="$t('timelineEditor.recipes.fontFamily')">
          <CaseSensitive class="size-4" aria-hidden="true" />
        </TimelineRecipeToolButton>
      </PopoverTrigger>
      <TimelineRecipePopover class="w-64" :aria-label="$t('timelineEditor.recipes.fontFamily')">
        <span class="text-xs font-semibold">{{ $t('timelineEditor.recipes.fontFamily') }}</span>
        <div class="grid min-w-0 grid-cols-[minmax(0,1fr)_4.5rem] gap-1.5">
          <TimelineSelectField
            open-above class="w-full @md/settings:w-full" :model-value="style.family" :options="familyOptions"
            :empty-label="DEFAULT_TIMELINE_FONT_FAMILY" :label="$t('timelineEditor.recipes.fontFamily')"
            @update:model-value="patchStyle('family', $event || undefined)"
          />
          <TimelineNumberField class="@md/settings:w-full" :binding="fields?.('fontSize')" :model-value="style.size ?? 11" :label="$t('timelineEditor.recipes.fontSize')" min="1" unit="px" @commit="patchStyle('size', $event === null ? undefined : Math.max(1, $event))" />
        </div>
      </TimelineRecipePopover>
    </PopoverRoot>

    <TimelineColorField
      :binding="fields?.('textColor')"
      compact :label="$t('timelineEditor.recipes.textColor')" :model-value="colorInputValue(style.color ?? '#ffffff', '#ffffff')"
      :swatch="style.color" class="mx-0.5 size-7 shrink-0 [&_label]:size-5" @change="patchStyle('color', $event)"
    />
    <TimelineRecipeBooleanControl
      v-for="item in emphasisOptions" :key="item.key" v-slot="{ checked, activate, expanded }"
      :label="item.label" :value="Boolean(style[item.key])" :binding="fields?.(item.key)"
      @change="patchStyle(item.key, $event)"
    >
      <TimelineRecipeToolButton :label="item.label" :aria-pressed="checked" :aria-expanded="expanded" @click="activate">
        <component :is="item.icon" class="size-4" aria-hidden="true" />
      </TimelineRecipeToolButton>
    </TimelineRecipeBooleanControl>

    <PopoverRoot>
      <PopoverTrigger as-child>
        <TimelineRecipeToolButton :label="$t('timelineEditor.recipes.align')">
          <component :is="alignmentIcon" class="size-4" aria-hidden="true" />
        </TimelineRecipeToolButton>
      </PopoverTrigger>
      <TimelineRecipePopover :aria-label="$t('timelineEditor.recipes.align')">
        <div class="flex items-center justify-between gap-3">
          <span class="text-xs">{{ $t('timelineEditor.recipes.align') }}</span>
          <TimelineSegmented
            icon-only :model-value="content.align" :options="alignments" :label="$t('timelineEditor.recipes.align')"
            @update:model-value="emit('update', { align: $event })"
          />
        </div>
        <div class="flex items-center justify-between gap-3 border-t border-border/70 pt-2">
          <span class="text-xs">{{ $t('timelineEditor.recipes.verticalAlign') }}</span>
          <TimelineSegmented
            icon-only :model-value="style.vertical ?? 'middle'" :options="verticalOptions" :label="$t('timelineEditor.recipes.verticalAlign')"
            @update:model-value="patchStyle('vertical', $event)"
          />
        </div>
      </TimelineRecipePopover>
    </PopoverRoot>

    <PopoverRoot>
      <PopoverTrigger as-child>
        <TimelineRecipeToolButton :label="$t('timelineEditor.recipes.textOverflow')">
          <TextSelect class="size-4" aria-hidden="true" />
        </TimelineRecipeToolButton>
      </PopoverTrigger>
      <TimelineRecipePopover side="top" :side-flip="false" class="gap-0.5 p-1" :aria-label="$t('timelineEditor.recipes.textOverflow')">
        <TimelineRecipeBooleanControl
          v-for="item in overflowOptions" :key="item.key" v-slot="{ checked, activate, expanded }"
          :label="item.label" :value="style[item.key] ?? true" :binding="overflowBinding(item.key)"
          @change="patchStyle(item.key, $event)"
        >
          <TimelineRecipeToolButton
            :label="item.label" role="switch" :aria-checked="checked" :aria-expanded="expanded"
            class="grid size-8 place-items-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-checked:bg-primary aria-checked:text-primary-foreground aria-checked:hover:bg-primary aria-checked:hover:text-primary-foreground"
            @click="activate"
          >
            <component :is="item.icon" class="size-4" aria-hidden="true" />
          </TimelineRecipeToolButton>
        </TimelineRecipeBooleanControl>
      </TimelineRecipePopover>
    </PopoverRoot>

    <PopoverRoot>
      <PopoverTrigger as-child>
        <TimelineRecipeToolButton :label="$t('timelineEditor.recipes.moreTextOptions')">
          <Ellipsis class="size-4" aria-hidden="true" />
        </TimelineRecipeToolButton>
      </PopoverTrigger>
      <TimelineRecipePopover class="w-72" :aria-label="$t('timelineEditor.recipes.moreTextOptions')">
        <div
          v-for="item in advanced" :key="item.key"
          class="grid min-w-0 grid-cols-[minmax(0,1fr)_1.25rem] items-center gap-1.5"
        >
          <label class="flex min-w-0 items-center justify-between gap-2 text-xs text-muted-foreground">
            {{ item.label }}
            <TimelineNumberField
              class="w-[4.5rem] shrink-0" :binding="fields?.(item.key)" :model-value="style[item.key] ?? item.fallback" :label="item.label" :min="item.min" unit="px"
              @commit="patchStyle(item.key, $event === null ? undefined : Math.max(item.min, $event))"
            />
          </label>
          <TimelineRecipeToolButton
            v-if="item.hint" :label="item.hint"
            class="grid size-5 place-items-center rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <CircleHelp class="size-3.5" aria-hidden="true" />
          </TimelineRecipeToolButton>
        </div>
      </TimelineRecipePopover>
    </PopoverRoot>
  </div>
</template>
