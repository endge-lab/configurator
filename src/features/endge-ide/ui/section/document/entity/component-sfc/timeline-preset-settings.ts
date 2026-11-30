import type { InjectionKey } from 'vue'
import { inject } from 'vue'

export const timelinePresetOwnerKey: InjectionKey<(path: string) => string | undefined> = Symbol('timeline-preset-owner')

export function useTimelinePresetOwner() {
  return inject(timelinePresetOwnerKey, () => undefined)
}
