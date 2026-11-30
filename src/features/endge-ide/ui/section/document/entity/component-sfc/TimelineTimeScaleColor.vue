<script setup lang="ts">
import { computed } from 'vue'
import ColorOpacityPicker from '@/components/ui/color-opacity-picker/ColorOpacityPicker.vue'
import { timelineColorAppearance, writeTimelineColor } from './timeline-recipe-appearance'

const props = defineProps<{ label: string, value: string }>()
const emit = defineEmits<{ change: [color: string] }>()
const appearance = computed(() => timelineColorAppearance(props.value))
</script>

<template>
  <ColorOpacityPicker
    :label="label" :color="appearance.hex" :opacity="appearance.opacity / 100"
    @color="emit('change', writeTimelineColor($event, appearance.opacity))"
    @opacity="emit('change', writeTimelineColor(appearance.hex, $event * 100))"
  />
</template>
