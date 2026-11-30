import { nextTick, ref } from 'vue'

export function useTimelineSettingsReorder(move: (from: number, to: number) => boolean) {
  const draggedIndex = ref<number>()
  const dropIndex = ref<number>()

  function reset(): void {
    draggedIndex.value = undefined
    dropIndex.value = undefined
  }

  function start(event: DragEvent, index: number): void {
    draggedIndex.value = index
    if (!event.dataTransfer) {
      return
    }
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', String(index))
    const row = (event.currentTarget as HTMLElement).closest('[data-timeline-reorder-row]')
    if (row) {
      const { left, top } = row.getBoundingClientRect()
      event.dataTransfer.setDragImage(row, event.clientX - left, event.clientY - top)
    }
  }

  function over(event: DragEvent, index: number): void {
    if (draggedIndex.value === undefined) {
      return
    }
    event.preventDefault()
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move'
    }
    const { top, height } = (event.currentTarget as HTMLElement).getBoundingClientRect()
    dropIndex.value = index + Number(event.clientY >= top + height / 2)
  }

  function drop(event: DragEvent, index: number): void {
    over(event, index)
    const from = draggedIndex.value
    const target = dropIndex.value
    if (from !== undefined && target !== undefined) {
      move(from, target > from ? target - 1 : target)
    }
    reset()
  }

  function moveWithKey(event: KeyboardEvent, index: number, step: -1 | 1): void {
    const row = (event.currentTarget as HTMLElement).closest('[data-timeline-reorder-row]')
    const nextRow = step < 0 ? row?.previousElementSibling : row?.nextElementSibling
    if (move(index, index + step)) {
      void nextTick(() => nextRow?.querySelector<HTMLButtonElement>('[data-timeline-reorder-handle]')?.focus())
    }
  }

  return { draggedIndex, dropIndex, start, over, drop, reset, moveWithKey }
}
