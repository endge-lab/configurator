<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'

import { Input } from '@/components/ui/input'
import { readTimeScaleStep, readTimeScaleWindow, writeTimeScaleStep } from './timeline-time-scale-duration'
import TimelineFieldHelp from './TimelineFieldHelp.vue'
import TimelineNumberField from './TimelineNumberField.vue'
import TimelineSettingsRow from './TimelineSettingsRow.vue'

const props = defineProps<{
  local: Record<string, unknown>
  owners: { snap?: string, scale?: string, step?: string, snapProximityPx?: string }
}>()
const emit = defineEmits<{ change: [key: 'snap' | 'snapProximityPx', value: unknown] }>()
const fixedUnits = [
  { unit: 'hour', symbol: 'h', ms: 3_600_000 },
  { unit: 'minute', symbol: 'm', ms: 60_000 },
  { unit: 'second', symbol: 's', ms: 1_000 },
  { unit: 'millisecond', symbol: 'ms', ms: 1 },
] as const
type SnapScale = Exclude<NonNullable<ReturnType<typeof readTimeScaleStep>>['unit'], 'week'>
interface SnapStep { scale: SnapScale, step: number }

const id = useId()
const gridOwner = computed(() => props.owners.snap ?? props.owners.scale ?? props.owners.step)
const grid = computed<SnapStep | null>(() => {
  const snap = props.local.snap as Partial<SnapStep> | null | undefined
  const step = positiveNumber(snap?.step)
  return snap?.scale && step !== undefined ? { scale: snap.scale, step } : null
})
const gridText = computed(() => grid.value ? formatGridStep(grid.value) : '')
const distance = computed(() => positiveNumber(props.local.snapProximityPx))
const draft = ref('')
const invalid = ref(false)

watch(gridText, (text) => {
  draft.value = text
  invalid.value = false
}, { immediate: true })

function positiveNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined
}

function formatGridStep(value: SnapStep): string {
  const unit = fixedUnits.find(unit => unit.unit === value.scale)
  if (!unit) {
    return writeTimeScaleStep({ unit: value.scale, count: value.step })
  }

  let remaining = value.step * unit.ms
  if (!Number.isSafeInteger(remaining)) {
    return writeTimeScaleStep({ unit: value.scale, count: value.step })
  }

  let text = ''
  for (const { symbol, ms } of fixedUnits) {
    const count = Math.floor(remaining / ms)
    if (count > 0) {
      text += `${count}${symbol}`
      remaining %= ms
    }
  }
  return text
}

function readGridStep(text: string): SnapStep | undefined {
  const single = readTimeScaleStep(text)
  if (single && (single.unit === 'day' || single.unit === 'month' || single.unit === 'year')) {
    return { scale: single.unit, step: single.count }
  }

  const ms = readTimeScaleWindow(text)
  if (ms === undefined) {
    return
  }
  const unit = fixedUnits.find(unit => ms % unit.ms === 0) ?? fixedUnits[3]
  return { scale: unit.unit, step: ms / unit.ms }
}

function commitGridStep(): void {
  if (gridOwner.value) {
    return
  }
  invalid.value = false
  const text = draft.value.trim()
  if (text === gridText.value) {
    draft.value = text
    return
  }
  if (!text) {
    draft.value = ''
    emit('change', 'snap', null)
    return
  }
  const next = readGridStep(text)
  if (!next) {
    invalid.value = true
    return
  }
  draft.value = formatGridStep(next)
  if (next.scale !== grid.value?.scale || next.step !== grid.value?.step) {
    emit('change', 'snap', next)
  }
}
</script>

<template>
  <div class="grid min-w-0 gap-1">
    <TimelineSettingsRow
      :preset-owner="gridOwner" :label="$t('timelineEditor.snap.grid')" :for="`${id}-step`"
    >
      <template #label-end>
        <TimelineFieldHelp :hint="$t('timelineEditor.snap.gridHint')" />
      </template>
      <div class="grid w-full min-w-0 gap-1 @md/settings:max-w-56">
        <Input
          :id="`${id}-step`" :model-value="draft" :disabled="Boolean(gridOwner)"
          :aria-invalid="invalid" :aria-describedby="invalid ? `${id}-step-error` : undefined"
          class="h-8 min-w-0 font-mono text-xs" :placeholder="$t('timelineEditor.snap.off')" autocomplete="off" spellcheck="false"
          @update:model-value="draft = String($event); invalid = false"
          @blur="commitGridStep()" @keydown.enter.prevent="($event.target as HTMLInputElement).blur()"
        />
        <p v-if="invalid" :id="`${id}-step-error`" class="text-xs text-destructive" role="alert">
          {{ $t('timelineEditor.snap.stepError') }}
        </p>
      </div>
    </TimelineSettingsRow>
    <TimelineSettingsRow
      :label="$t('timelineEditor.snap.proximity')" :for="`${id}-distance`"
      :preset-owner="owners.snapProximityPx"
    >
      <template #label-end>
        <TimelineFieldHelp :hint="$t('timelineEditor.snap.proximityHint')" />
      </template>
      <TimelineNumberField
        :id="`${id}-distance`" :model-value="distance" :min="1" :step="1" unit="px" :disabled="Boolean(owners.snapProximityPx)"
        class="@md/settings:w-full @md/settings:max-w-56"
        :label="$t('timelineEditor.snap.proximity')" :placeholder="$t('timelineEditor.snap.off')"
        @commit="emit('change', 'snapProximityPx', $event === null ? 0 : Math.max(1, Math.round($event)))"
      />
    </TimelineSettingsRow>
  </div>
</template>
