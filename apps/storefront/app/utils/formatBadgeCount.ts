// A count for a small badge: numbers past 99 show as "99+".
export function formatBadgeCount(count: number): string {
    return count > 99 ? "99+" : String(count)
}
