export type PaginationItem = number | "gap"

// Page numbers to show: always the first and last page and up to one page either side
// of the current one, with "gap" where pages are skipped. 1 … 4 5 6 … 12
export function getPaginationItems(currentPage: number, totalPages: number): PaginationItem[] {
    if (totalPages <= 1) {
        return []
    }

    const pages = new Set<number>([1, totalPages, currentPage - 1, currentPage, currentPage + 1])
    const sortedPages = [...pages].filter((page) => page >= 1 && page <= totalPages).sort((a, b) => a - b)
    const items: PaginationItem[] = []

    for (const page of sortedPages) {
        const previous = items.at(-1)

        if (typeof previous === "number" && page - previous === 2) {
            items.push(previous + 1)
        } else if (typeof previous === "number" && page - previous > 2) {
            items.push("gap")
        }

        items.push(page)
    }

    return items
}
