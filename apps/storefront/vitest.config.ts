import { realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

import { defineVitestProject } from '@nuxt/test-utils/config'
import { defineConfig } from 'vitest/config'

const publicAssetStubPlugin = {
    name: 'test-public-asset-stub',
    enforce: 'pre' as const,
    resolveId(id: string) {
        if (id.startsWith('virtual:public?')) {
            return id
        }

        return undefined
    },
    load(id: string) {
        if (id.startsWith('virtual:public?')) {
            return 'export default ""'
        }

        return undefined
    },
}

const nuxtTestInternalsPlugin = {
    name: 'test-nuxt-internals',
    enforce: 'pre' as const,
    resolveId(id: string) {
        const aliases: Record<string, string> = {
            '#app/components/utils': './test/mocks/nuxt-component-utils.ts',
            '#app/components/injections': './test/mocks/nuxt-component-injections.ts',
            '#app/components/route-provider': './test/mocks/nuxt-route-provider.ts',
        }
        const replacement = aliases[id]
        return replacement ? fileURLToPath(new URL(replacement, import.meta.url)) : undefined
    },
}

// h3 and unhead are Nuxt's own dependencies, not the storefront's, so unit tests that run real h3 code
// (the order-access session) or unhead resolve them the way Nuxt does.
const nuxtRequire = createRequire(realpathSync(fileURLToPath(new URL('./node_modules/nuxt/package.json', import.meta.url))))
const h3Entry = nuxtRequire.resolve('h3')
// The head renderer Nuxt uses, for tests that check what the server renders into the head.
const unheadServerEntry = nuxtRequire.resolve('@unhead/vue/server')

const nuxtTestAliases = [
    {
        find: /^h3$/,
        replacement: h3Entry,
    },
    {
        find: /^@unhead\/vue\/server$/,
        replacement: unheadServerEntry,
    },
    {
        find: /^~~\/(.*)$/,
        replacement: fileURLToPath(new URL('./$1', import.meta.url)),
    },
    {
        find: /^~\/(.*)$/,
        replacement: fileURLToPath(new URL('./app/$1', import.meta.url)),
    },
    {
        find: /^@\/(.*)$/,
        replacement: fileURLToPath(new URL('./app/$1', import.meta.url)),
    },
    {
        find: /^#server\/(.*)$/,
        replacement: fileURLToPath(new URL('./server/$1', import.meta.url)),
    },
    {
        find: /^#app\/composables\/.+$/,
        replacement: fileURLToPath(new URL('./node_modules/nuxt/dist/app/composables/index.js', import.meta.url)),
    },
    {
        find: '#app/nuxt',
        replacement: fileURLToPath(new URL('./node_modules/nuxt/dist/app/nuxt.js', import.meta.url)),
    },
    {
        find: '#app/config',
        replacement: fileURLToPath(new URL('./node_modules/nuxt/dist/app/config.js', import.meta.url)),
    },
    {
        find: '#app/components/utils',
        replacement: fileURLToPath(new URL('./test/mocks/nuxt-component-utils.ts', import.meta.url)),
    },
    {
        find: '#app/components/injections',
        replacement: fileURLToPath(new URL('./test/mocks/nuxt-component-injections.ts', import.meta.url)),
    },
    {
        find: '#app/components/route-provider',
        replacement: fileURLToPath(new URL('./test/mocks/nuxt-route-provider.ts', import.meta.url)),
    },
    {
        find: '#app',
        replacement: fileURLToPath(new URL('./node_modules/nuxt/dist/app/index.js', import.meta.url)),
    },
]

export default defineConfig({
    plugins: [publicAssetStubPlugin],
    test: {
        clearMocks: true,
        restoreMocks: true,
        unstubGlobals: true,
        projects: [
            {
                resolve: {
                    alias: nuxtTestAliases,
                },
                test: {
                    name: 'unit',
                    include: ['test/unit/**/*.{test,spec}.ts'],
                    environment: 'node',
                    setupFiles: ['test/setup.ts', 'test/setup-unit.ts'],
                    clearMocks: true,
                    restoreMocks: true,
                    unstubGlobals: true,
                },
            },
            await defineVitestProject({
                plugins: [publicAssetStubPlugin, nuxtTestInternalsPlugin],
                test: {
                    name: 'nuxt',
                    include: ['test/nuxt/**/*.{test,spec}.ts'],
                    environment: 'nuxt',
                    setupFiles: ['test/setup.ts'],
                    clearMocks: true,
                    restoreMocks: true,
                    unstubGlobals: true,
                    environmentOptions: {
                        nuxt: {
                            domEnvironment: 'happy-dom',
                        },
                    },
                },
            }),
        ],
    },
})
