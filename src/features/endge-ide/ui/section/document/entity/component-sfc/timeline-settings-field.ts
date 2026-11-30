export interface TimelineSettingsField {
  key: string
  label: string
  type: 'text' | 'number' | 'boolean' | 'select' | 'color'
  values?: readonly string[]
  valueLabels?: Readonly<Record<string, string>>
  unit?: string
  hint?: string
  placeholder?: string
  fallback?: string | number | boolean
  allowEmptyText?: boolean
}
