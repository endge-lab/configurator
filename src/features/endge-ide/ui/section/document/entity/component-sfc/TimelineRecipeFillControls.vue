<script setup lang="ts">
import type { TimelineRecipeFill } from '@endge/core'
import type { TimelineVisualFields } from './timeline-visual-field'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { colorInputValue, timelineRecipeFillStyle } from './timeline-recipe-appearance'
import { percentageField } from './timeline-visual-field'
import TimelineColorField from './TimelineColorField.vue'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineRecipeTextureInputs from './TimelineRecipeTextureInputs.vue'
import TimelineSegmented from './TimelineSegmented.vue'

const props = defineProps<{
  fill: TimelineRecipeFill
  fields?: TimelineVisualFields<'fill' | 'opacity' | 'fillFirst' | 'fillSecond' | 'fillAngle' | 'stripeWidth'>
  renderedFill?: TimelineRecipeFill
  opacity?: number
  showOpacity?: boolean
  fallback?: string
  allowTextureOpacity?: boolean
  textureAccent?: string
}>()
const emit = defineEmits<{ fill: [value: TimelineRecipeFill], opacity: [value: number] }>()
const { t } = useI18n()
const type = computed(() => typeof props.fill === 'string' ? 'solid' : props.fill.type)
const baseColor = computed(() => typeof props.fill === 'string' ? props.fill : props.fill.type === 'stripe' ? props.fill.background : props.fill.from)
const opacityPercent = computed(() => Math.round((props.opacity ?? 1) * 100))
const modes = computed(() => [
  { value: 'solid', label: t('timelineEditor.recipes.solidFillShort') },
  { value: 'stripe', label: t('timelineEditor.recipes.stripeFillShort') },
  { value: 'linear-gradient', label: t('timelineEditor.recipes.gradientFillShort') },
] as const)

function setMode(mode: typeof modes.value[number]['value']): void {
  const base = props.textureAccent ? baseColor.value : colorInputValue(baseColor.value, props.fallback)
  if (mode === 'linear-gradient') {
    emit('fill', { type: mode, from: base, to: props.textureAccent ?? '#234779', angle: 0 })
  }
  else if (mode === 'stripe') {
    emit('fill', { type: mode, background: base, color: props.textureAccent ?? '#ffffff', width: 4, angle: 45 })
  }
  else {
    emit('fill', baseColor.value)
  }
}

function setOpacity(value: number | null): void {
  if (value !== null) {
    emit('opacity', Math.min(100, Math.max(0, Math.round(value))) / 100)
  }
}
</script>

<template>
  <div class="grid min-w-0 gap-1.5">
    <div class="flex min-w-0 items-center justify-between gap-2">
      <span class="text-xs font-semibold">{{ $t('timelineEditor.recipes.fill') }}</span>
      <TimelineSegmented icon-only :model-value="type" :options="modes" :label="$t('timelineEditor.recipes.fill')" @update:model-value="setMode">
        <template #icon="{ option }">
          <span
            class="size-3.5 rounded-[3px] border border-current/50"
            :class="{
              'bg-current/75': option.value === 'solid',
              'bg-[repeating-linear-gradient(135deg,transparent_0_2px,currentColor_2px_3px)]': option.value === 'stripe',
              'bg-gradient-to-br from-current to-transparent': option.value === 'linear-gradient',
            }"
            aria-hidden="true"
          />
        </template>
      </TimelineSegmented>
    </div>
    <div v-if="typeof fill === 'string'" class="flex min-w-0 flex-wrap items-center gap-1.5">
      <TimelineColorField
        :model-value="colorInputValue(fill, fallback)" :swatch="typeof renderedFill === 'string' ? renderedFill : fill" :binding="fields?.('fill')" :label="$t('timelineEditor.recipes.fillColor')"
        class="min-w-24 flex-1" @change="emit('fill', $event)"
      />
      <TimelineNumberField v-if="showOpacity" :model-value="opacityPercent" :binding="percentageField(fields?.('opacity'))" :label="$t('timelineEditor.recipes.fillOpacity')" min="0" max="100" unit="%" class="w-[4.25rem] shrink-0" @commit="setOpacity" />
      <slot name="solid-extra" />
    </div>
    <template v-else>
      <div class="flex items-center gap-1.5">
        <div class="h-4 min-w-0 flex-1 rounded border border-foreground/15" :style="{ ...timelineRecipeFillStyle(renderedFill ?? fill), opacity: allowTextureOpacity ? opacity : undefined }" aria-hidden="true" />
        <TimelineNumberField v-if="showOpacity && allowTextureOpacity" :model-value="opacityPercent" :binding="percentageField(fields?.('opacity'))" :label="$t('timelineEditor.recipes.fillOpacity')" min="0" max="100" unit="%" class="w-[4.25rem] shrink-0" @commit="setOpacity" />
      </div>
      <TimelineRecipeTextureInputs :fill="fill" :fields="fields" @update="emit('fill', $event)" />
    </template>
  </div>
</template>
