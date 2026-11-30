import { createTimelineRecipeLayout } from '@endge/core'
import { unzipSync } from 'fflate'
import { expect, it, vi } from 'vitest'
import { createTimelinePresetArchive } from '@/features/endge-ide/services/timeline-preset-archive'

it('publishes a declarative preset without a JavaScript entry point', async () => {
  const readVersionArchive = vi.fn()
  const definition = { name: 'schedule', options: { timezone: 'UTC' } }
  const archive = await createTimelinePresetArchive({ readVersionArchive }, {
    identity: 'schedule-theme',
    version: '1.0.0',
    label: 'Schedule',
    definition,
  })
  const files = unzipSync(new Uint8Array(await archive.arrayBuffer()))
  expect(Object.keys(files)).toEqual(['manifest.json', 'timeline-presets.json'])
  expect(JSON.parse(new TextDecoder().decode(files['timeline-presets.json']))).toEqual([definition])
  expect(readVersionArchive).not.toHaveBeenCalled()
})

it('preserves compiled assets and adds a replacement to the same preset in a new version', async () => {
  const encode = (value: string) => new TextEncoder().encode(value)
  const js = encode('export default () => ({})\n')
  const css = encode('a { color: red }\n')
  const readVersionArchive = vi.fn().mockResolvedValue({
    manifest: {
      identity: 'schedule-theme',
      version: '1.0.0',
      formatVersion: 1,
      hostApi: 1,
      contributes: { timelinePresets: [{ name: 'schedule', label: 'Schedule' }] },
    },
    files: { 'module.js': js, 'module.css': css },
  })
  const recipe = createTimelineRecipeLayout()
  const archive = await createTimelinePresetArchive({ readVersionArchive }, {
    identity: 'schedule-theme',
    version: '1.1.0',
    baseVersion: '1.0.0',
    label: '',
    definition: { name: 'schedule' },
    profile: { id: 'break', recipe: { id: 'local', recipe } },
  })
  const files = unzipSync(new Uint8Array(await archive.arrayBuffer()))
  expect(files['module.js']).toEqual(js)
  expect(files['module.css']).toEqual(css)
  expect(JSON.parse(new TextDecoder().decode(files['timeline-presets.json']))).toEqual([
    { name: 'schedule', profiles: { break: { recipe } } },
  ])
  expect(JSON.parse(new TextDecoder().decode(files['manifest.json']))).toMatchObject({
    version: '1.1.0',
    formatVersion: 2,
    moduleCode: true,
    contributes: { timelinePresets: [{ name: 'schedule', label: 'Schedule' }] },
  })
})
