import { describe, expect, it } from 'vitest'

import { blogCategoryPath, blogPostPath } from '../../../shared/blog'
import { canonicalizePath, localizePath } from '../../../shared/route-slugs'

describe('blog route slugs', () => {
    it('translates the blog category segment and keeps slugs as they are', () => {
        expect(localizePath('/blog/category/style-guides', 'lt')).toBe('/lt/tinklarastis/kategorija/style-guides')
        expect(localizePath('/blog/category/style-guides?page=2', 'lt')).toBe('/lt/tinklarastis/kategorija/style-guides?page=2')
        expect(localizePath('/blog/category/style-guides', 'en')).toBe('/blog/category/style-guides')
    })

    it('treats any other segment after the blog as a post slug', () => {
        expect(localizePath('/blog/how-to-layer', 'lt')).toBe('/lt/tinklarastis/how-to-layer')
        expect(localizePath('/blog/kategorija', 'lt')).toBe('/lt/tinklarastis/kategorija')
    })

    it('canonicalizes localized blog category paths', () => {
        expect(canonicalizePath('/lt/tinklarastis/kategorija/stiliaus-patarimai')).toBe('/blog/category/stiliaus-patarimai')
        expect(canonicalizePath('/lt/tinklarastis/kaip-skalbti')).toBe('/blog/kaip-skalbti')
    })

    it('localizes the route patterns Nuxt registers for the blog pages', () => {
        expect(localizePath('/blog/category/:slug()', 'lt')).toBe('/lt/tinklarastis/kategorija/:slug()')
        expect(localizePath('/blog/:slug(.*)*', 'lt')).toBe('/lt/tinklarastis/:slug(.*)*')
    })

    it('builds canonical post and category paths that localize to the translated segments', () => {
        expect(blogPostPath('how-to-layer')).toBe('/blog/how-to-layer')
        expect(blogCategoryPath('style-guides')).toBe('/blog/category/style-guides')
        expect(localizePath(blogCategoryPath('stiliaus-patarimai'), 'lt')).toBe('/lt/tinklarastis/kategorija/stiliaus-patarimai')
    })
})
