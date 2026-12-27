# Local setup

Everything except the model runs in Podman on the user's machine. Ollama runs wherever the user installs it, and a test provider needs only its key in `.env`.

## Work PC

The user has no admin rights on the PC this is built on (D33), so nothing in the setup may need admin. Installed on 18 December 2026:

| Tool | Version | Use |
|---|---|---|
| Node.js | 22.24.0 | Pinned in `engines.node` and `.nvmrc` |
| npm | 10.9.9 | Only for one-off commands such as `npm view` |
| pnpm | 10.33.2 | Pinned as `"packageManager": "pnpm@10.33.2"` |
| Podman | 5.8.2 | All containers |

- **Packages:** every package planned so far accepts Node 22.24.0 (table below). Before adding any other package, check its `engines` (`npm view <package>@<version> engines`). If they don't fit, use the newest older major that does.
- **Nx:** use 23.x (23.3.3 in December 2026). Nx's support table lists Node 22.12 and later for 23.x; it had no row for 24.x yet.
- **Node 22** is in maintenance until its end of life in April 2027. The user should ask IT for a newer version before then.
- **Podman:** on Windows it runs inside WSL2. Step 0 checks that the Podman machine starts, that a container runs, and that `podman compose` has a provider. Fixing any of these may need admin, so if one fails, ask the user.

Planned packages and the Node they need (all fit 22.24.0):

| Needs at least | Packages (versions checked) |
|---|---|
| Node 22.22.1 | lint-staged 17.7 |
| Node 22.15 | @opentelemetry/sdk-node 0.303 |
| Node 22.12 | nestjs-pino 5.3, @commitlint/cli 21.3 |
| Node 22 | yahoo-finance2 4.0, @langfuse/langchain and @langfuse/otel 6.2 |
| Node 20.19 | mongodb 7.10, mongodb-memory-server 12 |
| Node 20.16 on the 20 line, or 22.3 | pdf-parse 2.4 |
| Node 20 | NestJS 11 (not 12, see D34), LangChain 1.x, @langchain/ollama, Playwright and Playwright MCP |

- **ESM-only packages:** Node 22.24 can `require()` an ES module, but Jest on Node 22 cannot (that needs Node 24.9). So a package that the tests load must ship a CommonJS build (a `require` entry in its `exports`). That is why the API uses NestJS 11 and `@nestjs/config` 4, not their ESM-only 12.x (D34).

## Podman

- On Windows, Podman runs inside a WSL2 machine: run `podman machine init` once, then `podman machine start` after each restart.
- Always use full image names (`docker.io/...`). With a short name, Podman asks which registry to use. When there is no terminal to ask in, as when the workflows start a container, it fails with "short-name resolution enforced but cannot prompt without a TTY".
- Publish ports on 127.0.0.1 only (for example `-p 127.0.0.1:11235:11235`), so no service is open to the rest of the network.
- Pin image versions once something works, instead of `latest`.

## Services

| Service | Image | How the code reaches it | Notes |
|---|---|---|---|
| Transcripts | `docker.io/mcp/youtube-transcript` | MCP over stdio. The code starts it for each run with `podman run -i --rm` | Pull it once by hand first, so a run doesn't wait for the download |
| Search | `docker.io/searxng/searxng` | HTTP: `GET /search?q=...&format=json` | Add `json` to `search.formats` in its `settings.yml`, or JSON requests get 403 Forbidden |
| Read pages | `docker.io/unclecode/crawl4ai` | HTTP on port 11235, for example `POST /md` with a URL | Run it with `--shm-size=1g` for its browser. Its Python library can't be used from TypeScript |
| Tracing and evaluations | `infra/langfuse/compose.yaml`, adapted from Langfuse's own `docker-compose.yml` | Web UI and API at `http://localhost:3000` | Six containers (web, worker, ClickHouse, MinIO, Redis, Postgres). We leave out Langfuse's AI gateway, which we don't use (D35). About 3 GB of images (Langfuse 4.101, December 2026). Only ports 3000 and 9090 are published, both on 127.0.0.1. `podman compose` needs docker-compose or podman-compose installed |
| Browser | `mcr.microsoft.com/playwright/mcp` | MCP over stdio. The code starts it when needed with `podman run -i --rm --init` | Headless Chromium only. Saved sessions in `.auth/` are mounted read-only and are off by default (D30) |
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
- `PROBES_ENABLED`, which turns the probe routes on (Phase 1 only).
