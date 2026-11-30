import type { ComponentSFCExpressionCompletionScope } from '@endge/core'

export interface TimelineVisualField {
  source?: string
  resolved?: unknown
  bindings: Readonly<Record<string, unknown>>
  scope?: ComponentSFCExpressionCompletionScope
  evaluate?: (source: string) => unknown
  update: (source?: string) => void
}

export type TimelineVisualFields<K extends string> = (key: K) => TimelineVisualField

export function percentageField(field?: TimelineVisualField): TimelineVisualField | undefined {
  if (!field) {
    return undefined
  }
  const source = field.source?.match(/^\(([\s\S]*)\) \/ 100$/)?.[1]
  return {
    ...field,
    source: source ?? (field.source ? `(${field.source}) * 100` : undefined),
    update: value => field.update(value ? `(${value}) / 100` : undefined),
  }
}
