# Changesets

For a change that should appear in the release notes, run `pnpm exec changeset`, select `@ecommerce/storefront` or `@ecommerce/backend`, choose a patch, minor, or major version bump, and describe the change. Commit the generated Markdown file with the pull request.

After changesets reach `master`, the release workflow opens or updates a version pull request. Merging it updates the application version, changelog, and lockfile, and creates a Git tag such as `v1.0.1` on the merged commit. The application is private; the workflow does not publish to npm or create a GitHub release.

Merging the version pull request is also what deploys to Hetzner: the tag workflow calls the deploy workflow with the merged commit. Ordinary pushes to `master` only run the version workflow.
