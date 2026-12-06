const ENTITIES: Record<string, string> = {
    "&nbsp;": " ",
    "&amp;": "&",
    "&lt;": "<",
    "&gt;": ">",
    "&quot;": '"',
    "&#39;": "'"
}

// Turns copy that may contain HTML (product descriptions, blog headings) into a single line of plain text.
// The result is rendered as text, so decoding these entities cannot inject markup.
export function toPlainText(value: string | null | undefined): string {
    return (value ?? "")
        .replace(/<[^>]*>/g, " ")
        .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity] ?? entity)
        .replace(/\s+/g, " ")
        .trim()
}
