import type { TimelineTimeScaleZoomLevel } from '@endge/ui-vue'

type Step = TimelineTimeScaleZoomLevel['major']['step']

const stepUnits = {
  ms: 'millisecond',
  s: 'second',
  m: 'minute',
  h: 'hour',
  d: 'day',
  w: 'week',
  M: 'month',
  Y: 'year',
} as const satisfies Record<string, Step['unit']>

const windowUnits = {
  w: 604_800_000,
  d: 86_400_000,
  h: 3_600_000,
  m: 60_000,
  s: 1_000,
  ms: 1,
} as const

const windowUnitEntries = Object.entries(windowUnits) as [keyof typeof windowUnits, number][]

export function readTimeScaleStep(value: string): Step | undefined {
  const match = /^\s*(\d+)\s*(ms|[smhdwMY])\s*$/.exec(value)
  const count = Number(match?.[1])
  if (match && Number.isSafeInteger(count) && count > 0) {
    return { count, unit: stepUnits[match[2] as keyof typeof stepUnits] }
  }
}

export function writeTimeScaleStep(step: Step): string {
  const unit = Object.entries(stepUnits).find(([, value]) => value === step.unit)?.[0]
  return `${step.count}${unit ?? step.unit}`
}

export function readTimeScaleWindow(value: string): number | undefined {
  const input = value.trim()
  let consumed = 0
  let exact = 0
  for (const match of input.matchAll(/(\d+(?:[.,]\d+)?)\s*(ms|[smhdwSHDW])\s*/gy)) {
    const amount = Number(match[1]!.replace(',', '.'))
    const unit = match[2]!.toLowerCase() as keyof typeof windowUnits
    exact += amount * windowUnits[unit]
    consumed += match[0].length
  }
  // Round the total, then accept it only if it represents a whole millisecond.
  const ms = Math.round(exact)
  if (consumed === input.length && ms > 0 && Number.isSafeInteger(ms) && Math.abs(ms - exact) < 1e-6) {
    return ms
  }
}

export function writeTimeScaleWindow(ms: number): string {
  const [unit, size] = windowUnitEntries.find(([, size]) => ms % size === 0) ?? ['ms', 1]
  return `${ms / size}${unit}`
}

export function formatTimeScaleWindow(ms: number, locale: string, maxParts?: number): string {
  let remaining = Math.round(ms)
  return windowUnitEntries.flatMap(([symbol, size]) => {
    const count = Math.floor(remaining / size)
    if (!count) {
      return []
    }
    remaining -= count * size
    return new Intl.NumberFormat(locale, { style: 'unit', unit: stepUnits[symbol], unitDisplay: 'short' }).format(count)
  }).slice(0, maxParts).join(' ')
}

export function roundTimeScaleWindow(ms: number): number {
  const quantum = ms < windowUnits.s
    ? 1
    : ms < windowUnits.m
      ? windowUnits.s
      : ms < windowUnits.h
        ? windowUnits.m
        : ms < windowUnits.d ? 30 * windowUnits.m : windowUnits.h
  return Math.ceil(ms / quantum) * quantum
}
