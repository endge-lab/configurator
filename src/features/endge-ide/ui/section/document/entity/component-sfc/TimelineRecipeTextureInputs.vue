<script setup lang="ts">
import type { TimelineRecipeTexture } from '@endge/core'
import type { TimelineVisualFields } from './timeline-visual-field'
import { colorInputValue } from './timeline-recipe-appearance'
import TimelineColorField from './TimelineColorField.vue'
import TimelineNumberField from './TimelineNumberField.vue'

const props = defineProps<{
  fill: TimelineRecipeTexture
  fields?: TimelineVisualFields<'fillFirst' | 'fillSecond' | 'fillAngle' | 'stripeWidth'>
}>()
const emit = defineEmits<{ update: [fill: TimelineRecipeTexture] }>()

function changeColor(which: 'first' | 'second', value: string | number) {
  const color = String(value)
  const fill = props.fill
  if (fill.type === 'stripe') {
    emit('update', which === 'first' ? { ...fill, background: color } : { ...fill, color })
  }
  else {
    emit('update', which === 'first' ? { ...fill, from: color } : { ...fill, to: color })
  }
}

function changeNumber(key: 'angle' | 'width', value: string | number) {
  if (value !== '' && Number.isFinite(Number(value))) {
    emit('update', { ...props.fill, [key]: key === 'width' ? Math.max(1, Math.min(16, Number(value))) : Number(value) })
  }
}
</script>

<template>
  <div class="grid min-w-0 grid-cols-2 gap-x-2 gap-y-1.5">
    <div class="grid min-w-0 gap-1 text-xs text-muted-foreground">
      <span>{{ fill.type === 'stripe' ? $t('timelineEditor.recipes.fillColor') : $t('timelineEditor.recipes.gradientFrom') }}</span>
      <TimelineColorField
        :binding="fields?.('fillFirst')" :model-value="colorInputValue(fill.type === 'stripe' ? fill.background : fill.from)"
        :swatch="fill.type === 'stripe' ? fill.background : fill.from"
        :label="fill.type === 'stripe' ? $t('timelineEditor.recipes.fillColor') : $t('timelineEditor.recipes.gradientFrom')"
        @change="changeColor('first', $event)"
      />
    </div>
    <div class="grid min-w-0 gap-1 text-xs text-muted-foreground">
      <span>{{ fill.type === 'stripe' ? $t('timelineEditor.recipes.stripeColor') : $t('timelineEditor.recipes.gradientTo') }}</span>
      <TimelineColorField
        :binding="fields?.('fillSecond')" :model-value="colorInputValue(fill.type === 'stripe' ? fill.color : fill.to, '#ffffff')"
        :swatch="fill.type === 'stripe' ? fill.color : fill.to"
        :label="fill.type === 'stripe' ? $t('timelineEditor.recipes.stripeColor') : $t('timelineEditor.recipes.gradientTo')"
        @change="changeColor('second', $event)"
      />
    </div>
    <div class="grid min-w-0 gap-1 text-xs text-muted-foreground">
      <span>{{ $t('timelineEditor.recipes.angle') }}</span>
      <TimelineNumberField :binding="fields?.('fillAngle')" unit="°" :label="$t('timelineEditor.recipes.fillAngle')" :model-value="fill.angle" @commit="$event !== null && changeNumber('angle', $event)" />
    </div>
    <div v-if="fill.type === 'stripe'" class="grid min-w-0 gap-1 text-xs text-muted-foreground">
      <span>{{ $t('timelineEditor.recipes.stripeWidthShort') }}</span>
      <TimelineNumberField :binding="fields?.('stripeWidth')" unit="px" min="1" max="16" :label="$t('timelineEditor.recipes.stripeWidth')" :model-value="fill.width" @commit="$event !== null && changeNumber('width', $event)" />
    </div>
  </div>
</template>
