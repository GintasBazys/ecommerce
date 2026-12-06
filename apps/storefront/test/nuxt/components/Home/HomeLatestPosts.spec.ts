import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { BlogPostSummary } from "~~/shared/blog"

import HomeLatestPosts from "~/components/Home/HomeLatestPosts.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const postsEndpoint = vi.fn()
registerEndpoint("/api/blog/posts", { method: "GET", handler: postsEndpoint })

function post(id: string, title: string, thumbnail: string | null = `/images/blog/${id}.svg`): BlogPostSummary {
    return {
        id,
        title,
        slug: id,
        excerpt: `${title} excerpt`,
        thumbnail,
        publishedAt: "2026-12-01T09:00:00.000Z",
        author: null,
        category: { id: "bc_1", name: "Style guides", slug: "style-guides", description: null, postCount: 4, sharedAcrossLocales: false },
        readingMinutes: 3,
        wordCount: 600,
        createdAt: null,
        updatedAt: null,
        sharedAcrossLocales: false
    }
}

describe("HomeLatestPosts", () => {
    beforeEach(() => postsEndpoint.mockReset())
    afterEach(() => cleanupMountedWrappers())

    it("shows the newest post as a tile and the next three as rows, linking to each article", async () => {
        postsEndpoint.mockReturnValue({
            posts: [post("one", "First"), post("two", "Second", null), post("three", "Third"), post("four", "Fourth")],
            count: 4,
            limit: 4,
            offset: 0
        })

        const wrapper = trackWrapper(await mountSuspended(HomeLatestPosts))

        expect(wrapper.get("#home-blog-heading").text()).toBe("From the blog")
        expect(wrapper.findAll("article")).toHaveLength(4)
        expect(wrapper.findAll("li")).toHaveLength(3)
        expect(wrapper.findAll("a").map((link) => link.attributes("href"))).toEqual(
            expect.arrayContaining(["/blog", "/blog/one", "/blog/two", "/blog/three", "/blog/four"])
        )
        expect(wrapper.text()).toContain("3 min read")
        // A post without an image gets a placeholder instead of a broken image. Its title is the link right
        // beside it, so the placeholder is hidden from screen readers rather than announcing the title twice.
        expect(wrapper.find('[aria-hidden="true"][class*="from-amber-50"]').exists()).toBe(true)
        expect(wrapper.find('[role="img"][aria-label="Second"]').exists()).toBe(false)
    })

    it("renders nothing when there are no posts", async () => {
        postsEndpoint.mockReturnValue({ posts: [], count: 0, limit: 4, offset: 0 })

        const wrapper = trackWrapper(await mountSuspended(HomeLatestPosts))

        expect(wrapper.find("section").exists()).toBe(false)
    })
})
