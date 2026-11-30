import type { ComputedRef, InjectionKey, Ref } from 'vue'
import { computed, inject, provide, ref, shallowRef, watch } from 'vue'

interface TimelinePreviewEdits {
  active: ComputedRef<boolean>
  applied: Readonly<Ref<number>>
  begin: () => (apply?: boolean) => void
}

const previewEditsKey: InjectionKey<TimelinePreviewEdits> = Symbol('timelinePreviewEdits')

export function provideTimelinePreviewSource(source: () => string) {
  const previewSource = shallowRef(source())
  const openEditors = ref(0)
  const appliedEdits = ref(0)
  const active = computed(() => openEditors.value > 0)

  // Read Source after close and blur handlers have committed the current fields.
  watch([source, active, appliedEdits], ([value, editing, applied], [, , previousApplied]) => {
    if (!editing || applied !== previousApplied) {
      previewSource.value = value
    }
  }, { flush: 'post' })

  provide(previewEditsKey, {
    active,
    applied: appliedEdits,
    begin() {
      openEditors.value++
      return (apply = false) => {
        openEditors.value--
        if (apply || !openEditors.value) {
          appliedEdits.value++
        }
      }
    },
  })
  return previewSource
}

export function useTimelinePreviewEdits(): TimelinePreviewEdits | undefined {
  return inject(previewEditsKey, undefined)
}
