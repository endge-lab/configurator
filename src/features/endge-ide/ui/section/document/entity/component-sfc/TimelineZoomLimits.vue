<script setup lang="ts">
import { Scan } from 'lucide-vue-next'
import { computed, reactive, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useTimelinePresetOwner } from './timeline-preset-settings'
import { readTimeScaleWindow, writeTimeScaleWindow } from './timeline-time-scale-duration'
import TimelineFieldHelp from './TimelineFieldHelp.vue'

const props = defineProps<{
  local: Record<string, unknown>
  inherited: Record<string, unknown>
  previewWindowMs?: number
}>()
const emit = defineEmits<{ change: [viewport: Record<string, unknown> | undefined] }>()
const { t } = useI18n()
const owner = useTimelinePresetOwner()
const id = useId()

const bounds = ['minDurationMs', 'maxDurationMs'] as const
const labels = computed(() => ({
  minDurationMs: t('timelineEditor.timeScale.minimumWindow'),
  maxDurationMs: t('timelineEditor.timeScale.maximumWindow'),
}))
const captureLabels = computed(() => ({
  minDurationMs: t('timelineEditor.timeScale.captureMinimumWindow'),
  maxDurationMs: t('timelineEditor.timeScale.captureMaximumWindow'),
}))
const defaults = { minDurationMs: 60_000, maxDurationMs: 31 * 86_400_000 }
const draft = reactive({ minDurationMs: '', maxDurationMs: '' })
const attempted = ref(false)

function duration(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined
}

const previewDuration = computed(() => duration(Math.round(props.previewWindowMs ?? 0)))
const fallback = computed(() => ({
  minDurationMs: duration(props.inherited.minDurationMs) ?? defaults.minDurationMs,
  maxDurationMs: duration(props.inherited.maxDurationMs) ?? defaults.maxDurationMs,
}))
const parsed = computed(() => ({
  minDurationMs: readTimeScaleWindow(draft.minDurationMs),
  maxDurationMs: readTimeScaleWindow(draft.maxDurationMs),
}))
const invalidInput = computed(() => bounds.filter(key => draft[key].trim() && parsed.value[key] === undefined))
const invalidOrder = computed(() => (parsed.value.minDurationMs ?? fallback.value.minDurationMs)
  > (parsed.value.maxDurationMs ?? fallback.value.maxDurationMs))

watch(() => bounds.map(key => props.local[key]), (values, previous) => {
  bounds.forEach((key, index) => {
    const value = duration(values[index])
    const echo = value === undefined ? !draft[key].trim() : value === readTimeScaleWindow(draft[key])
    if (!Object.is(values[index], previous?.[index]) && !echo) {
      draft[key] = value === undefined ? '' : writeTimeScaleWindow(value)
    }
  })
}, { immediate: true })

function commit(): void {
  attempted.value = true
  if (invalidInput.value.length || invalidOrder.value) {
    return
  }
  attempted.value = false
  const changed = bounds.filter(key => parsed.value[key] !== duration(props.local[key]))
  if (!changed.length) {
    return
  }
  const next = { ...props.local }
  for (const key of changed) {
    const value = parsed.value[key]
    if (value === undefined) {
      delete next[key]
    }
    else {
      next[key] = value
    }
  }
  emit('change', Object.keys(next).length ? next : undefined)
}

function captureWindow(key: typeof bounds[number]): void {
  const value = previewDuration.value
  if (value !== undefined) {
    draft[key] = writeTimeScaleWindow(value)
    commit()
  }
}
</script>

<template>
  <div class="grid min-w-0 gap-1.5 border-t border-border/65 pt-2">
    <TooltipProvider :delay-duration="300">
      <div class="grid min-w-0 grid-cols-2 gap-3">
        <div v-for="key in bounds" :key="key" class="grid min-w-0 grid-rows-subgrid row-span-2 gap-1">
          <label :for="`${id}-${key}`" class="self-end text-sm font-medium text-foreground">
            {{ labels[key] }}
            <span v-if="owner(`options.viewport.${key}`)" class="block text-xs font-normal text-muted-foreground">
              {{ t('timelineEditor.presets.managed', { name: owner(`options.viewport.${key}`) }) }}
            </span>
          </label>
          <div class="flex min-w-0 items-center gap-1">
            <Input
              :id="`${id}-${key}`" :disabled="Boolean(owner(`options.viewport.${key}`))"
              :model-value="draft[key]" class="h-8 min-w-0 bg-background font-mono text-xs" :placeholder="writeTimeScaleWindow(fallback[key])"
              :aria-describedby="`${id}-hint`" :aria-invalid="attempted && (invalidOrder || invalidInput.includes(key))"
              autocomplete="off" spellcheck="false" @update:model-value="draft[key] = String($event)"
              @blur="commit()" @keydown.enter.prevent="($event.target as HTMLInputElement).blur()"
            />
            <TimelineFieldHelp :hint="t('timelineEditor.timeScale.windowHint')" />
            <Tooltip>
              <TooltipTrigger as-child>
                <Button
                  type="button" size="icon" variant="ghost" class="size-8 shrink-0 aria-disabled:opacity-50"
                  :aria-label="captureLabels[key]" :disabled="Boolean(owner(`options.viewport.${key}`))" :aria-disabled="previewDuration === undefined" @click="captureWindow(key)"
                >
                  <Scan class="size-4" aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{{ previewDuration === undefined ? t('timelineEditor.timeScale.captureWindowUnavailable') : captureLabels[key] }}</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </div>
    </TooltipProvider>
    <p :id="`${id}-hint`" class="sr-only">
      {{ t('timelineEditor.timeScale.windowHint') }}
    </p>
    <p v-if="attempted && (invalidInput.length || invalidOrder)" role="alert" class="text-xs text-destructive">
      {{ invalidInput.length ? t('timelineEditor.timeScale.windowInputError') : t('timelineEditor.timeScale.windowOrderError') }}
    </p>
  </div>
</template>
