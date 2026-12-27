# The three workflows

Agreed with the user on 17 December 2026. Paper trading only.

```mermaid
flowchart TD
  subgraph W1 ["1. Idea: every new video"]
    A["His video<br/>split into ideas"] --> B["Research<br/>is it worth it?"]
    B --> C["Opportunities<br/>new and existing"]
    C --> D{{"User: Bet, Wait or Skip"}}
    B -.->|not worth it| X["Dropped, reason saved"]
  end
  subgraph W2 ["2. Plan: after the user clicks Bet"]
    E["Which stock?<br/>fundamentals"] --> F["What price?<br/>valuation"]
    F --> G["Which day?<br/>chart and events"]
    G --> H["What can fail?<br/>risks to watch"]
    H --> I{{"User approves the rules"}}
  end
  subgraph W3 ["3. Watch: every evening"]
    J["Automatic paper buy<br/>when the rule is met"] --> K["Where are we?<br/>vs NIFTY 500"]
    K --> L["Any risk?<br/>known and new"]
    L --> M["Verdict<br/>hold or exit"]
  end
  D -->|Bet| E
  I -->|approved| J
```

## Words

- **Video:** one Money Purse upload. Keep its ID, title, presenter and publish time (IST).
- **Idea:** one thing said in a video that could matter to an investor. There are three kinds:
  - **Opportunity:** a stock or sector he expects to grow, and why. "If" ideas such as "paint stocks gain if crude falls" count, with the condition saved.
  - **Precaution:** a warning, such as a stock to avoid or a scam. Call something a scam only if he does, and keep his exact words.
  - **Stock analysis:** the positives, negatives and timing of one company, such as a seasonal business. It becomes an opportunity when its moment comes.
- **News:** everything else he says. It stays in the transcript and is not researched.
- **Opportunity record:** an idea after research. It holds his words, the research, the result, the system's suggestion and the user's decisions.
- **Rules:** what workflow 2 proposes and the user approves: the buy rule with its deadline, the exit rules and the risk list.
- **Position:** a paper trade that workflow 3 has bought.

## Workflow 1: Idea

**Starts:** when a video is added. For now the user adds it by hand; later, every new upload.
**Input:** the video's Telugu captions with timestamps, plus its ID, title, presenter, publish time and description. The description holds the chapter times.

1. **Get the transcript.** The first node calls the transcript module (see "Getting transcripts" below). A caption file pasted by hand goes through the same module.
2. **Split into ideas.** Work one chapter at a time. Each idea keeps his exact words (Telugu, with an English translation), the timestamp and the presenter, and code checks every quote against the transcript. Save any condition ("if ..."), time frame or target he gives. Never add stocks or targets he didn't name.
3. **Quick check.** Run one search per idea and drop clear non-starters before deep research.
4. **Research.** Answer the five questions in `docs/research.md`, with evidence.
5. **Give each idea a result:**
   - **Worth it now:** all five answers look good.
   - **Worth it later:** it's real, but something must happen first. Save that event or date. The idea is listed with it, and comes back to the top of the list when it happens.
   - **Not worth it:** dropped, with the reason saved.
6. **Match against what we already have.**
   - If he talks about an opportunity we already have, add the new mention to that record instead of creating another.
   - Compare everything he said, news included, with the open positions: the stock, its sector, our reason for buying and the risks we listed. Anything that may hurt a position goes to workflow 3 as news for it, even when he names no stock. For example, "the EU vote is delayed" affects a textile position.
   - Show precautions next to any opportunity on the same stock or sector.
7. **The user decides.** The run ends with the list. For each opportunity the user sees his words, the research, the result and the system's suggestion, then picks one:
   - **Bet:** starts workflow 2.
   - **Wait:** it comes back when its event or date arrives.
   - **Skip:** closed, with the reason saved.

## Workflow 2: Plan

**Starts:** when the user clicks Bet. It reuses the facts from workflow 1.

1. **Which stock?** For a sector, compare the companies that gain, usually 3 to 5. Judge how much of each business the reason touches and how healthy the company is: return on capital, debt, pledged shares, the promoter holding trend and growth.
2. **What price?** Compare the valuation with the stock's own 5-year history and with its peers (P/E, EV/EBITDA), and work out what growth today's price already assumes. All numbers come from code.
3. **Which day?** Don't try to catch a dip. Wait only for a fact, such as results, a vote or an approval. If nothing is pending, the buy rule is "buy at the next market open". Use the chart as a warning sign, not a timer: check how far the stock has already run against the NIFTY 500. Every buy rule has a deadline, and a plan whose deadline passes expires (D11).
4. **What can fail?** List the risks. For each one, say what to watch and what counts as "it happened". Include anything that could stop the reason completely.
5. **The user approves the rules.** The run ends with one screen that shows:
   - the stock, and why it beat the others
   - the buy rule and its deadline
   - the paper amount
   - the exit rules
   - the risk list, and any open precautions on the stock or its sector

