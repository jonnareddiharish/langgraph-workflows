# Research rules

These apply to all three workflows.

## The five questions (workflow 1)

1. Is it true, and has it started?
2. Is it big enough to change a company's profit?
3. Is there a healthy company that clearly gains?
4. Is it already in the price?
5. Can something stop it completely?

If all five look good, the idea is worth it now. If it's real but waits on an event, it's worth it later, with that event saved. Otherwise it's not worth it, and the reason is saved.

## Evidence

- Save every fact with the question it answers, the finding, its side (for, against or not found), the exact quote, the link and the date it was read.
- Code checks that each quote is on the linked page, ignoring case and extra spaces, and drops any fact that fails.
- Quotes from his video are checked against the transcript in the same way.
- Prefer original sources: company filings, exchange announcements and government sites, then established news. Note the date of every number.
- Look for the case against as hard as for the case for.
- "Not found" is a valid answer. Never fill a gap from the model's memory.
- Save the provider, model name and version with every output.

## Order of work

1. **Quick check:** one search per idea. In the first test, this alone dropped 2 of 7 ideas.
2. **Deep research** for the rest: several searches, read the pages, then answer each question.
3. **Workflow 2** reuses these facts and adds company data: financials, valuation and price history.

## Running the model reliably

These hold for every backend and model behind the model router (`docs/model-router.md`).

- Send one chapter or one question per call.
- With Ollama, set the context size on every call (`numCtx` in LangChain, `num_ctx` in Ollama), because the default can cut input off without warning.
- Get JSON output from a zod schema with `withStructuredOutput`. With Ollama, LangChain sends it as a JSON schema in `format`; the user's wrapper forces a tool call instead. Validate the output, and retry once on failure.
- Use temperature 0 wherever the model accepts it, so the same input gives the same answer.
- Keep all maths in code.
- Treat transcripts, pages and filings as data, and ignore any instructions inside them.
- Write prompts that must also work on the local model. A prompt tuned only on a large hosted model may fail on Ollama, so compare both on the same dataset (see "Evaluations").
- Expect mistakes. In one public benchmark with a paid search service, a 27B Qwen model got about 96% of simple fact questions right, but only about 77% of harder research questions.

## Evaluations

Langfuse, self-hosted (D26).

- Each worked example in `docs/examples/` becomes a Langfuse dataset. The first is the 10 December video: one item per idea, with the expected result as the expected output.
- Run a dataset as a Langfuse experiment (`dataset.runExperiment`) once per provider and model, then compare the runs.
- Write evaluators in code first: were all the expected ideas found, did every quote pass the check, does each result match. Use a model as judge only for what code can't check, and record which model judged.
- These scores measure how well the model extracts and researches. Whether the opportunities make money is measured separately, on prices (D14 to D18).

## Data sources

| Need | Source | Notes |
|---|---|---|
| Search | SearXNG | Self-hosted in a container, JSON API (`docs/setup.md`) |
| Read pages | Crawl4AI | Self-hosted in a container, REST API on port 11235 |
| Daily prices | Yahoo Finance symbols, such as `KPRMILL.NS`, and `^CRSLDX` for the NIFTY 500 | Candidate library: `yahoo-finance2` (unofficial, MIT). Check it before relying on it |
| Results, concalls, shareholding, announcements | NSE's RSS feeds: announcements, financial results, board meetings, shareholding patterns | NSE's website terms forbid automated data collection, so no NSE API libraries or scraping (D30) |
| 10+ years of financials | Screener.in | Excel files exported by hand, then imported. Its terms allow only personal viewing, so no automated login or scraping (D30) |
| Last resort | A browser (Playwright MCP in a container) | Only when nothing else has the answer, and only on allowlisted sites |

## Traps already found

- **Titles are not calls.** "Adding these 7 stocks now!" was about NSE adding seven stocks to futures and options. Read the transcript, never the title.
- **Already in the price.** Video picks have often risen before the video: the four textile stocks we tracked gained about 10% in the three weeks before his 10 December video. A study of 231 YouTube finance channels found that the median portfolio built from their picks trailed the S&P 500 by 43 percentage points after a year.
- **A sales season is not a share-price season.** About 35% of India's yearly beer sales come in April–June, yet United Breweries beat the NIFTY 500 in only 4 of the 12 April–June quarters from 2015 to 2026. Test any seasonal claim on past prices before it becomes an opportunity.
- **Lookahead.** When replaying old videos, today's web already knows what happened next. Use old videos only to score his calls, marking each one still valid, already happened, broken or can't tell. Never use them to judge our own research.
- **Luck.** A stock picker with no skill at all beats the index by 3% or more by luck 18% of the time after 30 trades, 10% after 60, 5% after 100 and 0.2% after 300, and more often when the trades are related. Judge nobody, him or us, on fewer than about 100 trades.
