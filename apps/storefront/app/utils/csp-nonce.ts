type ResolvedTag = {
    tag: string
    props: Record<string, string>
}

function needsNonce({ tag, props }: ResolvedTag): boolean {
    if (tag === "script") {
        return true
    }

    return tag === "link" && (props.rel === "modulepreload" || (props.rel === "preload" && props.as === "script"))
}

// Sets the CSP nonce on the head's scripts and script preloads (see app/plugins/csp-nonce.server.ts).
export function addCspNonce(tags: ResolvedTag[], nonce: string): void {
    for (const tag of tags) {
        if (needsNonce(tag)) {
            tag.props.nonce = nonce
        }
    }
}
