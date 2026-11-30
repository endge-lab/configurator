<script setup lang="ts">
import type { TimelineAppearanceOutline } from '@endge/core'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import TimelineColorField from './TimelineColorField.vue'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineSegmented from './TimelineSegmented.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'

defineProps<{ value: TimelineAppearanceOutline, presetPath?: string }>()
const emit = defineEmits<{ change: [patch: Partial<TimelineAppearanceOutline>] }>()
const { t } = useI18n()
const lineOptions = computed(() => [
  { value: 'solid' as const, label: t('timelineEditor.appearance.solid') },
  { value: 'dash' as const, label: t('timelineEditor.appearance.dash') },
])
</script>

<template>
  <div class="ml-3 grid min-w-0 border-l border-border/70 pl-3">
    <TimelineSettingsRow :preset-path="presetPath ? `${presetPath}.color` : undefined" :label="$t('timelineEditor.appearance.outlineColor')">
      <TimelineColorField :model-value="value.color ?? '#2563eb'" :label="$t('timelineEditor.appearance.outlineColor')" @change="emit('change', { color: $event })" />
    </TimelineSettingsRow>
    <TimelineSettingsRow :preset-path="presetPath ? `${presetPath}.width` : undefined" :label="$t('timelineEditor.appearance.thickness')">
      <TimelineNumberField
        unit="px" min="0" :label="$t('timelineEditor.appearance.width')" :model-value="value.width ?? 1.5"
        @commit="emit('change', { width: Math.max(0, $event ?? 0) })"
      />
    </TimelineSettingsRow>
    <TimelineSettingsRow :preset-path="presetPath ? `${presetPath}.radius` : undefined" :label="$t('timelineEditor.appearance.radiusLabel')">
      <TimelineNumberField
        unit="px" min="0" :label="$t('timelineEditor.appearance.radius')" :model-value="value.radius ?? 0"
        @commit="emit('change', { radius: Math.max(0, $event ?? 0) })"
      />
    </TimelineSettingsRow>
    <TimelineSettingsRow :preset-path="presetPath ? `${presetPath}.dash` : undefined" :label="$t('timelineEditor.appearance.lineStyle')">
      <TimelineSegmented
        :model-value="value.dash ? 'dash' : 'solid'" :options="lineOptions" :label="$t('timelineEditor.appearance.lineStyle')"
        @update:model-value="emit('change', { dash: $event === 'dash' ? [4, 3] : undefined })"
      />
    </TimelineSettingsRow>
  </div>
</template>
