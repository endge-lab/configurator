import type { Page } from '@playwright/test'
import process from 'node:process'
import { expect, test } from '@playwright/test'

/**
 * UI-приёмка общих модулей против изолированного стенда workspace/tmp/shared-modules-stack
 * (`run.sh up` и `pilot.sh`): workspace pilot-a/pilot-b, модули vocabs-service и slot-ui.
 * Запуск: ENDGE_SHARED_MODULES_E2E=1 ENDGE_E2E_CONFIGURATOR_URL=http://localhost:15196 \
 *   pnpm exec playwright test -c playwright.tenant-platform.config.ts shared-modules
 */
const ENABLED = process.env.ENDGE_SHARED_MODULES_E2E === '1'
const BACKEND = process.env.ENDGE_E2E_BACKEND_URL ?? 'http://127.0.0.1:18096'

async function openWorkspace(page: Page, workspace: string): Promise<void> {
  await page.goto('/')
  const backend = page.getByText('Основной', { exact: true })
  const workspaces = page.getByText('Рабочие пространства', { exact: true }).first()
  await expect(backend.or(workspaces).first()).toBeVisible({ timeout: 60_000 })
  if (await page.getByText('Выберите backend', { exact: true }).isVisible()) {
    await backend.click()
  }
  await expect(workspaces).toBeVisible({ timeout: 60_000 })
  const node = page.getByText(workspace, { exact: true }).first()
  if (!await node.isVisible()) {
    await workspaces.click()
  }
  await node.click()
  await expect(page.getByRole('button', { name: 'Модули', exact: true })).toBeVisible({ timeout: 60_000 })
}

async function expandModules(page: Page): Promise<void> {
  const folder = page.getByRole('button', { name: 'Модули', exact: true })
  if (await folder.getAttribute('aria-expanded') === 'false') {
    await folder.click()
  }
  await expect(folder).toHaveAttribute('aria-busy', 'false')
}

