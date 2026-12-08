# Hetzner deployment

The production setup for Hetzner (one Cloud server running the storefront, Medusa, Postgres, Redis and Caddy, with backups to a Storage Box) lives in [`deploy/hetzner/`](../../../../deploy/hetzner/README.md) at the repository root, together with the GitHub Actions workflow that builds and deploys it (`.github/workflows/deploy.yml`).
