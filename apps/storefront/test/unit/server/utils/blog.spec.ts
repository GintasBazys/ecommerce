import { describe, expect, it } from 'vitest'

import { addHeadingAnchors, normalizeBlogPost, normalizeBlogPostSummary, sanitizeBlogHtml, slugifyHeading } from '../../../../server/utils/blog'

const category = { id: 'bc_1', name: 'Style guides', slug: 'style-guides', description: null, postCount: 2, sharedAcrossLocales: false }
const categoryMap = new Map([[category.id, category]])

describe('blog normalizer', () => {
    it('slugifies headings, including Lithuanian letters', () => {
        expect(slugifyHeading('Šventinių dovanų gidas!')).toBe('sventiniu-dovanu-gidas')
        expect(slugifyHeading('  --  ')).toBe('')
    })

    it('gives every h2 a unique id, keeps an author-set id and builds the table of contents', () => {
        const { html, toc } = addHeadingAnchors(
            '<h2>Dry flat</h2><p>x</p><h2 class="a">Dry <em>flat</em></h2><h2 id="custom">Own id</h2><h3>Not listed</h3><h2> </h2>'
        )

        expect(toc).toEqual([
            { id: 'dry-flat', text: 'Dry flat' },
            { id: 'dry-flat-2', text: 'Dry flat' },
            { id: 'custom', text: 'Own id' },
        ])
        expect(html).toContain('<h2 id="dry-flat">Dry flat</h2>')
        expect(html).toContain('<h2 class="a" id="dry-flat-2">Dry <em>flat</em></h2>')
        expect(html).toContain('<h2 id="custom">Own id</h2>')
        expect(html).toContain('<h3>Not listed</h3>')
    })

    it('maps the byline, reading time and category of a list item', () => {
        const summary = normalizeBlogPostSummary(
            {
                id: 'bp_1',
                slug: 'how-to-layer',
                title: ' How to layer ',
                author_name: 'Style desk',
                reading_minutes: 4,
                word_count: 812,
                category_id: 'bc_1',
                published_at: '2026-12-01T09:00:00Z',
            },
            categoryMap
        )

        expect(summary).toMatchObject({
            title: 'How to layer',
            author: 'Style desk',
            readingMinutes: 4,
            wordCount: 812,
            category,
            publishedAt: '2026-12-01T09:00:00.000Z',
        })
    })

    it('falls back to a one-minute read and no category when data is missing', () => {
        const summary = normalizeBlogPostSummary({ id: 'bp_2', slug: 'x', category_id: 'bc_missing' }, categoryMap)

        expect(summary).toMatchObject({ readingMinutes: 1, wordCount: 0, author: null, category: null, title: 'Untitled article' })
        expect(normalizeBlogPostSummary({ id: 'bp_3' }, categoryMap)).toBeNull()
    })

    it('sanitizes the article body before adding heading anchors', () => {
        const post = normalizeBlogPost({ id: 'bp_4', slug: 'y', content_html: '<h2 onclick="x()">Hi</h2><script>alert(1)</script>' }, categoryMap)

        expect(post?.html).toBe('<h2 id="hi">Hi</h2>')
        expect(post?.toc).toEqual([{ id: 'hi', text: 'Hi' }])
    })
})

describe('sanitizeBlogHtml', () => {
    it('strips event handlers, inline styles and javascript links from tags', () => {
        expect(sanitizeBlogHtml('<a href="javascript:alert(1)" onclick="go()" style="color:red">x</a><script>bad()</script>')).toBe('<a>x</a>')
    })

    it('leaves article text that only looks like an attribute alone', () => {
        const html = '<p>Set style = bold, go online=yes, or write &lt;a onclick="go()"&gt;.</p>'
        expect(sanitizeBlogHtml(html)).toBe(html)
    })
})