test.describe('общие модули в Configurator', () => {
  test.skip(!ENABLED, 'ENDGE_SHARED_MODULES_E2E=1 и запущенный стенд общих модулей не заданы')

  test('дерево, вкладка модуля, документ модуля и «Где используется»', async ({ page, request }) => {
    await openWorkspace(page, 'pilot-a')
    await expandModules(page)
    const rows = page.getByTestId('catalog-module-row')
    await expect(rows.filter({ hasText: 'Справочники (пилот)' })).toHaveAttribute('data-connected', 'true')
    await expect(rows.filter({ hasText: 'Slot UI (пилот)' })).toHaveAttribute('data-connected', 'true')

    // Подключённый модуль раскрывается в опубликованную структуру; документ — отдельная вкладка.
    const vocabs = rows.filter({ hasText: 'Справочники (пилот)' })
    await vocabs.getByRole('button', { name: 'Развернуть' }).click()
    await page.getByRole('button', { name: 'Каталог аэропортов', exact: true }).click()
    const documentTab = page.getByRole('tab', { name: /Каталог аэропортов/ })
    await expect(documentTab).toBeVisible()
    await expect(documentTab.getByTestId('tab-owner')).toContainText('Справочники (пилот)')
    // Повторное открытие оригинала не создаёт вторую вкладку.
    await page.getByRole('button', { name: 'Каталог аэропортов', exact: true }).click()
    await expect(page.getByRole('tab', { name: /Каталог аэропортов/ })).toHaveCount(1)

    // Вкладка модуля: «Основное», «Структура», «История»; использование — штатная панель справа.
    await vocabs.getByRole('button', { name: 'Справочники (пилот)' }).click()
    const panel = page.getByRole('tabpanel', { name: 'Справочники (пилот)' })
    for (const section of ['Основное', 'Структура', 'История']) {
      await expect(panel.getByRole('tab', { name: section, exact: true })).toBeVisible()
    }
    await expect(panel.getByRole('tab', { name: 'Использование', exact: true })).toHaveCount(0)
    await expect(panel.getByRole('textbox', { name: 'Название' })).toHaveValue('Справочники (пилот)')
    await panel.getByRole('tab', { name: 'Структура', exact: true }).click()
    await expect(panel.getByText('Аэропорты', { exact: true }).first()).toBeVisible()
    await expect(panel.getByRole('treeitem').filter({ has: page.getByRole('button', { name: 'Аэропорт', exact: true }) })).toHaveAttribute('data-tooltip', /vocabs-service:Airport/)

    // Новый документ сразу живой: виден в дереве домена и в истории как изменение после коммита.
    const probe = `Probe${Date.now().toString(36)}`
    await panel.getByRole('button', { name: 'Документ', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Тип', exact: true }).click()
    await panel.getByRole('textbox', { name: 'Identity' }).fill(probe)
    await panel.getByRole('button', { name: 'Создать', exact: true }).click()
    await expect(panel.getByRole('button', { name: probe, exact: true })).toBeVisible()
    await expect(page.getByRole('treeitem').filter({ has: page.getByRole('button', { name: probe, exact: true }) }).first()).toBeVisible()
    await expect(panel.getByTestId('module-artifacts')).toHaveCount(0)
    await panel.getByRole('button', { name: probe, exact: true }).click()
    await expect(page.getByRole('tab', { name: new RegExp(probe) })).toBeVisible()
    for (const name of ['Visual', 'Source', 'Предпросмотр', 'Пример', 'Показать зависимости документа']) {
      await expect(page.getByRole('button', { name, exact: true })).toBeVisible()
    }
    await expect(page.locator('.type-visual-editor__type-select').first()).toContainText('String')
    await page.getByRole('button', { name: 'Source', exact: true }).click()
    await page.getByRole('button', { name: 'Visual', exact: true }).click()
    await expect(page.locator('.type-visual-editor__workspace')).toBeVisible()
    await vocabs.getByRole('button', { name: 'Справочники (пилот)' }).click()

    await panel.getByRole('tab', { name: 'История', exact: true }).click()
    await expect(panel.getByTestId('module-commit').first()).toHaveAttribute('data-current', 'true')
    await expect(panel.getByTestId('module-commit-create')).toBeVisible()
    const change = panel.getByTestId('module-revision').filter({ hasText: probe })
    await expect(change).toHaveAttribute('data-operation', 'create')
    // Раскрытие коммита показывает его изменения.
    await panel.getByTestId('module-commit-toggle').first().click()
    await expect(panel.getByTestId('module-revision').filter({ hasText: 'Аэропорт' }).first()).toBeVisible()
    // Штатная кнопка панели зависимостей показывает использование модуля.
    await page.getByRole('button', { name: 'Показать зависимости документа' }).click()
    const usage = page.getByRole('region', { name: 'Зависимости документа' }).last()
    await expect(usage).toContainText('pilot-b')
    await usage.getByRole('button', { name: /pilot-a/ }).first().click()
    await expect(usage).toContainText('Табло')
    await expect(usage).toContainText('vocabs-service:airport-catalog')

    // Синтетический документ удаляется из черновика, чтобы прогон был повторяемым.
    const state = await (await request.get(`${BACKEND}/api/v1/modules/vocabs-service/state`)).json() as { documents: Array<{ identity: string, revision: number }> }
    const created = state.documents.find(item => item.identity === probe)
    expect((await request.patch(`${BACKEND}/api/v1/modules/vocabs-service/documents/types/${probe}`, {
      headers: { 'If-Match': `"${created?.revision}"` },
      data: { deleted: true },
    })).status()).toBe(200)
  })

  test('отключение заблокировано ссылками и разрешено после их замены', async ({ page, request }) => {
    // Исходное состояние: подключённый модуль и сохранённые ссылки на его ресурсы (pilot.sh).
    const current = await (await request.get(`${BACKEND}/api/v1/compositions/board`, { headers: { 'X-Endge-Workspace': 'pilot-b' } })).json() as { revision: number }
    expect((await request.patch(`${BACKEND}/api/v1/compositions/board`, {
      headers: { 'X-Endge-Workspace': 'pilot-b', 'If-Match': `"${current.revision}"` },
      data: { source: 'defineComposition({\n  resources: { loadView: resource(\'slot-ui:resource-load\') },\n  runtimes: {\n    directory: composition(\'vocabs-service:airport-catalog\'),\n    table: component(\'airport-table\').withRenderers({ Table: resource(\'slot-ui:compact-table\') }),\n  },\n})', sourceVersion: 1 },
    })).status()).toBe(200)
    await openWorkspace(page, 'pilot-b')
    await expandModules(page)
    const slot = page.getByTestId('catalog-module-row').filter({ hasText: 'Slot UI (пилот)' })
    await slot.click({ button: 'right' })
    await page.getByRole('menuitem', { name: 'Отключить' }).click()
    const dialog = page.getByRole('dialog', { name: /Отключить модуль/ })
    await expect(dialog.getByTestId('disconnect-blocked')).toBeVisible()
    await expect(dialog).toContainText('slot-ui:compact-table')
    await expect(dialog.getByTestId('disconnect-confirm')).toBeDisabled()

    // Замена ссылок в документе через API (ревизия документа), затем повторная проверка.
    const board = await (await request.get(`${BACKEND}/api/v1/compositions/board`, { headers: { 'X-Endge-Workspace': 'pilot-b' } })).json() as { revision: number }
    const updated = await request.patch(`${BACKEND}/api/v1/compositions/board`, {
      headers: { 'X-Endge-Workspace': 'pilot-b', 'If-Match': `"${board.revision}"` },
      data: { source: 'defineComposition({\n  runtimes: { directory: composition(\'vocabs-service:airport-catalog\') },\n})', sourceVersion: 1 },
    })
    expect(updated.status()).toBe(200)
    await dialog.getByRole('button', { name: 'Проверить снова' }).click()
    await expect(dialog.getByTestId('disconnect-blocked')).toHaveCount(0)
    await dialog.getByTestId('disconnect-confirm').click()
    await expect(dialog).toBeHidden()
    await expandModules(page)
    await expect(page.getByTestId('catalog-module-row').filter({ hasText: 'Slot UI (пилот)' })).toHaveAttribute('data-connected', 'false')
  })

  for (const [workspace, visible] of [['pilot-a', true], ['pilot-b', false]] as const) {
    test(`настройки UI ${workspace}: ресурсы только подключённых модулей`, async ({ page }) => {
      await openWorkspace(page, workspace)
      const node = page.getByText(workspace, { exact: true }).first()
      if (!await node.isVisible()) {
        await page.getByText('Рабочие пространства', { exact: true }).first().click()
      }
      await node.click()
      const settings = page.getByRole('tabpanel', { name: `Рабочее пространство: ${workspace}` })
      await settings.getByRole('tab', { name: 'UI', exact: true }).click()
      await settings.getByRole('combobox', { name: 'Table', exact: true }).click()
      const option = page.getByRole('option', { name: /Компактная таблица/ })
      if (visible) {
        await expect(option).toBeVisible()
      }
      else {
        await expect(page.getByRole('option', { name: 'Из корневого адаптера' })).toBeVisible()
        await expect(option).toHaveCount(0)
      }
    })
  }
})
