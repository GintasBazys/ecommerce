// Banner links are either storefront paths, which follow the shopper's locale, or absolute URLs left untouched.
export function resolveBannerLink(link: string, localizedPath: (path: string) => string): string {
    return /^https?:\/\//i.test(link) ? link : localizedPath(link)
}
