# Local setup

Everything except the model runs in containers on the user's machine. Ollama runs wherever the user installs it, and a test provider needs only its key in `.env`.

## Tools

The same on macOS and Windows:

| Tool | Version | Notes |
|---|---|---|
| Node.js | 26.15.1 | Pinned in `engines.node` and `.nvmrc`. Install it with fnm, which reads `.nvmrc` |
| pnpm | 12.31.0 | Pinned in `packageManager`. Install it with `npm install -g pnpm@12.31.0`; Node no longer includes Corepack |
| Docker or Podman | any recent version | With a working `docker compose` or `podman compose` |

On a Mac:

1. `brew install fnm`, add `eval "$(fnm env --use-on-cd --shell zsh)"` to `~/.zshrc`, and open a new terminal.
2. In the repo: `fnm install`, then `npm install -g pnpm@12.31.0`.
3. Install OrbStack (`brew install orbstack`) and open it once.

On Windows:

1. `winget install Schniz.fnm`, add `fnm env --use-on-cd --shell powershell | Out-String | Invoke-Expression` to the PowerShell profile, and open a new terminal.
2. In the repo: `fnm install`, then `npm install -g pnpm@12.31.0`.
3. Install Docker Desktop or Podman. Both run inside WSL2.

Then, on either one:

1. `pnpm install`
2. Copy `.env.example` to `.env` and set `MONGODB_URI=mongodb://127.0.0.1:27017`.
3. `pnpm infra:up`
4. `pnpm langfuse:env` once, then `pnpm langfuse:up`.
5. `pnpm check`, then `pnpm dev`.

The setup was last run on a Mac (27 Dec 2026). These versions have not been tried on Windows yet.

- **Before adding a package:** check that its `engines` accept Node 26 (`npm view <package>@<version> engines`).
- **TypeScript stays on 6.0** until Nx and ts-jest accept 7 (D36).
- **ESM-only packages**, such as NestJS 12, load in Jest only with `--experimental-vm-modules`. `nx.json` sets it for every `test` target. To run Jest without Nx, set `NODE_OPTIONS=--experimental-vm-modules` yourself.
- **Install scripts:** pnpm 12 fails the install when a package has an install script that nobody has allowed or refused. Decide each one under `allowBuilds` in `pnpm-workspace.yaml`.

## Containers

- `CONTAINER_CLI` (`docker` or `podman`) in `.env` picks the tool. Left empty, `pnpm infra:up` and `pnpm langfuse:up` use the first one that works, Docker first.
- With Podman on Windows or a Mac, run `podman machine init` once, then `podman machine start` after each restart.
- Always use full image names (`docker.io/...`). With a short name, Podman asks which registry to use. When there is no terminal to ask in, as when the workflows start a container, it fails with "short-name resolution enforced but cannot prompt without a TTY".
- Publish ports on 127.0.0.1 only (for example `-p 127.0.0.1:11235:11235`), so no service is open to the rest of the network.
- Pin image versions once something works, instead of `latest`.

## Services

| Service | Image | How the code reaches it | Notes |
|---|---|---|---|
| Transcripts | `docker.io/mcp/youtube-transcript` | MCP over stdio. The code starts it for each run with `docker run -i --rm` (or `podman`) | Pull it once by hand first, so a run doesn't wait for the download |
| Search | `docker.io/searxng/searxng` | HTTP: `GET /search?q=...&format=json` | Add `json` to `search.formats` in its `settings.yml`, or JSON requests get 403 Forbidden |
| Read pages | `docker.io/unclecode/crawl4ai` | HTTP on port 11235, for example `POST /md` with a URL | Run it with `--shm-size=1g` for its browser. Its Python library can't be used from TypeScript |
| Tracing and evaluations | `infra/langfuse/compose.yaml`, adapted from Langfuse's own `docker-compose.yml` | Web UI and API at `http://localhost:3000` | Six containers (web, worker, ClickHouse, MinIO, Redis, Postgres). We leave out Langfuse's AI gateway, which we don't use (D35). About 3 GB of images (Langfuse 4.101, December 2026). Only ports 3000 and 9090 are published, both on 127.0.0.1. `podman compose` needs docker-compose or podman-compose installed |
| Browser | `mcr.microsoft.com/playwright/mcp` | MCP over stdio. The code starts it when needed with `docker run -i --rm --init` (or `podman`) | Headless Chromium only. Saved sessions in `.auth/` are mounted read-only and are off by default (D30) |
| Storage | `docker.io/library/mongo` | The native MongoDB driver | No Mongoose (D29) |
| Models | Ollama | HTTP on port 11434 | Or a test provider, chosen in `.env` |

MongoDB, SearXNG and Crawl4AI run from `infra/compose.yaml` in this repo (`pnpm infra:up`). Langfuse runs from its own compose file, `infra/langfuse/compose.yaml` (`pnpm langfuse:up` and `pnpm langfuse:down`). That file takes its secrets from `infra/langfuse/.env`, which git ignores; the names are in `infra/langfuse/.env.example`. On a new machine, run `pnpm langfuse:env` once before the first `pnpm langfuse:up`. It writes random secrets there and adds the matching `LANGFUSE_*` keys to `.env`, and it never overwrites an existing file. On first start, `LANGFUSE_INIT_*` creates the project, its API keys and one login, so no keys need to be made in the UI. The code starts the transcript and browser containers itself, only when a step needs them. The API listens on `127.0.0.1:3001`.

## .env

Only the names belong in the repo, in `.env.example`. The values stay in `.env`, which git ignores.

- `LLM_PROFILE`, which picks the model router's active profile (`docs/model-router.md`). Profiles hold the models; `.env` holds only keys and URLs.
- `OLLAMA_BASE_URL`, for the `langchain` backend's Ollama models.
- `AGENTROUTER_API_KEY` and `AGENTROUTER_BASE_URL`, for the user's wrapper.
- The API key of any other provider that a profile uses through the `langchain` backend.
- `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY` and `LANGFUSE_BASE_URL` (`http://localhost:3000` for the self-hosted Langfuse). The keys are the `LANGFUSE_INIT_PROJECT_*` values from `infra/langfuse/.env`. With both keys empty, the API runs without tracing.
- `CRAWL4AI_API_TOKEN`, shared by Crawl4AI and the code.
- The URLs of SearXNG, Crawl4AI, MongoDB and Ollama.
- `CONTAINER_CLI`, which picks Docker or Podman (see "Containers").
- `PROBES_ENABLED`, which turns the probe routes on (Phase 1 only).