Nothing is bought before approval. "Don't bet" is a valid result of a plan, and the user sees it on the same screen.

## Workflow 3: Watch

**Starts:** every evening after the NSE close (15:30 IST). It catches up on missed days if the machine was off.
**Works on:** every opportunity with approved rules.

1. **Buy when the rule is met.** Check each approved buy rule in code. When one is met, buy on paper at the next market open. When its deadline passes, mark the plan expired.
2. **Where are we?** For each position, compare the gain since buying with the NIFTY 500 over the same days. Code only.
3. **Any risk?** Check the signal for each known risk, then search the day's news and company filings for the stock and its sector to find new risks. Call the model only for positions where something changed: a price move over 5%, a date reached, a new filing or story, or a new mention in his videos.
4. **Verdict: hold or exit.** Exit on paper at the next market open when any of these happens:
   - a main risk plays out
   - the reason fails
   - the price is 15% or more below the buy price (default)
   - the holding period ends (default 3 to 12 months, set in the plan)

   Otherwise hold. Without a new fact, the verdict must not change.
5. **Save and alert.** Save every check as a new dated record. Alert the user only when a verdict changes, a paper buy or exit happens, or a rule change needs approval.

To change an approved rule, propose the change with its reason and wait for the user. The old rule stands until then.

## Where the system waits for the user

| Waits at | The user sees | Choices | What happens next |
|---|---|---|---|
| End of workflow 1 | Each opportunity: his words, research, result, suggestion | Bet, Wait, Skip | Bet starts workflow 2; Wait brings it back later; Skip closes it |
| End of workflow 2 | The proposed rules | Approve, Reject | Approve hands the rules to workflow 3 |
| During workflow 3 | A proposed rule change and its reason | Approve, Reject | The new rule applies only after approval |

Each wait is a saved record, and the user's answer starts the next run (D8).

## Life of an opportunity

Suggested statuses:

| Status | Meaning | Next |
|---|---|---|
| dropped | Research found it not worth it | – |
| awaiting call | On the user's list, now or later | planning (Bet), waiting (Wait), closed (Skip) |
| waiting | The user chose Wait | awaiting call, when its event or date arrives |
| planning | Workflow 2 is running | rules proposed |
| rules proposed | Waiting for the user's approval | watching, once approved |
| watching | Approved, and waiting for the buy rule | holding (rule met), expired (deadline passed) |
| holding | Paper position open | exited |
| exited, expired, closed | Finished, with the reason saved | – |

## Getting transcripts

The tool is the `mcp/youtube-transcript` image, an MCP server over stdio, run in a container (D19, D24). Setup is in `docs/setup.md`.

- Start it through `@langchain/mcp-adapters` (`MultiServerMCPClient` with the stdio transport), with the command from `CONTAINER_CLI` (`docker` or `podman`) and the arguments `run -i --rm docker.io/mcp/youtube-transcript`. Use one client per run and close it at the end; the container exits with it, and `--rm` removes it.
- Call its tools from code, never through a model's tool call, so the language and the paging are always right:
  1. `get_available_languages`, to confirm the video has Telugu captions. If it has none, stop and tell the user. Never fall back to another language.
  2. `get_timed_transcript` with `lang: "te"`, for the segments and their start times. The transcript tools use English when `lang` is left out.
  3. Long transcripts arrive in pages of 50,000 characters. Call again with `next_cursor` until none comes back.
  4. `get_video_info`, for the title, uploader, description (with the chapter times) and upload date.
- Keep all of this in one transcript module with a plain interface: video URL in, timed transcript and video info out. The module can then move into the separate `video-context` service without any workflow changing.
- Captions pasted by hand go through the same interface.
- YouTube's terms restrict automated access. Pull more than a handful of videos only after the channel agrees; until then, use captions pasted by hand (D19).

## Open questions

- Paper amount per trade, and total paper money.
- What a rejected plan does: close, or plan again with the user's note.
- Who re-checks Later and Wait items. Suggestion: the evening job checks their events in code, and reruns workflow 1's research for an item when its event happens.
- How the user makes decisions and gets alerts. Phase 1 uses API calls only; a UI comes later (D28).
