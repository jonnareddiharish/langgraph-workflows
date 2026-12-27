# Decisions

What was decided with the user, and why. Add new decisions at the end, with the date. Ask the user before reversing one.

## Scope

**D1. Paper trading only (Dec 2026).** For the first months every trade is simulated and tracked; nothing is bought for real. Record everything, so a model can query it and be tuned later.

**D2. Local models are the goal (Dec 2026, changed 18 Dec 2026).** In the end everything runs on Ollama on the user's machine. For now the user also tests with other providers, so the model is a setting (D25). Until 18 December this read "local models only, no cloud AI provider".

**D3. The channel gives ideas; research decides (Dec 2026).** Money Purse is a source of ideas, not of truth.

**D4. Private use (Dec 2026).** Publishing buy or sell views needs SEBI registration, and since July 2026 educational content may not use the last 30 days of prices to hint at a stock's future price. Check both before anything from this repo appears on YouTube.

## Workflow design

**D5. Research before the user sees anything (17 Dec 2026).** Workflow 1 runs video → research → opportunities → the user's call. An idea that isn't worth it never reaches the list.

**D6. "Opportunity", not "bet" (17 Dec 2026).** Bet is only the name of the button.

**D7. Quick check before deep research (17 Dec 2026).** In the 10 December video, one search each was enough to drop 2 of the 7 ideas. That saves the local model a lot of time.

**D8. A run ends where a person must decide (17 Dec 2026).** Save the pending decision, and let the user's answer start the next run. Why: in a test with langgraph 1.3.4 and the SQLite checkpointer, a run paused at `interrupt()` lost the user's answer after a node was renamed while it waited. Resuming raised no error; the answer simply disappeared. Waits of hours or days must live in the database, not in a paused run.

**D9. One graph per workflow (17 Dec 2026).** Getting the transcript is the first node of graph 1, not a graph of its own.

**D10. Two approvals, then automatic paper trades (17 Dec 2026).** The user decides on each opportunity, then approves the rules a plan proposes. Workflow 3 then buys and exits on paper by itself. Any rule change needs approval again.

**D11. Wait for a fact, not a dip (17 Dec 2026).** Tested on five textile stocks (KPR Mill, Gokaldas Exports, Welspun Living, Arvind and Pearl Global), using daily prices from December 2020 to December 2026 and measuring 6-month returns:

- Waiting up to 3 months for a 5% lower price beat buying at once 63% of the time.
- But 38% of the time the dip never came, and the stock then rose about 51% in six months without us.
- The average 6-month return was 27% for buying at once, 13% for waiting and staying in cash if the dip never came, and 18% for waiting and buying after 3 months anyway.

The NIFTY 500 showed the same pattern. These were strong years for textiles.

**D12. Exit rules are fixed before buying (17 Dec 2026).** Defaults: hold for 3 to 12 months, and exit at a 15% loss, when a main risk plays out, or when the reason fails. Why: a study of institutional investors, "Selling Fast and Buying Slow", found that their sell decisions did worse than selling at random.

**D13. Alert only on change (17 Dec 2026).** Alert on a verdict change, a paper buy or exit, or a decision waiting for the user. Nothing else.

## Measuring

**D14. Always compare with the NIFTY 500.**

