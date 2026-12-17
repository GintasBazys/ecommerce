<script setup lang="ts">
import type { BlogPostSummary, BlogPostsResponse } from "~~/shared/blog"

import BlogMeta from "~/components/Blog/BlogMeta.vue"
import BlogPostRow from "~/components/Blog/BlogPostRow.vue"
import BlogThumbnail from "~/components/Blog/BlogThumbnail.vue"
import SectionHeading from "~/components/Shared/SectionHeading.vue"
import { useMedusaLocale } from "~/composables/shared/useMedusaLocale"
import { BLOG_PATH, blogPostPath } from "~~/shared/blog"

// Newest four posts: one image tile and three compact rows, about as tall as a product rail.
// Renders nothing when there are no posts or the blog is unavailable.
const POST_COUNT = 4

const locale = useMedusaLocale()
const { data } = await useFetch<BlogPostsResponse>("/api/blog/posts", {
    key: `home-blog-posts-${locale}`,
    query: { limit: POST_COUNT, locale },
    default: () => ({ posts: [], count: 0, limit: POST_COUNT, offset: 0 })
})

const posts = computed<BlogPostSummary[]>(() => data.value?.posts ?? [])
const leadPost = computed<BlogPostSummary | null>(() => posts.value[0] ?? null)
const otherPosts = computed<BlogPostSummary[]>(() => posts.value.slice(1, POST_COUNT))
const leadHref = computed<string>(() => (leadPost.value ? blogPostPath(leadPost.value.slug) : ""))
</script>

<template>
    <section v-if="leadPost" class="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8" aria-labelledby="home-blog-heading">
        <SectionHeading id="home-blog-heading" :title="$t('blog.fromTheBlog')" :link-to="BLOG_PATH" :link-label="$t('blog.allArticles')" />

        <div class="grid gap-6 lg:grid-cols-2 lg:gap-8">
            <article class="group relative isolate overflow-hidden rounded-2xl bg-slate-900">
                <div class="aspect-16/10 lg:aspect-auto lg:h-full lg:min-h-80">
                    <BlogThumbnail
                        :src="leadPost.thumbnail"
                        :alt="leadPost.title"
                        decorative
                        :label="leadPost.category?.name"
                        sizes="xs:100vw lg:600px"
                        :width="1200"
                        :height="750"
                    />
                </div>
                <div
                    class="absolute inset-x-0 bottom-0 grid gap-2 bg-linear-to-t from-slate-950/85 via-slate-950/55 to-transparent p-5 pt-16 sm:p-6 sm:pt-20"
                >
                    <p v-if="leadPost.category" class="ui-eyebrow text-accent-200">
                        {{ leadPost.category.name }}
                    </p>
                    <h3 class="text-xl leading-tight font-bold text-balance text-white sm:text-2xl">
                        <NuxtLinkLocale
                            :to="leadHref"
                            class="after:absolute after:inset-0 group-hover:underline focus-visible:outline-hidden after:focus-visible:rounded-2xl after:focus-visible:ring-2 after:focus-visible:ring-focus"
                        >
                            {{ leadPost.title }}
                        </NuxtLinkLocale>
                    </h3>
                    <BlogMeta :published-at="leadPost.publishedAt" :reading-minutes="leadPost.readingMinutes" tone="inverse" />
                </div>
            </article>

            <ul v-if="otherPosts.length" class="grid content-start divide-y divide-slate-200" role="list">
                <li v-for="post in otherPosts" :key="post.id" class="py-4 first:pt-0 last:pb-0">
                    <BlogPostRow :article="post" />
                </li>
            </ul>
        </div>
    </section>
</template>
