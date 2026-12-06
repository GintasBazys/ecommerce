// A route param as one trimmed string. Vue Router types every param as string | string[], so an array
// (only possible for repeatable params) is joined back into a path.
export function routeParamString(value: unknown): string {
    const rawValue = Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").join("/") : value

    return typeof rawValue === "string" ? rawValue.trim() : ""
}