**D15. Score three paper portfolios.** Ours (research plus the user's approvals), his (every opportunity he gives, bought at the next market open after the video) and the NIFTY 500. Score each presenter separately: Chandra Sekhar Patri presents the daily news show, and Sai Krishna Pathri the strategy videos.

**D16. Old videos only score his calls.** Today's web knows what happened next, so a replay can't judge our research.

**D17. Test seasons on past prices.** United Breweries beat the NIFTY 500 in only 4 of 12 April–June quarters. In April–June 2026 it fell 13.2% while the index rose 12.0%.

**D18. Judge skill only after about 100 trades.** See "Luck" in `docs/research.md`.

## Building blocks

**D19. Transcripts come from the `mcp/youtube-transcript` image, run in a container (changed 18 Dec 2026).** It sits behind one transcript module in this repo, so it can later move into the separate `video-context` service, which will also serve a planned health-review app. YouTube's terms restrict automated access, so pull more than a handful of videos only after the channel agrees.

**D20. Web research uses SearXNG and Crawl4AI, both self-hosted.** They run as containers, and the code calls them over HTTP (18 Dec 2026).

**D21. Workflow 2 can borrow from TradingAgents.** It's an open-source LangGraph project with business, news and chart analysts and a risk team, and it takes NSE tickers and local models. It's written in Python, so borrow its design, not its code (18 Dec 2026).

**D22. Storage: MongoDB preferred, not final (17 Dec 2026).** The user wants to avoid joins and schema migrations.

- One opportunity is one document. Prices, news and the check history are separate collections.
- Keep the data shapes in one place in code, with defaults.
- History is append-only.
- Store facts in the database rather than training them into a model.
- Save every correction (the input, the model's answer and the user's fix) as a training example.

## Stack

**D23. TypeScript on Node.js, with pnpm (18 Dec 2026).** The workflows use LangGraph.js. The plan first named Node.js 26; D33 changed that to the Node.js already installed on the work PC, and D36 brought back 26. The web framework was left open here; D29 settled it as NestJS.

**D24. Docker or Podman, whichever the machine has (18 Dec 2026, changed 27 Dec 2026).** The compose files run on both. `CONTAINER_CLI` (`docker` or `podman`) picks one; without it, `scripts/compose.cjs` uses the first that works. Code that starts a container reads the same setting. Always use full image names, because Podman fails on a short name when it can't ask which registry to use. Why: work moved from a Windows PC with Podman to a Mac with OrbStack, and the project must not depend on one operating system. Until 27 December this said Podman only.

**D25. The model is a setting (18 Dec 2026).** All model calls go through one factory that reads the provider and model from `.env`; LangChain's `initChatModel` covers Ollama and the common hosted providers. Workflow code uses only what all providers share. Why: the user tests with other providers now (D2), and moving to Ollama must be a config change. The factory became the model router of D32.

**D26. Langfuse for tracing and evaluations, self-hosted (18 Dec 2026).** Every run is traced. Worked examples become Langfuse datasets, and experiments compare providers and models on them. It runs on the user's machine in containers, from Langfuse's Docker Compose file.

**D27. Biome for lint and format (18 Dec 2026).** No ESLint or Prettier.

## Phase 1

**D28. Phase 1 is a proof of concept of workflow 1 (18 Dec 2026).** Every capability workflow 1 needs is added and tested one at a time, then they are joined into a small workflow 1. A `POST` with a YouTube URL starts a run; there is no UI yet. Workflows 2 and 3 come after Phase 1 passes. The plan is `docs/phase-1-poc.md`.

**D29. Follow the standards of the user's health-review-system repo (18 Dec 2026).** An Nx monorepo, a NestJS API, the native MongoDB driver instead of Mongoose, zod for request bodies and model output, Joi for environment variables, pino for logs, one error shape, and Jest. Where that repo's code has drifted from its own standards document, follow the document. Details are in `docs/standards.md`.

**D30. Use each data source only as its terms allow (18 Dec 2026).**

- NSE's website terms forbid automated data collection, so filings come from NSE's RSS feeds, never from its website API.
- Screener's terms allow personal, non-commercial viewing and forbid copying, so its data comes from Excel files the user exports by hand.
- Yahoo has no official API, so prices are fetched slowly and cached.
- YouTube: a handful of videos (D19).

The app never stores a site password. Where a site needs a login and allows automated use, the user logs in by hand once and the app reuses that saved session.

**D31. Fetch everything once (18 Dec 2026).** Transcripts, search results, pages, prices and filings are stored when first fetched and reused after that. Reruns are then cheap, sources aren't hit twice, and every stored page backs the quote checks.

**D32. A model router in front of every model call (18 Dec 2026).** Code asks the router for a model by role, and a profile maps each role to a backend and a model. The backends today are LangChain's own integrations (`initChatModel`) and the user's own wrapper (`AgentRouterChatModel`); more can be added without touching workflow code. Every backend returns a LangChain `BaseChatModel`. Why: the user wants to switch wrappers freely, use several side by side, and add new ones later. The wrapper comes over unchanged except for the headers that presented it as OpenAI's Codex CLI, because AgentRouter's service only accepts the coding-agent clients it recognises. Details are in `docs/model-router.md`.

**D33. Build with what the work PC already has (18 Dec 2026).** The user has no admin rights on the PC this is built on. Use the Node.js version installed there, and choose package versions whose `engines` allow it. Install tools only into the user's own folders. Anything that needs admin is a question for the user, not a step in the plan. On 18 December 2026 the PC had Node.js 22.24.0, npm 10.9.9, pnpm 10.33.2 and Podman 5.8.2. Nx is pinned to 23.x because Nx's support table lists Node 22 for it. Details are under "Work PC" in `docs/setup.md`. **Replaced by D36 on 27 Dec 2026**, when work moved to the user's Mac.

**D34. NestJS 11, not 12, while the work PC has Node 22 (18 Dec 2026).** NestJS 12 and `@nestjs/config` 12 are ESM-only. Plain Node 22.24 can load them, but Jest on Node 22 can't (that needs Node 24.9), and Nx's Nest generator refuses to set up Jest for NestJS 12 on Node 22. The user can't upgrade Node (D33), and the standards call for Jest, so the API uses NestJS 11.2 and `@nestjs/config` 4.0, which ship CommonJS. Other packages stay on their latest versions (`nestjs-pino` 5.3 accepts NestJS 11). Move to NestJS 12 once the PC has Node 24.9 or later. **Replaced by D36 on 27 Dec 2026.**

**D35. A trimmed copy of Langfuse's compose file, set up without the UI (19 Dec 2026).** Langfuse runs from `infra/langfuse/compose.yaml`, adapted from Langfuse's own `docker-compose.yml`. Three changes. First, the AI gateway is left out, because no model call goes through Langfuse. Second, only the web UI (3000) and MinIO (9090) are published, and only on 127.0.0.1; this keeps Postgres, Redis and ClickHouse off ports that the user's other projects use. Third, every secret comes from a git-ignored `infra/langfuse/.env`, and `LANGFUSE_INIT_*` creates the project, its API keys and one login on first start. Why: the upstream file publishes ports on all interfaces and carries placeholder secrets, and keys made by hand in the UI are one more manual step. Tracing uses `NodeTracerProvider` from `@opentelemetry/sdk-trace-node` 2.x, which is deprecated, and not `@opentelemetry/sdk-node`. The current `sdk-node` needs `@opentelemetry/api` 1.10, outside `@langfuse/otel`'s peer ranges. Revisit when `@langfuse/otel` widens them.

**D36. Latest stable versions on the Mac, with TypeScript 6 (27 Dec 2026).** Work moved from the work PC to the user's Mac (M1 Max, admin rights), so the limits of D33 and D34 no longer apply. The project uses Node.js 26.15.1 (LTS until April 2029), pnpm 12, Nx 24, NestJS 12 and the MongoDB driver 8. TypeScript stays on 6.0: Nx 24's packages accept only 5.9 or 6, and ts-jest needs a version below 7. Running 7 next to 6 worked in a trial, but the user chose one version to keep the setup simple. Move to 7 when Nx and ts-jest accept it; the trial's type check with 7.1.2 found no errors. Jest runs with `--experimental-vm-modules`, set in `nx.json`, because NestJS 12 ships only ES modules. The work PC, with Node 22, can no longer run this branch.

## Background

Earlier research, private to the user (open these in Claude):

- Equity research agent plan: https://claude.ai/artifact/1iTM7tJXyJ2pH2KpMGeuHE
- News-driven simulator plan (parked): https://claude.ai/artifact/Nxx6kJa3km6jz8wAtBSS41
