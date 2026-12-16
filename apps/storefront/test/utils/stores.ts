import { vi } from 'vitest'
import { computed, ref } from 'vue'

type SetupStoreFactory<TStore> = () => TStore

type AutoImportMap = Record<string, unknown>

export async function createSetupStore<TStore>(moduleLoader: () => Promise<Record<string, unknown>>, exportName: string, autoImports: AutoImportMap = {}): Promise<TStore> {
    vi.resetModules()
    vi.stubGlobal('defineStore', (_id: string, setup: SetupStoreFactory<TStore>) => setup)
    vi.stubGlobal('ref', ref)
    vi.stubGlobal('computed', computed)
    // useMedusaLocale reads the i18n locale; stores in these tests run in English unless autoImports says otherwise.
    vi.stubGlobal('useNuxtApp', () => ({ $i18n: { localeProperties: { value: { language: 'en-US' } } } }))

    Object.entries(autoImports).forEach(([name, value]) => {
        vi.stubGlobal(name, value)
    })

    const module = await moduleLoader()
    const useStore = module[exportName] as SetupStoreFactory<TStore>

    return useStore()
}
