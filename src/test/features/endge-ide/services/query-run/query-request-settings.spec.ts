import { describe, expect, it } from 'vitest'

import { readRequestSettings } from '@/features/endge-ide/services/query-run/query-request-settings'

describe('настройки REST Query', () => {
  it('сохраняет body, заголовки и комментарии при изменении и сбросе кодов', () => {
    const source = 'defineQuery({request: {headers: {a: \'b\'}, /* keep */ formUrlencoded: false, body: body(({ prop }) => ({file: prop(\'file\')}))}})'
    const multipart = readRequestSettings(source)!('bodyType', '\'multipart\'')
    expect(multipart).toBe(source.replace('formUrlencoded: false', 'bodyType: \'multipart\''))
    const statuses = readRequestSettings(multipart)!('acceptStatuses', '[201, 422]')
    const changed = readRequestSettings(statuses)!('acceptStatuses', '[201]')
    expect(changed).toContain('acceptStatuses: [201]')
    expect(readRequestSettings(changed)!('acceptStatuses', null).replace(/\s/g, '')).toEqual(multipart.replace(/\s/g, ''))
  })

  it('оставляет вычисляемую кодировку в редакторе source', () => {
    expect(readRequestSettings('defineQuery({request: {formUrlencoded: prop(\'flag\')}})')).toBeNull()
  })
})
