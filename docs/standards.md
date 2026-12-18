# Standards

How code in this repo is organised. Taken from the user's health-review-system repo, mainly its standards document (`design-v2/Implementation/implementation-preferences.md`), and adapted to this project. Where that repo's code has drifted from its own document (Mongoose, class-validator, ESLint and Prettier next to Biome), this repo follows the document.

## Workspace

- Nx monorepo with pnpm. Apps live in `apps/` and libraries in `libs/`. Commit `pnpm-lock.yaml`.
- Every library has one entry point, `src/index.ts`, with the code in `src/lib/`. Import a library through its path alias, never by a relative path into another project.
- Path aliases in `tsconfig.base.json` start with `@lgw/`, for example `@lgw/capabilities/transcript`.
- Create projects with the Nx generators (`@nx/nest` for the API and NestJS libraries), then delete the ESLint and Prettier files they add. Biome is the only linter and formatter.
- Dependencies point one way: apps → workflows → capabilities → shared.
- Pin major versions; let pnpm take minor and patch updates.

## Biome

Use Biome 2. Start from health-review-system's settings, converted with `biome migrate`: 2-space indent, single quotes, semicolons, `es5` trailing commas, line width 100, imports organised. Two changes:

- `suspicious.noConsole` is an error. Log with pino instead.
- An override turns off `style.useImportType` for `apps/**` and `libs/**`. NestJS dependency injection needs the runtime imports that `import type` removes.

Biome 2 no longer has the `--apply` flag; use `biome check --write`.

## Git

- husky runs lint-staged before each commit: `biome check --write --no-errors-on-unmatched` on the staged files.
- commitlint enforces Conventional Commits with these types: feat, fix, docs, style, refactor, test, chore, ci, perf, build, revert.

## NestJS

- One folder per feature module: `<feature>/<feature>.module.ts`, with `controllers/`, `services/` and `dtos/` folders.
- Global prefix `api/v1`. In Phase 1 the API has no login, so it listens on 127.0.0.1 only, on port 3001 (Langfuse uses 3000).
- Check environment variables at startup with Joi (`ConfigModule.forRoot({ validationSchema })`), so the app stops at once if a value is missing. Secrets never get default values.
- Validate request bodies with zod schemas, through a small zod validation pipe of our own. In December 2026, nestjs-zod's supported range stopped at NestJS 11.
- One global exception filter returns every error in the same shape: `statusCode`, `error`, `message`, an optional `code` (such as `RUN_IN_PROGRESS`), `timestamp`, `path` and `correlationId`. Stack traces go to the log, never into the response.
- Log with pino through nestjs-pino. Pass structured objects, not interpolated strings. Use the levels error, warn, info and debug. Redact authorization headers, cookies and API keys.
- Every request and every workflow run carries a correlation ID.
- Calls to other services (SearXNG, Crawl4AI, Langfuse) go through one resilient HTTP client, which retries with exponential backoff on 408, 429 and 5xx responses.

## Data

- Use the native MongoDB driver, not Mongoose.
- zod schemas in `libs/shared/types` define every document, and the TypeScript types are inferred from them. MongoDB's JSON Schema validators can be added later as a second check.
- IDs are UUID v4 strings from Node's `crypto.randomUUID()`. Caches use natural keys instead: a video ID, a URL hash, or a symbol and a date.
- Dates are stored as `Date` objects, not strings.
- Embed small arrays with a known limit; keep unbounded lists in their own collection.
- History is append-only (see `CLAUDE.md`).

## Tests

- Jest. Unit tests sit next to the code as `<name>.spec.ts`.
- `@nestjs/testing` for tests that need dependency injection, supertest for the API, and mongodb-memory-server for database tests.
- Tests never call real outside services; they use recorded responses. Live checks against real services are the probe endpoints in `docs/phase-1-poc.md`.

## File names

| Kind | Name | Example |
|---|---|---|
| Module, controller, service | `<name>.module.ts`, `<name>.controller.ts`, `<name>.service.ts` | `runs.controller.ts` |
| Client for an outside service | `<name>.client.ts` | `searxng.client.ts` |
| Model-router backend | `<name>.backend.ts` | `langchain.backend.ts` |
| zod schema | `<name>.schema.ts` | `opportunity.schema.ts` |
| LangGraph graph, node, state | `<name>.graph.ts`, `<name>.node.ts`, `<name>.state.ts` | `split-ideas.node.ts` |
| Tool given to a model | `<name>.tool.ts` | `read-page.tool.ts` |
| Prompt | `<name>.prompt.ts` | `split-ideas.prompt.ts` |
| Constants | `<name>.constants.ts` | `nse-feeds.constants.ts` |
| Test | `<name>.spec.ts` | `quote-check.spec.ts` |
| Barrel | `index.ts` | every library |

## Not taken for now

- Camunda: LangGraph runs the workflows here (D9).
- Redis and WebSockets: nothing needs them yet.
- The React conventions (Zustand, React Query, Tailwind): adopt them when the UI arrives.
