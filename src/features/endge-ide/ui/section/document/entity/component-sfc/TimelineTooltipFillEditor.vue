<script setup lang="ts">
import type { TimelineRecipeFill, TimelineRecipeFillField } from '@endge/core'
import type { TimelineVisualFields } from './timeline-visual-field'
import TimelineRecipeFillControls from './TimelineRecipeFillControls.vue'

defineProps<{ fill: TimelineRecipeFill, opacity?: number, fields?: TimelineVisualFields<TimelineRecipeFillField>, renderedFill?: TimelineRecipeFill }>()
const emit = defineEmits<{ fill: [value: TimelineRecipeFill], opacity: [value: number] }>()
</script>

<template>
  <TimelineRecipeFillControls
    :fill="fill" :opacity="opacity" :fields="fields" :rendered-fill="renderedFill" show-opacity allow-texture-opacity fallback="#111827" texture-accent="#334155"
    @fill="emit('fill', $event)" @opacity="emit('opacity', $event)"
  />
</template>
