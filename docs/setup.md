# Local setup

Everything except the model runs in Podman on the user's machine. Ollama runs wherever the user installs it, and a test provider needs only its key in `.env`.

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
| Tracing and evaluations | Langfuse's own `docker-compose.yml` | Web UI and API at `http://localhost:3000` | Seven containers (web, worker, AI gateway, ClickHouse, MinIO, Redis, Postgres), about 1 GB of images. `podman compose` needs docker-compose or podman-compose installed |
| Browser | `mcr.microsoft.com/playwright/mcp` | MCP over stdio. The code starts it when needed with `podman run -i --rm --init` | Headless Chromium only. Saved sessions in `.auth/` are mounted read-only and are off by default (D30) |
| Storage | `docker.io/library/mongo` | The native MongoDB driver | No Mongoose (D29) |
| Models | Ollama | HTTP on port 11434 | Or a test provider, chosen in `.env` |

MongoDB, SearXNG and Crawl4AI run from `infra/compose.yaml` in this repo (`pnpm infra:up`). Langfuse runs from its own compose file. The code starts the transcript and browser containers itself, only when a step needs them. The API listens on `127.0.0.1:3001`.

## .env

Only the names belong in the repo, in `.env.example`. The values stay in `.env`, which git ignores.

- `LLM_PROFILE`, which picks the model router's active profile (`docs/model-router.md`). Profiles hold the models; `.env` holds only keys and URLs.
- `OLLAMA_BASE_URL`, for the `langchain` backend's Ollama models.
- `AGENTROUTER_API_KEY` and `AGENTROUTER_BASE_URL`, for the user's wrapper.
- The API key of any other provider that a profile uses through the `langchain` backend.
- `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY` and `LANGFUSE_BASE_URL` (`http://localhost:3000` for the self-hosted Langfuse). Create the keys in the Langfuse UI.
- `CRAWL4AI_API_TOKEN`, shared by Crawl4AI and the code.
- The URLs of SearXNG, Crawl4AI, MongoDB and Ollama.
- `PROBES_ENABLED`, which turns the probe routes on (Phase 1 only).
