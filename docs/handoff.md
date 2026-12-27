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

## Versions and setup: settled on 27 Dec 2026

Work continues on the user's Mac (M1 Max, OrbStack) with the latest stable versions and TypeScript 6, upgraded in place on `phase-1` (D36). Follow `docs/setup.md` to set up a machine. Nothing in MongoDB or Langfuse moved with the repo.

Still to bring over from the work PC before access ends: the AgentRouter wrapper (path in `docs/model-router.md`) and the API keys.

## Lessons from Steps 0 and 1

- **Nx terminal UI:** it made `pnpm check` and `pnpm dev` look stuck for minutes on Windows. It is off in `nx.json` (`"tui": {"enabled": false}`). Set `NX_TUI=false` if it comes back.
- **MongoDB driver under Jest:** on Node 22, the driver 7 can't load `os` through a dynamic `import()`, and MongoDB rejects the handshake with "Missing required sub-document 'driver'". `DbModule` passes `runtimeAdapters: { os }`. Removed with the upgrade to Node 26 and driver 8 (D36), where the tests pass without it.
- **MongoDB stored `undefined` as `null`:** the client sets `ignoreUndefined: true`, or the zod schemas reject the read-back.
- **Topology is closed:** if MongoDB was down when the API started, health stayed "down" after it came back. The health check calls `client.connect()` before `ping`.
- **mongodb-memory-server:** its 10 s start timeout failed when suites ran in parallel. Tests use `startTestMongo()` from `@lgw/db/testing` (60 s).
- **LangGraph:** a node can't share its name with a state key, so the step is `split-ideas`, while `stopAfter` still takes `ideas`.
- **Langfuse v4:** the public `GET /api/public/traces` routes are gone. Read a trace with `GET /api/public/v2/observations?traceId=...`. Null trace metadata makes the SDK warn once per span, so never pass null there.
- **podman-compose:** it can't parse `${VAR:?message}` when the message has spaces; use `${VAR:?missing}`.
- **Biome:** it reformats Markdown tables, so `.md` is excluded in `biome.json`. A `biome-ignore` comment on a decorated class goes after the decorators, right above `export class`.
- **PowerShell:** `git commit -F -` with a here-string fails; write the message to a file and use `git commit -F <file>`.

## Next: Step 2, transcripts (C1)

Read "Step 2" in `docs/phase-1-poc.md` and "Getting transcripts" in `docs/workflows.md` first. The transcript comes from the `docker.io/mcp/youtube-transcript` image, an MCP server over stdio that the code starts with the container CLI, kept behind one transcript module. Pull the image once by hand first. Ask the user before adding anything that downloads YouTube videos or captions in bulk.
