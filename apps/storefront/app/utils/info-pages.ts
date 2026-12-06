// Copy for the help and policy pages, read by both the page (meta tags, breadcrumb structured data) and the
// island or template that renders it (heading, breadcrumbs, intro), so the two cannot drift apart.
export type InfoPageContent = {
    // Unlocalized route, e.g. "/shipping".
    path: string
    // Visible h1.
    title: string
    // Shorter title for the browser tab and search results; defaults to the h1.
    metaTitle?: string
    description: string
    breadcrumbLabel: string
    intro: string
}

export const INFO_PAGES = {
    about: {
        path: "/about",
        title: "About Medusa Commerce",
        metaTitle: "About us",
        description: "Medusa Commerce has sold a curated range of everyday products online since 2012, with support from our team in Vilnius.",
        breadcrumbLabel: "About",
        intro: "An online store for carefully chosen everyday products, run by our team in Vilnius."
    },
    contact: {
        path: "/contact",
        title: "Contact us",
        description: "Contact Medusa Commerce customer support by form, email or phone for help with orders, delivery, returns and products.",
        breadcrumbLabel: "Contact",
        intro: "Questions about an order, delivery, a return or a product? Send us a message and we will get back to you."
    },
    faq: {
        path: "/faq",
        title: "Frequently asked questions",
        metaTitle: "FAQ",
        description: "Answers about order processing, delivery times, payment methods, returns and exchanges at Medusa Commerce.",
        breadcrumbLabel: "FAQ",
        intro: "Quick answers about orders, delivery, payment and returns."
    },
    orderStatus: {
        path: "/order-status",
        title: "Track your order",
        description: "Check the delivery and payment status of your Medusa Commerce order with the order ID from your confirmation email.",
        breadcrumbLabel: "Order status",
        intro: "Enter the order ID from your confirmation email to see where your order is."
    },
    privacy: {
        path: "/privacy",
        title: "Privacy Policy",
        description: "How Medusa Commerce collects, uses, shares and protects personal data, and how to exercise your data protection rights.",
        breadcrumbLabel: "Privacy Policy",
        intro: "How Medusa Commerce collects, uses and protects your personal data when you shop with us."
    },
    returns: {
        path: "/returns",
        title: "Returns & Refunds",
        description: "Return eligible items within 30 days of delivery. See conditions, how to start a return, and refund timing.",
        breadcrumbLabel: "Returns",
        intro: "Return eligible items within 30 days of delivery for a refund or exchange."
    },
    shipping: {
        path: "/shipping",
        title: "Payment & Shipping",
        description: "Delivery times, shipping costs, order processing and accepted payment methods at Medusa Commerce.",
        breadcrumbLabel: "Payment & Shipping",
        intro: "Delivery times, shipping costs and the payment methods we accept."
    }
} as const satisfies Record<string, InfoPageContent>
