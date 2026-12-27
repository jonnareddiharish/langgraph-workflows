# Phase 1: proof of concept for workflow 1

Agreed with the user on 18 December 2026 (D28). Paper trading only.

## Goal

Prove, one at a time, every capability that workflow 1 needs, then join them into a small version of workflow 1. A `POST` with a YouTube URL starts a run. The run saves everything to MongoDB and ends with the user's call, Bet, Wait or Skip, which the user records through the API. There is no UI in Phase 1.

Workflows 2 and 3 start only after Phase 1 meets its exit criteria (at the end of this file).

**Out of scope:** the UI, workflows 2 and 3, scheduled runs, alerts, user login, and matching his comments against open positions (none exist until workflow 3).

## Capabilities

Each capability gets its own step, in the order below, and passes its check before the next one starts. Research comes after prices, filings, Screener data and the browser because it uses them as tools.

| ID | Capability | Built with | Step |
|---|---|---|---|
| C1 | Transcript from a YouTube URL | `mcp/youtube-transcript` in a container | 2 |
| C2 | Model router: any backend and model behind one interface | `ModelRouter`, with LangChain's integrations and the user's wrapper as backends | 3 |
| C3 | Split a transcript into ideas, with proven quotes | C1 and C2 | 4 |
| C4 | Web search, and a quick check per idea | SearXNG in a container | 5 |
| C5 | Read pages and check quotes | Crawl4AI in a container | 6 |
| C6 | Prices, and returns against the NIFTY 500 | yahoo-finance2, cached | 7 |
| C7 | Company filings | NSE RSS feeds | 8 |
| C8 | Company financials | Screener Excel exports, imported | 9 |
| C9 | Browser, as the last resort | Playwright MCP in a container | 10 |
| C10 | Research: the five questions, with evidence | an agent with C4 to C9 as tools | 11 |
| C11 | Save opportunities and record the user's call | MongoDB and the API | 12 |
| C12 | Evaluation | Langfuse datasets and experiments | 13 |

## How a run works

```mermaid
flowchart TD
  T["POST /api/v1/runs<br/>with a YouTube URL"] --> A["Get transcript<br/>C1"]
  A --> B["Split into ideas<br/>C2, C3"]
  B --> C["Quick check<br/>C4"]
  C -.->|clear non-starter| X["Dropped, reason saved"]
  C --> D["Research each idea<br/>C5 to C9 as tools"]
  D --> E["Match and save opportunities<br/>C11"]
  E --> F{{"User: Bet, Wait or Skip<br/>recorded through the API"}}
```

- **Trigger:** `POST /api/v1/runs` answers at once with a run ID. The run carries on inside the API process, one run at a time. The graph lives in `libs/workflows/idea`, so a separate worker app can run it later without changes.
- **`stopAfter`:** a run can end after any node (`transcript`, `ideas`, `quick-check`, `research`). This tests each new capability inside the graph before the next one exists.
- **Probes:** `POST /api/v1/probes/<capability>` calls one capability directly and returns its raw result. The probe routes exist only when `PROBES_ENABLED=true`. Keep ready-made requests in `probes.http` at the repo root.
- **Cache:** every transcript, search, page, price and filing is saved once and reused (D31). `refresh: true` on a run fetches again.
- **Tracing:** each run is one Langfuse trace, and the run record keeps its trace ID.

## Code layout

Conventions are in `docs/standards.md`.

```
langgraph-workflows/
├── apps/
│   └── api/                      NestJS API; runs workflow 1 in-process in Phase 1
├── libs/
│   ├── shared/types/             zod schemas and the types inferred from them
│   ├── shared/nestjs-utils/      error filter, logging, resilient HTTP, container MCP helper
│   ├── db/                       MongoDB client, collections, indexes
│   ├── ai/                       model router and its backends, structured output, Langfuse
│   ├── capabilities/
│   │   ├── transcript/           C1
│   │   ├── search/               C4
│   │   ├── reader/               C5
│   │   ├── market-data/          C6
│   │   ├── filings/              C7
│   │   ├── screener-import/      C8
│   │   └── browser/              C9
│   └── workflows/idea/           the LangGraph graph, nodes and prompts
├── infra/                        compose.yaml, searxng/settings.yml
├── data/                         git-ignored: files exported by hand
├── .auth/                        git-ignored: saved browser sessions
└── docs/
```

