<script setup lang="ts">
import type { TimelineMarkerArea } from '@endge/core'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import TimelineSelectField from './TimelineSelectField.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'

defineProps<{ value?: TimelineMarkerArea }>()
const emit = defineEmits<{ change: [value: TimelineMarkerArea] }>()
const { t } = useI18n()
const options = computed(() => [
  { value: 'main', label: t('timelineEditor.markers.areaMain') },
  { value: 'ungrouped', label: t('timelineEditor.markers.areaUngrouped') },
  { value: 'both', label: t('timelineEditor.markers.areaBoth') },
] as const)

function select(value: string): void {
  const option = options.value.find(option => option.value === value)
  if (option) {
    emit('change', option.value)
  }
}
</script>

<template>
  <TimelineSettingsRow :label="t('timelineEditor.markers.area')">
    <TimelineSelectField
      :model-value="value ?? 'main'" :label="t('timelineEditor.markers.area')" :options="options"
      @update:model-value="select"
    />
  </TimelineSettingsRow>
</template>
