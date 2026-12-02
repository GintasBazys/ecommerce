# Changesets

For a change that should appear in the release notes, run `pnpm exec changeset`, select `nuxt-app`, choose a patch, minor, or major version bump, and describe the change. Commit the generated Markdown file with the pull request.

After changesets reach `master`, the release workflow opens or updates a version pull request. Merging it updates the application version, changelog, and lockfile. The application is private; the workflow does not publish to npm or create a GitHub release.
