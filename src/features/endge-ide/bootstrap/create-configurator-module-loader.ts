import * as core from '@endge/core'
import * as uiVue from '@endge/ui-vue'
import * as endgeUtils from '@endge/utils'
import * as raph from '@raphy-js/raph'
import * as vue from 'vue'
import * as vueI18n from 'vue-i18n'
import * as router from 'vue-router'
import { ServiceBackendModulesHttpAdapter } from '@/features/endge-ide/adapters/backend/ServiceBackendModulesHttp_Adapter'

// Legacy module(identity, version) references load exact catalog versions; shared
// module resources load only the implementation published for the connected module.
export function createConfiguratorModuleLoader(backendURL: string) {
  const host = async () => ({
    core,
    uiVue,
    vue,
    timeline: await uiVue.loadVueModuleTimeline(),
    endgeUtils,
    raph,
    vueI18n,
    router,
  })
  return uiVue.createVueSharedResourceLoader({
    backendURL,
    host,
    workspace: () => core.Endge.workspace.isLoaded ? core.Endge.workspace.current.identity : null,
    fallback: new ServiceBackendModulesHttpAdapter(backendURL).loader(host),
  })
}
