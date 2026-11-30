<script setup lang="ts">
import type { TimelineAppearanceSelection } from '@endge/core'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTimelinePresetOwner } from './timeline-preset-settings'
import TimelineColorField from './TimelineColorField.vue'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineSegmented from './TimelineSegmented.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'

const props = defineProps<{ value?: false | TimelineAppearanceSelection, inherited?: false | TimelineAppearanceSelection, category?: boolean, presetPath?: string }>()
const emit = defineEmits<{ change: [value?: false | TimelineAppearanceSelection] }>()
const { t } = useI18n()
const owner = useTimelinePresetOwner()
const path = (key: string) => props.presetPath ? `${props.presetPath}.${key}` : undefined
const effective = computed(() => props.value ?? props.inherited)
const modeOwner = computed(() => props.presetPath ? owner(props.presetPath) : undefined)
const modeLabel = computed(() => props.category ? t('timelineEditor.recipes.selectionMode') : t('timelineEditor.appearance.selection'))
const modeOptions = computed(() => [
  { value: 'inherit' as const, label: props.category ? t('timelineEditor.recipes.selectionDefault') : t('timelineEditor.default') },
  { value: 'off' as const, label: t('timelineEditor.appearance.off') },
  { value: 'custom' as const, label: t('timelineEditor.appearance.custom') },
])
const dimensions = computed(() => [
  { key: 'width', fallback: 2, label: t('timelineEditor.appearance.thickness') },
  { key: 'offset', fallback: 2, label: t('timelineEditor.appearance.offsetLabel') },
  { key: 'minVisibleWidth', fallback: 8, label: t('timelineEditor.appearance.minVisibleWidthLabel') },
] as const)

function changeMode(mode: 'inherit' | 'off' | 'custom') {
  emit('change', mode === 'off' ? false : mode === 'custom' ? props.inherited || {} : undefined)
}

function set(patch: Partial<TimelineAppearanceSelection>) {
  emit('change', { ...(props.value || {}), ...patch })
}
</script>

<template>
  <TimelineSettingsRow :label="modeLabel" :preset-owner="modeOwner">
    <TimelineSegmented
      :model-value="effective === false ? 'off' : effective ? 'custom' : 'inherit'" :options="modeOptions"
      :label="modeLabel" @update:model-value="changeMode"
    />
  </TimelineSettingsRow>
  <div v-if="effective" class="ml-3 grid min-w-0 border-l border-border/70 pl-3">
    <TimelineSettingsRow :preset-path="path('color')" :label="$t('timelineEditor.appearance.outlineColor')">
      <TimelineColorField :model-value="effective.color ?? '#0085ff'" :label="$t('timelineEditor.appearance.outlineColor')" @change="set({ color: $event })" />
    </TimelineSettingsRow>
    <TimelineSettingsRow v-for="item in dimensions" :key="item.key" :label="item.label" :preset-path="path(item.key)">
      <TimelineNumberField
        unit="px" min="0" :label="item.label" :model-value="effective[item.key] ?? item.fallback"
        @commit="set({ [item.key]: Math.max(0, $event ?? 0) })"
      />
    </TimelineSettingsRow>
    <TimelineSettingsRow :preset-path="path('radius')" :label="$t('timelineEditor.appearance.radiusLabel')">
      <TimelineNumberField
        unit="px" min="0" :label="$t('timelineEditor.appearance.radius')"
        :model-value="typeof effective.radius === 'number' ? effective.radius : undefined"
        :placeholder="$t('timelineEditor.appearance.auto')"
        @commit="set({ radius: $event === null ? 'auto' : Math.max(0, $event) })"
      />
    </TimelineSettingsRow>
  </div>
</template>
