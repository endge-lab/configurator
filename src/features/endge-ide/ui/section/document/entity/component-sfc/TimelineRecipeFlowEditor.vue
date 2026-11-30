<script setup lang="ts">
import type { TimelineRecipeFlow, TimelineRecipeFlowAlignment, TimelineRecipeFlowDistribution } from '@endge/core'
import type { TimelineVisualFields } from './timeline-visual-field'
import { AlignHorizontalJustifyCenter, AlignHorizontalJustifyEnd, AlignHorizontalJustifyStart, AlignVerticalJustifyCenter, AlignVerticalJustifyEnd, AlignVerticalJustifyStart, ArrowLeftRight, ArrowUpDown, Baseline, Check, ChevronDown, Columns2, Rows2 } from 'lucide-vue-next'
import { PopoverClose, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineRecipePopover from './TimelineRecipePopover.vue'
import TimelineRecipeToolButton from './TimelineRecipeToolButton.vue'

const props = defineProps<{ flow: TimelineRecipeFlow, fields?: TimelineVisualFields<'flowGap' | 'flowPadding'>, configured: boolean }>()
const emit = defineEmits<{ update: [flow: TimelineRecipeFlow] }>()
const { t } = useI18n()
const modes = computed(() => [
  { value: 'row', label: t('timelineEditor.recipes.flowRow'), icon: Columns2 },
  { value: 'column', label: t('timelineEditor.recipes.flowColumn'), icon: Rows2 },
] as const)
const openMode = ref<TimelineRecipeFlow['direction']>()
const row = computed(() => props.flow.direction === 'row')
const mainAxis = computed(() => row.value ? 'alignX' : 'alignY')
const crossAxis = computed(() => row.value ? 'alignY' : 'alignX')
const mainAlignment = computed(() => props.flow[mainAxis.value] ?? 'start')
const crossAlignment = computed(() => props.flow.crossAlignment ?? props.flow[crossAxis.value] ?? 'start')
const packing = computed(() => [
  { value: 'start', label: t('timelineEditor.recipes.flowPackStart'), preview: 'justify-start' },
  { value: 'center', label: t('timelineEditor.recipes.flowPackCenter'), preview: 'justify-center' },
  { value: 'end', label: t('timelineEditor.recipes.flowPackEnd'), preview: 'justify-end' },
] as const)
const distributions = computed(() => [
  { value: 'space-between', name: t('timelineEditor.recipes.flowBetweenOption'), label: t('timelineEditor.recipes.flowBetween'), preview: 'justify-between' },
  { value: 'space-around', name: t('timelineEditor.recipes.flowAroundOption'), label: t('timelineEditor.recipes.flowAround'), preview: 'justify-around' },
  { value: 'space-evenly', name: t('timelineEditor.recipes.flowEvenlyOption'), label: t('timelineEditor.recipes.flowEvenly'), preview: 'justify-evenly' },
] as const)
const distribution = computed(() => distributions.value.find(option => option.value === props.flow.distribution) ?? distributions.value[0])
const crossOptions = computed(() => [
  {
    value: 'start',
    icon: row.value ? AlignVerticalJustifyStart : AlignHorizontalJustifyStart,
    label: row.value ? t('timelineEditor.recipes.coordinateTop') : t('timelineEditor.recipes.coordinateLeft'),
  },
  {
    value: 'center',
    icon: row.value ? AlignVerticalJustifyCenter : AlignHorizontalJustifyCenter,
    label: t('timelineEditor.recipes.flowAlignCenter'),
  },
  {
    value: 'end',
    icon: row.value ? AlignVerticalJustifyEnd : AlignHorizontalJustifyEnd,
    label: row.value ? t('timelineEditor.recipes.coordinateBottom') : t('timelineEditor.recipes.coordinateRight'),
  },
] as const)
const previewFrame = computed(() => row.value
  ? 'h-4 w-8 flex-row items-center px-0.5'
  : 'h-6 w-5 flex-col items-center py-0.5')
const previewItem = computed(() => row.value ? 'h-2 w-1' : 'h-0.5 w-2.5')
const optionClass = 'grid min-h-8 flex-1 place-items-center rounded-sm text-muted-foreground outline-none hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-background aria-pressed:text-primary'

function openSettings(direction: TimelineRecipeFlow['direction'], open: boolean): void {
  if (open) {
    openMode.value = direction
    if (!props.configured || props.flow.direction !== direction) {
      const crossAlignment = direction === 'column' && props.flow.crossAlignment === 'baseline' ? undefined : props.flow.crossAlignment
      emit('update', { alignX: 'center', alignY: 'center', ...props.flow, direction, crossAlignment })
    }
  }
  else if (openMode.value === direction) {
    openMode.value = undefined
  }
}

function focusSettings(event: Event) {
  const scope = event.target
  if (scope instanceof HTMLElement) {
    // Reka can dispatch autofocus from the positioning wrapper around the dialog.
    const dialog = scope.matches('[role="dialog"]') ? scope : scope.querySelector<HTMLElement>('[role="dialog"]')
    dialog?.focus({ preventScroll: true })
  }
}

function pack(value: TimelineRecipeFlowAlignment) {
  emit('update', { ...props.flow, [mainAxis.value]: value, distribution: undefined })
}

function distribute(value: TimelineRecipeFlowDistribution) {
  emit('update', { ...props.flow, distribution: value })
}

function align(value: TimelineRecipeFlowAlignment) {
  emit('update', { ...props.flow, [crossAxis.value]: value, crossAlignment: undefined })
}

function alignSpecial(value: NonNullable<TimelineRecipeFlow['crossAlignment']>) {
  emit('update', { ...props.flow, crossAlignment: value })
}

function setSpacing(key: 'gap' | 'padding', value: number | null) {
  emit('update', { ...props.flow, [key]: Math.max(0, value ?? 0) })
}
</script>

<template>
  <div role="group" :aria-label="$t('timelineEditor.recipes.children')">
    <PopoverRoot v-for="mode in modes" :key="mode.value" :open="openMode === mode.value" @update:open="openSettings(mode.value, $event)">
      <PopoverTrigger as-child>
        <TimelineRecipeToolButton
          :label="mode.label" :aria-pressed="flow.direction === mode.value"
          class="text-muted-foreground aria-pressed:bg-primary/10 aria-pressed:text-primary"
        >
          <component :is="mode.icon" class="size-4" aria-hidden="true" />
        </TimelineRecipeToolButton>
      </PopoverTrigger>
      <TimelineRecipePopover
        :aria-label="mode.label" class="w-[19rem] gap-2.5"
        @open-auto-focus.prevent="focusSettings"
      >
        <div class="flex items-center gap-2 text-xs font-semibold">
          <component :is="mode.icon" class="size-3.5 text-muted-foreground" aria-hidden="true" />
          {{ mode.label }}
        </div>
        <template v-if="flow.direction === mode.value">
          <div
            role="group" :aria-label="$t('timelineEditor.recipes.flowDistribution')"
            class="flex min-w-0 items-stretch gap-0.5 rounded-md bg-muted p-0.5"
          >
            <TimelineRecipeToolButton
              v-for="option in packing" :key="option.value" :label="option.label" :class="optionClass"
              :aria-pressed="!flow.distribution && mainAlignment === option.value"
              @click="pack(option.value)"
            >
              <span class="flex gap-px rounded-sm border border-current/50" :class="[previewFrame, option.preview]" aria-hidden="true">
                <span v-for="item in 3" :key="item" class="shrink-0 rounded-[1px] bg-current" :class="previewItem" />
              </span>
            </TimelineRecipeToolButton>
            <div class="flex min-w-0 flex-1 items-stretch gap-0.5 border-l border-border/70 pl-0.5">
              <TimelineRecipeToolButton
                :label="distribution.label" :class="optionClass" :aria-pressed="Boolean(flow.distribution)"
                @click="distribute(distribution.value)"
              >
                <span class="flex rounded-sm border border-current/50" :class="[previewFrame, distribution.preview]" aria-hidden="true">
                  <span v-for="item in 3" :key="item" class="shrink-0 rounded-[1px] bg-current" :class="previewItem" />
                </span>
              </TimelineRecipeToolButton>
              <PopoverRoot>
                <PopoverTrigger as-child>
                  <TimelineRecipeToolButton
                    :label="$t('timelineEditor.recipes.flowDistributionOptions')"
                    class="grid w-5 shrink-0 place-items-center rounded-sm text-muted-foreground outline-none hover:bg-background focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-background"
                  >
                    <ChevronDown class="size-3 rotate-180" aria-hidden="true" />
                  </TimelineRecipeToolButton>
                </PopoverTrigger>
                <TimelineRecipePopover
                  :aria-label="$t('timelineEditor.recipes.flowDistributionOptions')" align="end" class="z-[10002] gap-0.5 p-1"
                >
                  <PopoverClose
                    v-for="option in distributions" :key="option.value" type="button"
                    :aria-pressed="flow.distribution === option.value"
                    class="flex min-h-8 items-center gap-2 rounded-sm px-2 text-left text-xs outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-primary/10"
                    @click="distribute(option.value)"
                  >
                    <span class="flex shrink-0 rounded-sm border border-current/50" :class="[previewFrame, option.preview]" aria-hidden="true">
                      <span v-for="item in 3" :key="item" class="shrink-0 rounded-[1px] bg-current" :class="previewItem" />
                    </span>
                    <span>{{ option.name }}</span>
                    <Check class="ml-auto size-3.5 shrink-0 text-primary" :class="{ invisible: flow.distribution !== option.value }" aria-hidden="true" />
                  </PopoverClose>
                </TimelineRecipePopover>
              </PopoverRoot>
            </div>
          </div>
          <div class="flex items-center justify-between gap-2 border-y border-border/70 py-2">
            <span class="min-w-0 text-xs text-muted-foreground">
              {{ row ? $t('timelineEditor.recipes.flowAlignVertical') : $t('timelineEditor.recipes.flowAlignHorizontal') }}
            </span>
            <div role="group" :aria-label="$t('timelineEditor.recipes.flowAlignment')" class="flex shrink-0 items-center gap-0.5 rounded-md bg-muted p-0.5">
              <TimelineRecipeToolButton
                v-for="option in crossOptions" :key="option.value" :label="option.label" :class="optionClass" class="w-6.5"
                :aria-pressed="crossAlignment === option.value" @click="align(option.value)"
              >
                <component :is="option.icon" class="size-3.5" aria-hidden="true" />
              </TimelineRecipeToolButton>
              <div class="ml-0.5 flex gap-0.5 border-l border-border/70 pl-0.5">
                <TimelineRecipeToolButton
                  :label="row ? $t('timelineEditor.recipes.flowStretchHeight') : $t('timelineEditor.recipes.flowStretchWidth')"
                  :class="optionClass" class="w-6.5"
                  :aria-pressed="crossAlignment === 'stretch'" @click="alignSpecial('stretch')"
                >
                  <component :is="row ? ArrowUpDown : ArrowLeftRight" class="size-3.5" aria-hidden="true" />
                </TimelineRecipeToolButton>
                <TimelineRecipeToolButton
                  v-if="row" :label="$t('timelineEditor.recipes.flowBaseline')" :class="optionClass" class="w-6.5"
                  :aria-pressed="crossAlignment === 'baseline'" @click="alignSpecial('baseline')"
                >
                  <Baseline class="size-3.5" aria-hidden="true" />
                </TimelineRecipeToolButton>
              </div>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div class="flex min-w-0 items-center justify-between gap-1 text-xs">
              <span class="text-muted-foreground">{{ $t('timelineEditor.recipes.flowGap') }}</span>
              <TimelineNumberField class="w-16" :binding="fields?.('flowGap')" :model-value="flow.gap ?? 0" :label="$t('timelineEditor.recipes.flowGap')" min="0" unit="px" @commit="setSpacing('gap', $event)" />
            </div>
            <div class="flex min-w-0 items-center justify-between gap-1 text-xs">
              <span class="text-muted-foreground">{{ $t('timelineEditor.recipes.flowPadding') }}</span>
              <TimelineNumberField class="w-16" :binding="fields?.('flowPadding')" :model-value="flow.padding ?? 0" :label="$t('timelineEditor.recipes.flowPadding')" min="0" unit="px" @commit="setSpacing('padding', $event)" />
            </div>
          </div>
        </template>
      </TimelineRecipePopover>
    </PopoverRoot>
  </div>
</template>
