# BriefReady · Hackathon Round 2

[Official BriefReady site](https://briefready-sixth-sense.vercel.app/) · [Audited source](https://github.com/rupanjanabasu04-jpg/BriefReady/commit/1d6a6e45aa5b7ffc67f1c1e448fdaad10c9fb84c) · [Verification and failures](VERIFICATION.md)

The official site runs on Vercel. Gemini is opt-in and uses the same-origin Next.js API. Keep GEMINI_API_KEY in the server environment only. The standalone HTML preview is for local review only.

BriefReady helps freelancers turn client messages into an agreed checklist and questions they can send back. No account is required.

## Try it

1. **Paste** “Need a portfolio site. No login. Launch on 3 May. Launch on 8 May.”
2. **Check** the quote for “portfolio site”. Add that single task to the checklist. Login stays outside scope. Resolve the conflicting dates only after checking with the client.
3. **Send questions** from Questions. Edit the text before copying it or opening WhatsApp or email. Try “Launch on 3 May.” in Client reply. Preview the change, approve it and try Undo.

Confirmed means the request states it clearly. Unclear means a decision is needed. Missing means a detail was left out. Excluded records work the client ruled out. A task enters the brief after approval. Marking a task complete is a separate action.

Use Ctrl or Command + Enter to review. Click a quote to highlight its source. For a missed task, select a unique phrase in the original and choose **Add a missed point**. Check any manual edits before sharing. **Start over** asks before clearing an active workspace and leaves named briefs in place.

## Review a change with a client

Paste “Build a five-page website with a contact form. No login. Budget is flexible. Launch on 3 May. Launch on 8 May.” Check the quotes and choose **Add all confirmed**. Open **Brief readiness** and **Risk alerts** to see what is still open.

Preview “Also add online payments, customer accounts and order tracking.” Three features appear separately. Approve payments, keep accounts pending and reject tracking. Only payments enters the checklist. Use **Undo last approval** to restore the earlier scope. Preview “Launch on 8 May.” to see how a confirmed date closes the question and changes readiness.

### How completeness works

`app/insights.ts` recomputes checks from active decisions whenever the review changes. Each applicable check has equal weight. The percentage is `round(100 × passed / applicable)`. It measures how complete the tracked information is. Price, feasibility and client sign-off still require human judgement.

- **Approved work** requires at least one approved task.
- **Scope** requires approved work, no unresolved scope, style, page count or conditional instructions, and a decision on every task. Rejected tasks drop out.
- **Deadline** and **sign-off criteria** each earn a point when all their rows are confirmed.
- Text, assets, other responsibilities, budget, revisions and milestones each add one check only when the engine identifies that field. For example a website prompts for page count and text supply. A logo alone incurs neither question. Conflicts prevent the relevant check from passing.

A logo with approved scope, unresolved dates and no sign-off earns 2/4 or 50%. Clarifying the date gives 3/4 or 75%. The bands are 0–39 Needs clarification, 40–69 Partially complete, 70–89 Nearly ready and 90–100 Ready for final review.

### Scope, risk and evidence

`app/patches.ts` compares a reply with the approved checklist and tracked facts, including exclusions. It normalises selected aliases, simple plurals and quantities for comparison only. Explicit additions, increased quantities, reintroduced exclusions, ownership changes and changed deadlines get a warning. A missing field answered for the first time is an ordinary clarification. New requests can be proposed before approval of the first task, but there is no agreed checklist to compare them with yet.

`app/Comparison.tsx` shows exact evidence, added, modified and removed items, and collapses unchanged approved tasks. Approval checks the revision, source and target IDs again. Pending and rejected proposals retain their source locally and can be reviewed again. Only approved changes enter generated text. Undo restores the last reply decision in the current session. Custom edits may require manual reconciliation.

`app/ReviewSummary.tsx` collapses alerts and hides the panel when empty. Red identifies conflicts such as competing dates for one stage or contradictory instructions. Amber covers open conditions, vague prices, revision terms, unclear ownership and short turnaround phrases. For missing web copy the website task is the evidence for asking. Green records answered questions. Repeated alerts with the same severity and question share evidence. The app makes no cost or delivery estimate.

### Help without leaving the workspace

Hover for 400 ms or Tab to a control. Move onto the tooltip to read it and press Escape to dismiss. Touch users can open **How it works → Help for this screen**. The shared text and positioning live in `app/Tooltip.tsx`. Help includes disabled states, navigation, examples, request and provider controls, local saving, quote links, status labels, checklist decisions, date choices, risk and score summaries, reply comparisons, pending decisions, Undo, document editing, copy, printing, file export and sharing.

### Boundaries

The English rules use a finite vocabulary. Indirect requests, combined exclusions, unusual quantities, relative dates and synonyms can be missed. Split complex replies into separate statements. The detector compares with the currently approved checklist, so verify each proposal and the exported wording. A repeated or ambiguous quote may require clarification. Saving a workspace can also store pending or rejected messages. Delete saved copies on shared devices.

See [verification](VERIFICATION.md), [issue inventory](BUG_REPORT.md) and [changes](CHANGELOG.md) for measured results and test boundaries.

## Run locally

Use Node 24 and the committed lockfile. From the repository root run `npm ci`, then `npm run dev`. Open [localhost](http://localhost:3000). For a production preview run `npm run build` and `npm start`. Local review needs no key. To test Gemini, configure server-only `GEMINI_API_KEY` and optionally `GEMINI_MODEL` in an untracked local environment file and restart. Use fictional messages for testing.

## Architecture and data flow

- Next.js App Router renders the page. React and TypeScript manage the guest workspace in `app/page.tsx`. Tailwind CSS, custom glass styles and Radix Dialog handle layout and dialogs.
- `dist/review.js` is the shared English rule engine. It covers websites, apps, logos, posters, social posts, video editing, writing and presentations. `app/decisions.ts` validates source offsets, tracks approval and builds the brief and questions. `app/patches.ts` previews replies against the current revision. The older static UI and legacy API are retained for regression comparisons.
- Google GenAI runs server-side. Zod validates provider data and API inputs. Local matches and new model suggestions are separate. A new suggestion needs a unique, case-sensitive, verbatim quote. Overlaps with existing tasks, guarded conditions or exclusions are blocked. **Add all confirmed** skips Gemini-only suggestions. The user approves each one separately.
- Dexie stores a remembered draft in IndexedDB. Named briefs use browser local storage and optional autosave. Version checks detect conflicting writes. PDF and plain text are generated in the browser. Vitest, Playwright and axe cover logic and browser behavior.

| Endpoint | Purpose |
| --- | --- |
| GET `/api/capabilities` | Returns whether a Gemini key is configured. Does not verify quota or model access. |
| POST `/api/review` | Accepts text and mode (rules or gemini, default gemini). Returns evidence rows, mode and request ID. The normal local UI runs directly in the browser. |
| POST `/api/reply` | Accepts request text, rows, optional exclusions and approved task IDs, prior replies, revision and reply. Returns proposed changes after validating references. The UI previews replies locally. |

The Next.js server limits requests per process. The optional Worker adapter in `hosting/` uses D1 for shared rate counters via `drizzle/0000_request_limits.sql`. See [build notes](BUILD.md) for earlier release context.

## Privacy and limits

Local review works after the page loads, including offline. Loading the app and checking provider availability do not submit client text. When enabled, Gemini sends the entire initial message and candidate phrases through the server to Google. Remove private details first. Replies and edited outputs stay in the browser unless you share them. WhatsApp and email open with the selected output in the URL. Review it before sending.

Storage is optional, local to the browser and origin, and can be cleared or denied. Wait for **Saved** or export a copy before leaving. Unsaved edits and the temporary restore option can disappear on reload. There is no cloud backup. On shared devices, remove saved work when done.

Requests and replies are limited to 10,000 characters each. English recognition is heuristic. Short ambiguous phrases, mixed languages, repeated quotes and multi-part requests can yield missed or incorrect findings. A matching quote cannot establish client intent. Supported reply updates include dates, page counts, ownership, sign-off, budgets, revisions and recognised scope changes. Edited free text can diverge from tracked decisions. The question editor starts with up to five questions. Check expanded questions and exports before sending.

## Measured results

On 1 January 2027, the final audit of `1d6a6e4` passed 209 unit tests, 44 browser tests across three engines, 12 local HTTP checks, lint, TypeScript, storage checks and the production build. Four Vercel Preview tests passed, including real Gemini reviews at desktop and emulated phone widths. See [verification](VERIFICATION.md) for the test scope and limitations.

## Changes from Round 1

The original repository comparison describes a React and Express plan with MongoDB and Gemini. This version uses Next.js route handlers with React on one origin, device-local guest storage and optional Gemini alongside local rules. These choices remove account setup and let users control when client text leaves the browser. Cross-device recovery remains unavailable.

## Credits and disclosure

- ChatGPT Codex assisted with this Round 2 code revision, test design, execution and documentation. Optional Gemini is a runtime review provider. Local tests simulate model responses. The deployed preview checks also used live Gemini with fictional client requests. Additional team AI tools and their uses await team confirmation.
- Bundled dependencies include [Inter](https://github.com/rsms/inter) via Fontsource and [Lucide](https://lucide.dev/) icons. The glass background is the existing `app/silk.webp`. Its creator, source and permission details and any additional artwork credits await team confirmation.
- Member names and individual contributions await confirmation from the team. Commit authorship alone does not establish a member’s role.

## Roadmap

1. Verify Gemini discovery with synthetic messages on a configured server and compare omissions against local results.
2. Check mobile downloads and WhatsApp handoff on physical Android and iOS devices.
3. Expand mixed-language detection, multi-deliverable parsing and reply coverage against team-approved examples.
