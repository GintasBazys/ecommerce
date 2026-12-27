declare module "#app" {
    interface PageMeta {
        // True on a page that must not load the cart by itself (plugins/init-app.ts).
        skipCartLoad?: boolean
    }
}

export {}
