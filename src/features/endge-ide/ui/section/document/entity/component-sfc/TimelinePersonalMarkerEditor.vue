<script setup lang="ts">
import type { ComponentSFCInteractionTrigger, SFCExpressionEvaluationContext, TimelinePersonalMarkerVariant } from '@endge/core'
import { isTimelineMarkerExpression } from '@endge/core'
import { Keyboard } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import TimelineMarkerAppearanceEditor from './TimelineMarkerAppearanceEditor.vue'
import TimelineMarkerAreaField from './TimelineMarkerAreaField.vue'
import TimelineSegmented from './TimelineSegmented.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'

const props = defineProps<{ value: TimelinePersonalMarkerVariant, bindings?: Readonly<Record<string, unknown>>, context?: SFCExpressionEvaluationContext }>()
const emit = defineEmits<{ change: [patch: Partial<TimelinePersonalMarkerVariant>] }>()
const { t } = useI18n()
const recording = ref(false)
const kinds = computed(() => [
  { value: 'line' as const, label: t('timelineEditor.markers.kind.line') },
  { value: 'range' as const, label: t('timelineEditor.markers.kind.range') },
  ...(props.value.kind === 'auto' ? [{ value: 'auto' as const, label: t('timelineEditor.markers.kind.auto') }] : []),
])
const triggerText = computed(() => {
  if (isTimelineMarkerExpression(props.value.trigger)) {
    return props.value.trigger.expression
  }
  const values = props.value.trigger.map(trigger => [
    trigger.modifiers?.ctrl ? 'Ctrl' : '',
    trigger.modifiers?.meta ? 'Meta' : '',
    trigger.modifiers?.alt ? 'Alt' : '',
    trigger.modifiers?.shift ? 'Shift' : '',
    ...trigger.code ?? trigger.key ?? [],
    ...trigger.held?.code ?? trigger.held?.key ?? [],
    trigger.event === 'pointerdown' ? ['ЛКМ', 'СКМ', 'ПКМ'][trigger.button ?? 0] ?? '' : '',
  ].filter(Boolean).map(value => value.replace(/^(?:Key|Digit)([A-Z0-9])$/, '$1')).join(' + '))
  if (typeof props.value.shortcut === 'string') {
    values.push(props.value.shortcut)
  }
  return values.filter(Boolean).join(' / ')
})
function modifiers(event: KeyboardEvent | PointerEvent) {
  return { ctrl: event.ctrlKey, alt: event.altKey, shift: event.shiftKey, meta: event.metaKey, exact: true }
}
function commit(trigger: ComponentSFCInteractionTrigger) {
  recording.value = false
  emit('change', { trigger: [trigger], modifier: undefined, shortcut: undefined })
}
function startRecording(event: MouseEvent) {
  if (!event.ctrlKey && !event.shiftKey && !event.altKey && !event.metaKey) {
    recording.value = true
  }
}
function recordKey(event: KeyboardEvent) {
  if (!recording.value || event.key === 'Tab') {
    return
  }
  event.preventDefault()
  event.stopPropagation()
  if (event.key === 'Escape') {
    recording.value = false
    return
  }
  if (event.repeat || event.isComposing || ['Control', 'Shift', 'Alt', 'Meta', 'AltGraph'].includes(event.key)) {
    return
  }
  commit({
    event: 'keydown',
    ...(event.code && event.code !== 'Unidentified' ? { code: [event.code] } : { key: [event.key] }),
    modifiers: modifiers(event),
  })
}
function recordPointer(event: PointerEvent) {
  if (!recording.value || event.button > 2) {
    return
  }
  event.preventDefault()
  // A plain primary click simply leaves the recorder active.
  if (!event.altKey && !event.ctrlKey && !event.shiftKey && !event.metaKey && event.button === 0) {
    return
  }
  event.stopPropagation()
  commit({ event: 'pointerdown', button: event.button, modifiers: modifiers(event) })
}
</script>

<template>
  <div class="grid min-w-0 gap-3">
    <article class="min-w-0 rounded-lg border bg-card/50">
      <header class="flex min-w-0 items-center gap-2 border-b px-3 py-1.5">
        <span class="size-2.5 shrink-0 rounded-full ring-1 ring-foreground/10" :style="{ background: value.color ?? '#ef4444' }" aria-hidden="true" />
        <input
          class="h-7 min-w-0 flex-1 rounded-sm bg-transparent px-1 text-[13px] font-medium outline-none focus-visible:ring-1 focus-visible:ring-ring"
          :value="value.name" :aria-label="$t('timelineEditor.markers.variantName')"
          @input="emit('change', { name: ($event.target as HTMLInputElement).value })"
        >
      </header>
      <div class="grid min-w-0 px-3 py-1.5">
        <TimelineSettingsRow :label="$t('timelineEditor.markers.trigger')">
          <button
            type="button" class="flex h-8 min-w-0 items-center gap-1.5 rounded border bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            :class="{ 'border-primary': recording }" :aria-label="$t('timelineEditor.markers.recordTrigger')"
            :data-tooltip="$t('timelineEditor.markers.triggerHint')" @click="startRecording" @blur="recording = false"
            @keydown="recordKey" @pointerdown="recordPointer" @contextmenu.prevent
          >
            <Keyboard class="size-4 shrink-0" aria-hidden="true" />
            <kbd v-if="!recording && triggerText" class="truncate text-xs">{{ triggerText }}</kbd>
            <span v-else class="truncate text-muted-foreground">{{ recording ? $t('timelineEditor.markers.recordingTrigger') : $t('timelineEditor.markers.recordTrigger') }}</span>
          </button>
        </TimelineSettingsRow>
        <TimelineSettingsRow :label="$t('timelineEditor.markers.type')">
          <TimelineSegmented :model-value="value.kind" :options="kinds" :label="$t('timelineEditor.markers.type')" @update:model-value="emit('change', { kind: $event })" />
        </TimelineSettingsRow>
        <TimelineMarkerAreaField :value="value.area" @change="emit('change', { area: $event })" />
      </div>
    </article>
    <TimelineMarkerAppearanceEditor :value="value" :range="value.kind !== 'line'" personal :bindings="bindings" :context="context" @change="emit('change', $event)" />
  </div>
</template>
