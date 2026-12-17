// An in-page anchor listed in the side rail of an info page.
export type InfoPageSection = {
    id: string
    label: string
}

export type InfoQuestion = {
    question: string
    answer: string
}

// Copy for a help or policy page, read by both the page (meta tags, breadcrumb structured data) and the island
// or template that renders it (heading, breadcrumbs, intro), so the two cannot drift apart (useInfoPage).
export type InfoPageContent = {
    // Route path, e.g. "/shipping".
    path: string
    // Visible h1.
    title: string
    // Shorter title for the browser tab and search results.
    metaTitle: string
    description: string
    breadcrumbLabel: string
    intro: string
}
