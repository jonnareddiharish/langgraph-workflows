# Handoff: continuing Phase 1 on another machine

Written on 27 Dec 2026, when work moved from the work PC to another system. It carries what the git history and the other docs don't: how the user wants to work, where the work stopped, and what was learnt on the way. Delete it once work has settled on the new machine.

**For Claude, at the start of the new session:** read this file, then `CLAUDE.md`, `docs/phase-1-poc.md` and `docs/decisions.md` (D33 to D35 especially), before changing anything.

## How the user wants to work

- One step of `docs/phase-1-poc.md` at a time. After each step, stop and summarise what changed and how to test it. The user reviews the changes by hand and tests them before the next step starts.
- Commit only when the user says so, on the `phase-1` branch (never on `main`), as Conventional Commits with the `Co-Authored-By` line.
- Run `pnpm check` before calling a change done, and check the "Pass when" items against the running API, not only in tests.
- Record new design decisions in `docs/decisions.md`; ask before reversing one.
- Answers short and plain. When something needs the user's decision, ask it plainly at the end.

## Where the work stopped

| Step | State | Commit |
|---|---|---|
| 0. Workspace and API skeleton | Passed, 19 Dec 2026 | `e57869e` |
| 1. Trigger, runs and tracing | Passed, 19 Dec 2026 | `b297eb1` |
| 2. Transcript (C1) | Next, not started | |

Both are on `origin/phase-1`. `main` still holds only the initial documents (`e0a4e6b`).

Step 1 left: `POST /api/v1/runs` and `GET /api/v1/runs/:runId`, the workflow 1 graph in `libs/workflows/idea` with five stub steps (`transcript`, `split-ideas`, `quick-check`, `research`, `match-and-save`), one run at a time inside the API, and one Langfuse trace per run, with its ID saved on the run.

## Open question: versions on the new machine

The current versions were chosen only because the work PC has Node 22.24 and no admin rights (D33): Nx 23.3, NestJS 11.2 with `@nestjs/config` 4 (D34), TypeScript 6.0, pnpm 10.33.

The user is considering a fresh start on the latest stable Nx and NestJS. That needs Node 24.9 or later, because NestJS 12 is ESM-only and Jest loads ES modules only from Node 24.9. Before changing anything, find out from the user:

1. Which Node and pnpm the new machine has, and whether they may be upgraded there.
2. Whether work will ever go back to the work PC. If it will, D33 and D34 still hold.
3. Whether to upgrade `phase-1` in place or start again from `main`, carrying over the docs, `infra/` and the code worth keeping.

If the versions change, update D33 and D34 in `docs/decisions.md`, "Work PC" in `docs/setup.md`, and the Step 0 notes in `docs/phase-1-poc.md`. Check each package's `engines` and peer ranges again; for `@langfuse/otel` and OpenTelemetry, see D35.

## Setting up the new machine

1. `git fetch origin`, then `git switch phase-1`.
2. `pnpm install`.
3. Copy `.env.example` to `.env`, and set at least `MONGODB_URI=mongodb://127.0.0.1:27017`.
4. Podman: a machine must be running (`podman machine start`), and `podman compose version` must name a provider (`podman-compose` worked on the work PC).
5. `pnpm infra:up` starts MongoDB.
6. `pnpm langfuse:env` writes random secrets to `infra/langfuse/.env` and the matching `LANGFUSE_*` keys to `.env`. Then `pnpm langfuse:up`. The first start downloads about 3 GB of images. The UI is at http://localhost:3000; log in as `admin@lgw.local` with `LANGFUSE_INIT_USER_PASSWORD` from `infra/langfuse/.env`.
7. `pnpm check`, then `pnpm dev`. The API listens on `http://127.0.0.1:3001/api/v1`.

Nothing in MongoDB or Langfuse moves with the repo. The new machine starts with empty data, which is fine for Phase 1 so far.

## Lessons from Steps 0 and 1

- **Nx terminal UI:** it made `pnpm check` and `pnpm dev` look stuck for minutes on Windows. It is off in `nx.json` (`"tui": {"enabled": false}`). Set `NX_TUI=false` if it comes back.
- **MongoDB driver under Jest:** on Node 22, the driver 7 can't load `os` through a dynamic `import()`, and MongoDB rejects the handshake with "Missing required sub-document 'driver'". `DbModule` passes `runtimeAdapters: { os }`. It may not be needed on Node 24.9 or later, so check before removing it.
- **MongoDB stored `undefined` as `null`:** the client sets `ignoreUndefined: true`, or the zod schemas reject the read-back.
- **Topology is closed:** if MongoDB was down when the API started, health stayed "down" after it came back. The health check calls `client.connect()` before `ping`.
- **mongodb-memory-server:** its 10 s start timeout failed when suites ran in parallel. Tests use `startTestMongo()` from `@lgw/db/testing` (60 s).
- **LangGraph:** a node can't share its name with a state key, so the step is `split-ideas`, while `stopAfter` still takes `ideas`.
- **Langfuse v4:** the public `GET /api/public/traces` routes are gone. Read a trace with `GET /api/public/v2/observations?traceId=...`. Null trace metadata makes the SDK warn once per span, so never pass null there.
- **podman-compose:** it can't parse `${VAR:?message}` when the message has spaces; use `${VAR:?missing}`.
- **Biome:** it reformats Markdown tables, so `.md` is excluded in `biome.json`. A `biome-ignore` comment on a decorated class goes after the decorators, right above `export class`.
- **PowerShell:** `git commit -F -` with a here-string fails; write the message to a file and use `git commit -F <file>`.

## Next: Step 2, transcripts (C1)

Read "Step 2" in `docs/phase-1-poc.md` and "Getting transcripts" in `docs/workflows.md` first. The transcript comes from the `docker.io/mcp/youtube-transcript` image, an MCP server over stdio that the code starts with Podman, kept behind one transcript module. Pull the image once by hand first. Ask the user before adding anything that downloads YouTube videos or captions in bulk.
