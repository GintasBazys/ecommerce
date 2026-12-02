---
name: project-code-comments
description: Guides writing and maintaining code comments and documentation. Use when adding, modifying, or reviewing comments in project code.
---

# Code comments

- Prefer clear names and straightforward code; do not restate what the code plainly does.
- Explain non-obvious intent, constraints, tradeoffs, or workarounds, especially when they affect correctness or integration behavior.
- Keep comments concise, accurate, and close to the code they describe. Update or remove stale comments when behavior changes.
- Document public contracts and important edge cases when they are not clear from types or usage. Avoid speculative claims, commented-out code, and TODOs without actionable context.

## Useful project examples

- For regional or cart logic, explain an otherwise surprising invariant or recovery decision, such as why a request must wait for regional readiness; do not narrate assignments to the region store.
- For Medusa or Nuxt integration workarounds, document the specific upstream or framework constraint and the observable behavior being preserved. Update the explanation if the workaround changes.
- For security-sensitive code, describe the boundary or reason for a check without including credentials, customer information, or internal payloads. Treat comments as public source material.
- If a behavior is complex enough to need a long explanation, first consider whether clearer naming or a focused helper would communicate it better. Do not add a comment merely to satisfy a checklist.