Each capability library exports one NestJS service and its zod schemas.

## API

| Method and path | Body | Returns |
|---|---|---|
| `POST /api/v1/runs` | `youtubeUrl`; optional `stopAfter`, `refresh` | `202` with `runId`, `videoId` and `status` |
| `GET /api/v1/runs/:runId` | none | status, each step with its times and errors, counts, the Langfuse trace ID |
| `GET /api/v1/opportunities` | optional `?status=awaiting-call` | each opportunity with his words, the result, the suggestion and the main facts |
| `GET /api/v1/opportunities/:id` | none | the full record, with every fact and its source |
| `POST /api/v1/opportunities/:id/decisions` | `decision` (`bet`, `wait` or `skip`); optional `note` | `201` with the new decision |
| `POST /api/v1/imports/screener` | an Excel file exported from Screener | the parsed company and periods |
| `GET /api/v1/health` | none | the app's status and each service's status |
| `POST /api/v1/probes/<capability>` | depends on the capability | the capability's raw result |

Run statuses: `queued`, `running`, then one of `awaiting-call` (the run reached the user's decision), `stopped` (it reached `stopAfter`), `failed` or `interrupted` (the API restarted mid-run). A second `POST` for a video that is already running gets `409` with the code `RUN_IN_PROGRESS`.

## Data

| Collection | One document is | Key | Holds |
|---|---|---|---|
| `runs` | one run of workflow 1 | UUID | status, steps, provider and model, trace ID |
| `videos` | one video | YouTube video ID | title, uploader, presenter, publish time (IST), description, chapters |
| `transcripts` | one video's captions in one language | video ID and language | segments with start times; whether the captions are manual or auto-generated |
| `ideas` | one idea from a video | UUID | kind, his words in Telugu and English, timestamp, stocks, sectors, condition, quick-check result, research result |
| `searches` | one query on one day | query and date | results, and the engines that didn't answer |
| `pages` | one fetch of one URL | UUID, with the URL hash indexed | text, fetch time, source (reader or browser), status (ok, blocked, paywalled, login) |
| `prices` | one symbol on one day | symbol and date | open, high, low, close |
| `filings` | one NSE feed item | feed and link | company, subject, date, link |
| `companyData` | one Screener export | UUID | company, export date, periods and figures |
| `facts` | one fact for one idea | UUID | question (1 to 5), finding, side, quote, page ID or "computed", verified |
| `opportunities` | one opportunity | UUID | stock or sector, mentions, research summary, result, suggestion, status |
| `decisions` | one decision by the user | UUID | opportunity, Bet, Wait or Skip, note, time; append-only |

## Sources and what they allow

| Source | Login | What its terms allow | Phase 1 use |
|---|---|---|---|
| YouTube captions | No | Automated access is restricted | A handful of videos, transcripts cached (D19) |
| SearXNG's search engines | No | SearXNG pauses an engine for a while after a CAPTCHA or an access-denied reply | Record engines that don't answer; keep the query rate low |
| News and company pages | Sometimes | Varies by site | Public pages only. Paywalls and logins are recorded, never bypassed |
| Yahoo Finance prices | No | No official API; the library is unofficial | Daily data only, throttled and cached |
| NSE | No | Its website terms forbid automated data collection; it offers RSS feeds | RSS feeds only |
| BSE | No | Sells its corporate data as paid feeds | Not used in Phase 1 |
| Screener.in | A free account, for exports | Personal, non-commercial viewing; copying is not allowed | Excel files exported by hand, then imported |
| Browser (Playwright MCP) | Saved session, off by default | Depends on the site | Allowlisted sites only |

## Credentials

- API keys (the test provider, Langfuse, Crawl4AI) live only in `.env`. pino redacts them, and they never go into prompts or traces.
- The app stores no site passwords. Where a site needs a login and allows automated use, the user logs in by hand once, and the app reuses the saved session from `.auth/`. When a session expires, the step reports it and the user logs in again.
- The model never sees a credential. Playwright MCP's secrets option is not a substitute: its own docs call it a convenience, not a security boundary.

## Steps

Tick the boxes as you go. A step is done when its "Pass when" holds.

### Step 0: Workspace and API skeleton

**Upgraded on 27 Dec 2026 (D36).** The boxes and findings below record the first build on the work PC. The versions now are Node 26.15.1, pnpm 12, Nx 24, NestJS 12, the MongoDB driver 8 and TypeScript 6.0, and `runtimeAdapters` is gone from `DbModule`. NestJS 12 raises its own 404 only under the global prefix, so `configureApp` rejects every other path to keep the standard error shape.

**Goal:** an empty but complete monorepo that follows `docs/standards.md`.

- [x] Pin what the work PC has (D33): Node 22.24.0 in `package.json` (`engines.node`) and `.nvmrc`, and `"packageManager": "pnpm@10.33.2"`.
- [x] Check Podman: the machine starts (`podman machine list`, `podman machine start`), a container runs (`podman run --rm docker.io/library/hello-world`), and `podman compose version` names a provider. If any of these fails, stop and ask the user. On 18 Dec 2026 there was no machine. On 19 Dec `podman machine init` created `podman-machine-default` (WSL, rootless) without admin, hello-world ran, and `podman-compose` (installed with Python 3.12) is the compose provider.
- [x] Create the Nx workspace with Nx 23 (23.3.3 in December 2026), the newest major that Nx documents as supporting Node 22.
- [x] Before adding any package, check that its `engines` allow the installed Node (`npm view <package>@<version> engines`). If they don't, pick the newest older major whose `engines` do, and note it in the Phase 1 report. Engines alone are not enough: a package can accept Node 22 and still fail under Jest (D34).
- [x] Set up Biome 2, husky, lint-staged and commitlint as `docs/standards.md` describes.
- [x] Generate `apps/api` with the NestJS generator. Add pino logging, the global exception filter, the Joi environment check, the global prefix, the zod pipe and `GET /api/v1/health`.
- [x] Create the libraries `libs/shared/types`, `libs/shared/nestjs-utils` and `libs/db`.
- [x] Add `infra/compose.yaml` with MongoDB, its port bound to 127.0.0.1, plus the scripts `pnpm infra:up` and `pnpm infra:down`.
- [x] Add `.env.example`. Make git ignore `.env`, `.auth/` and `data/`.
- [x] Add `pnpm check`: Biome, then typecheck and tests for every project.
- [x] Confirm two things before going on: the TypeScript version Nx installs keeps `emitDecoratorMetadata` working for NestJS, and the ESM-only packages load from the CommonJS build (Node 22.24 can `require()` ES modules). Findings:
  - TypeScript is pinned to 6.0 (`~6.0.3`). TypeScript 7 is out, but Nx (`^5.8 || ^6`) and ts-jest (`<7`) don't accept it. Decorator metadata works on 6: NestJS injects every service by its constructor type. TypeScript 6 deprecates `moduleResolution: node10`, so every project uses `bundler` with CommonJS output, which also reads each package's `exports`.
  - Plain Node 22.24 can `require()` ES modules, but Jest on Node 22 cannot (it needs Node 24.9). So any package that tests load must ship a CommonJS build. NestJS 12 and `@nestjs/config` 12 are ESM-only, so we use NestJS 11 and `@nestjs/config` 4 (D34). Every other planned package that declares `type: module` (LangGraph, LangChain, `@langchain/mcp-adapters`, `@langfuse/*`, fast-xml-parser) also ships a `require` build.
  - The MongoDB driver 7 loads `os` with a dynamic `import()`, which Jest on Node 22 can't run. The handshake then lacks its client metadata, and MongoDB rejects it with "Missing required sub-document 'driver'". `DbModule` passes `runtimeAdapters: { os }` to avoid it.

**Pass when:** `pnpm check` passes; the health route reports MongoDB's status; a bad request gets the standard error shape; logs are pretty in dev and JSON lines otherwise.

**Status, 19 Dec 2026: passed.** `pnpm check` passes (Biome, then typecheck and tests on 4 projects, 22 tests). `pnpm infra:up` starts MongoDB 8.0 on 127.0.0.1:27017, and the health route reports it `up`. Running against the real MongoDB found one bug, now fixed and tested: when MongoDB was down at the API's startup, the driver kept a closed connection, and health reported "Topology is closed" even after MongoDB came back. The health check now calls `client.connect()` first, which replaces a closed connection.

### Step 1: Trigger, runs and tracing

**Goal:** `POST /api/v1/runs` starts a run of workflow 1, still empty, and you can follow it.

- [x] `apps/api/src/runs`: the two run routes in "API". Accept watch, youtu.be and shorts URLs, and extract the video ID.
- [x] `libs/workflows/idea`: the LangGraph graph with every node as a stub that only logs, plus `stopAfter`.
- [x] Run the graph in the API process, one run at a time. At startup, mark runs left `running` as `interrupted`.
- [x] `libs/ai`: Langfuse tracing. Start OpenTelemetry with `LangfuseSpanProcessor`, use one `CallbackHandler` per run, and flush when the run ends. Run Langfuse from its own compose file with `podman compose`.
- [x] Before installing, check the OpenTelemetry versions against `@langfuse/otel`'s peer ranges. In December 2026 its exporter peers stopped below 0.300, while `@opentelemetry/sdk-node` was at 0.303. Findings:
  - `@opentelemetry/sdk-node` 0.303 needs `@opentelemetry/api` 1.10, outside Langfuse's peer ranges. Tracing therefore registers a `NodeTracerProvider` from `@opentelemetry/sdk-trace-node` 2.12 (deprecated, but inside the ranges) with `LangfuseSpanProcessor` (D35).
  - The graph step is named `split-ideas`, not `ideas`, because a LangGraph node can't share its name with a state key. `stopAfter` still takes `ideas`.
  - Langfuse runs from `infra/langfuse/compose.yaml`, a trimmed copy of its own file (D35): `pnpm langfuse:up`. Its images are about 3 GB, not 1 GB.
  - Langfuse v4 (4.101) has removed the public `GET /api/public/traces` routes. To read a trace from code, use `GET /api/public/v2/observations?traceId=...`.
  - With both Langfuse keys empty, the API runs with tracing off and logs a warning at startup. Tests always run that way.

**Pass when:** `POST` answers `202` in under a second; `GET` shows each stub step with its times; a second `POST` for the same video while it runs gets `409 RUN_IN_PROGRESS`; the run appears as one trace in Langfuse.

**Status, 19 Dec 2026: passed.** `pnpm check` passes. Against the real MongoDB and Langfuse 4.101: `POST` answered `202` in 299 ms (the first request after startup); `GET` showed all five stub steps with their start, end and duration, status `awaiting-call`, and the trace ID; a second `POST` for the same video right after the first got `409 RUN_IN_PROGRESS`; and the run is one trace in Langfuse, `workflow-1-idea`, with a single root and a span for each step. A run with `stopAfter: "ideas"` ended `stopped` after two steps, also as one trace. Found and fixed on the way: null trace metadata made the Langfuse SDK log a warning for every span.

### Step 2: Transcript (C1)

**Goal:** a YouTube URL gives the Telugu transcript with timestamps, plus the video's details.

- [ ] `libs/shared/nestjs-utils`: a helper that starts an MCP server in a container over stdio, with the CLI from `CONTAINER_CLI`, through `@langchain/mcp-adapters`, and closes it after use. The browser step reuses it.
- [ ] `libs/capabilities/transcript`: make the calls listed under "Getting transcripts" in `docs/workflows.md`: languages, the timed transcript in Telugu page by page, and the video info. Parse the chapter times from the description.
- [ ] Save to `videos` and `transcripts`. Serve repeat requests from the cache unless `refresh` is set.
- [ ] Add the probe `POST /api/v1/probes/transcript` and wire the node into the graph.

**Pass when:** the 10 December video (`SfLzykfp_dg`) returns Telugu segments with start times and its chapter list; the caption kind (manual or auto-generated) is saved; a second call starts no container; `5V5QugxC7cs`, which has only a broken English auto-caption track, fails with the code `NO_TELUGU_CAPTIONS`.

### Step 3: Model router (C2)

**Goal:** every model call goes through one router, with two backends that can be switched by config or used side by side. The design is in `docs/model-router.md`.

- [ ] `libs/ai/src/lib/router`: the `ModelBackend` interface, the `ModelRouter` service, the profiles in `model-profiles.ts`, and the startup check of the active profile.
- [ ] Backend `langchain`: `initChatModel` with the provider and model from the profile. Ollama also gets `numCtx` and `OLLAMA_BASE_URL`.
- [ ] Backend `agentrouter`: copy the user's wrapper from `C:\Users\HarishJ\Desktop\repos\nodejs-ai-agents\server\src\lib\agentrouter\` unchanged, except for removing `IDENTITY_HEADERS` (see `docs/model-router.md`). Add its unit tests with recorded responses.
- [ ] The structured-output helper: a zod schema goes in and a validated object comes out, with one retry on failure. The role, backend, provider and model are saved with the result.
- [ ] Add the probe `POST /api/v1/probes/model`: it names the stocks in a sentence and returns them with the role, backend, provider, model and time taken.

**Pass when:**

- The probe passes on two profiles: the user's wrapper, pointed at an endpoint that accepts its calls, and Ollama (a small Gemma 4 model for now).
- Switching between them needs only `LLM_PROFILE`.
- A profile that gives `research` a backend without tool support stops the app at startup with a clear message.
- Langfuse shows the role, backend, provider and model on every call.

### Step 4: Split into ideas (C3)

**Goal:** the transcript becomes ideas whose quotes are proven.

- [ ] Node `split-ideas`: one call per chapter, through the router's `split-ideas` role. Each idea follows "Words" in `docs/workflows.md`: kind, his words in Telugu and English, timestamp, presenter, stocks, sectors, condition, time frame and target.
- [ ] Code checks every Telugu quote against the chapter's text and drops ideas that fail. An idea may list only stocks named in its quote.
- [ ] Save to `ideas`.
- [ ] Create the first Langfuse dataset from `docs/examples/2026-12-10-money-purse.md` (see "Evaluations" in `docs/research.md`).

**Pass when:** `stopAfter: "ideas"` on the 10 December video finds the example's 7 ideas (matched by stock or sector) and its 2 precautions, and every saved quote passes the check.

### Step 5: Web search and quick check (C4)

**Goal:** web search works, and one search per idea drops the clear non-starters.

- [ ] Add SearXNG to `infra/compose.yaml`, with its `settings.yml` in `infra/searxng/`: JSON format on, limiter off for local use.
- [ ] `libs/capabilities/search`: a query goes in; normalised results (title, URL, snippet, engine, date) come out. Cache per query per day, and record the engines that didn't answer.
- [ ] Node `quick-check`: one search per idea. The model for the `quick-check` role marks clear non-starters and gives the snippet as the reason.
- [ ] Add the probe `POST /api/v1/probes/search`.

**Pass when:** five sample queries, in English and with Indian company names, return results; engines that didn't answer are listed; the quick check drops the 2 ideas the example drops (the RVNL–BEL MoU and the Tata Motors PV/US ban) and keeps the other 5.

### Step 6: Read pages (C5)

**Goal:** any public page or filing can be read, stored and quoted with proof.

- [ ] Add Crawl4AI to `infra/compose.yaml`: a pinned version, 1 GB of shared memory, an API token, and its port bound to 127.0.0.1.
- [ ] `libs/capabilities/reader`: a URL goes in; text comes out through Crawl4AI's `/md` endpoint. Store every fetch in `pages`, and reuse a fetch younger than a set age.
- [ ] Quote check: match a quote against a stored page, ignoring case and extra spaces.
- [ ] Try a filing PDF. If Crawl4AI returns no text for it, add `pdf-parse` (already in health-review-system's dependency list) for PDFs.
- [ ] Save paywalled, blocked and login pages as such. Never work around them.
- [ ] Add the probes `POST /api/v1/probes/read` and `POST /api/v1/probes/quote`.

**Pass when:** three news pages and one filing PDF are read to text; a real quote passes and an edited one fails; a blocked page is marked blocked and is not retried in a loop.

### Step 7: Prices (C6)

**Goal:** daily prices for NSE stocks and the NIFTY 500, with returns worked out in code.

- [ ] `libs/capabilities/market-data`: daily candles from yahoo-finance2's `chart` module for NSE symbols (such as `KPRMILL.NS`) and the NIFTY 500 (`^CRSLDX`). Version 4 is used through an instance: `new YahooFinance()`.
- [ ] Cache per symbol per day in `prices`, fetch only missing days, send at most about one request per second, and back off on `429`.
- [ ] Maths in code: the return between two dates, the NIFTY 500's return over the same dates, and the run-up in the weeks before a video.
- [ ] Add the probe `POST /api/v1/probes/prices`.

**Pass when:** prices for 11 to 17 December match the price table in the example; a repeat call sends no request to Yahoo; the textile stocks' run-up before the video is computed in code.

### Step 8: Filings (C7)

**Goal:** recent company filings, from a source that allows automated reading.

- [ ] `libs/capabilities/filings`: read NSE's RSS feeds (announcements, financial results, board meetings, shareholding patterns) with fast-xml-parser. Cache the items in `filings`, find a company's items, and read the linked document through C5.
- [ ] Never call `nseindia.com/api` or scrape NSE's pages (D30).
- [ ] Find out what an item holds (company, subject, date, and a link to the document or only to a list page), and how far back each feed goes.
- [ ] Add the probe `POST /api/v1/probes/filings`.

**Pass when:** a recent filing of a known company is found and its document read. The findings on links and history go into the Phase 1 report.

### Step 9: Screener data (C8)

**Goal:** a company's long-term financials, from a file the user exports.

- [ ] `POST /api/v1/imports/screener`: upload the Excel file from "Export to Excel" on a Screener company page (this needs a free Screener account).
- [ ] `libs/capabilities/screener-import`: parse the file with exceljs, and save the company, export date, periods and figures to `companyData`. If the file's layout changes, report it instead of guessing.
- [ ] No automated Screener login or scraping (D30).

**Pass when:** the KPR Mill export loads, and a few figures (sales, debt to equity) match what Screener's page shows.

### Step 10: Browser (C9)

**Goal:** when search and the reader can't answer, a browser can, safely.

- [ ] `libs/capabilities/browser`: Playwright MCP (`mcr.microsoft.com/playwright/mcp`, headless Chromium, the only browser its image supports), started with `--isolated` through the container MCP helper.
- [ ] A small agent, on the `browse` role, that gets only the reading tools (navigate, snapshot, click, back, wait) and a step budget. It is used only when search and the reader did not answer.
- [ ] Our code checks every navigation against an allowlist of sites. Playwright MCP's own origin lists are not a security boundary, so they are only a second layer.
- [ ] Saved sessions: build the option, but leave it off for every site, because none of the current sources both needs a login and allows automated use. To turn one on, the user logs in by hand once with `npx playwright codegen --save-storage=.auth/<site>.json <login page>`. The file is mounted read-only and passed with `--storage-state`.
- [ ] Add the probe `POST /api/v1/probes/browse` (a URL and a question).

**Pass when:** a JavaScript-heavy page that the reader couldn't handle gets answered within the step budget; a navigation outside the allowlist is refused; every browser action shows in the Langfuse trace.

### Step 11: Research (C10)

**Goal:** each idea that passed the quick check gets the five questions answered with evidence, and a result.

- [ ] Node `research`, once per idea: an agent (`createAgent`, on the `research` role) with the capabilities as tools (search, read, prices and returns, filings, Screener data, and the browser last). Limit its calls per idea with `modelCallLimitMiddleware` and `toolCallLimitMiddleware`, and give it a zod `responseFormat`: the five questions, each with its facts.
- [ ] Every fact points to a stored page or to a number computed in code. Code checks every quote and drops the facts that fail.
- [ ] The model proposes the result: now, later (with its event) or not (with its reason). Code checks that the result follows from the answers, and downgrades it if not. For example, "now" needs all five questions answered well, each with a verified fact.
- [ ] Save `facts`, and the result on the idea.

**Pass when:** on the 10 December video the results match the example (now: paints and VA Tech Wabag; later: textiles, chemicals and the Tata Sons listing), or each difference is explained by facts; every saved fact is verified or computed; no idea goes over its budget; the time per idea is recorded.

### Step 12: Opportunities and the user's call (C11)

**Goal:** the run ends with an opportunity list, and the user's decisions are recorded.

- [ ] Node `match-and-save`: an idea about a stock or sector that already has an opportunity adds a mention to it instead of creating a new one. Precautions show next to opportunities on the same stock or sector.
- [ ] Save `opportunities`. The run ends with the status `awaiting-call`.
- [ ] Add the opportunity routes in "API". Decisions are append-only: Bet waits for workflow 2, Wait sets `waiting`, and Skip sets `closed`.

**Pass when:** the list shows the 10 December opportunities with his words, result and suggestion; two decisions on one opportunity make two records and the latest one counts; a rerun of a video that names an existing stock adds a mention, not a duplicate.

### Step 13: Evaluation and the Phase 1 report (C12)

**Goal:** measure the whole workflow, then decide on Phase 2.

- [ ] Langfuse datasets for ideas and for results, from the example, with evaluators written in code: ideas found, quotes verified, results matching.
- [ ] Run each dataset as an experiment on each model profile: at least the user's wrapper and Ollama. Any model-as-judge evaluator uses the `judge` role.
- [ ] Run the whole workflow on the three videos in the example: `SfLzykfp_dg` (10 December), `NOyD8Xid9Mw` (the Carlsberg India IPO, a stock-analysis case) and `5V5QugxC7cs` (which must stop at its captions, not guess).
- [ ] Write `docs/phase-1-report.md`: each capability's status (works, works with limits, or blocked) and why, the time per step, the comparison of model profiles, what the hosted models cost, and open problems.

**Pass when:** the report is written and the exit criteria below are met.

## Exit criteria

- Every capability, C1 to C12, passes its check or has a written workaround.
- One `POST` on the 10 December video produces the opportunity list with no manual step, apart from a Screener export if research needs one.
- The results match the example, or each difference is explained by facts.
- Langfuse holds experiments for at least two model profiles.
- The user has read the report and agrees to start workflow 2.

## Risks to watch

- Telugu captions may be missing, or auto-generated and rough, and then quotes fail the check.
- A small local model may handle Telugu poorly. The test provider is the baseline until the GPU machine is ready.
- Sources may rate-limit or block (YouTube, Yahoo, search engines). The defence is the cache (D31) and a low request rate, never a workaround.
- Crawl4AI, Playwright and the six Langfuse containers together need a lot of memory. Start only what a step needs.
- Podman on Windows runs inside a WSL2 machine, so volume paths (SearXNG's settings, saved sessions) need care.
