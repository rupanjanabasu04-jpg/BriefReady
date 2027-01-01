# BriefReady · Hackathon Round 2

[Existing live guest app](https://briefready-sixth-sense.pottedmerit256.chatgpt.site/) · [Round 2 branch](https://github.com/rupanjanabasu04-jpg/BriefReady/tree/design/glass-dashboard) · [Verification and failures](VERIFICATION.md)

The live link points to the earlier release. This branch is for review. No merge or deployment has been requested for this revision.

BriefReady helps freelancers turn client messages into an agreed checklist and questions they can send back. No account is required.

## Try it

1. **Paste** “Need a portfolio site. No login. Launch on 3 May. Launch on 8 May.”
2. **Check** the quote for “portfolio site”. Add that single task to the checklist. Login stays outside scope. Resolve the conflicting dates only after checking with the client.
3. **Send questions** from Questions. Edit the text before copying it or opening WhatsApp or email. Try “Launch on 3 May.” in Client reply. Preview the change, approve it and try Undo.

Confirmed means the request states it clearly. Unclear means a decision is needed. Missing means a detail was left out. Excluded records work the client ruled out. A task enters the brief after approval. Marking a task complete is a separate action.

Use Ctrl or Command + Enter to review. Click a quote to highlight its source. For a missed task, select a unique phrase in the original and choose **Add a missed point**. Check any manual edits before sharing. **Start over** asks before clearing an active workspace and leaves named briefs in place.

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
| POST `/api/reply` | Accepts request text, rows, optional exclusions, prior replies, revision and reply. Returns proposed changes after validating references. The UI previews replies locally. |

The Next.js server limits requests per process. The optional Worker adapter in `hosting/` uses D1 for shared rate counters via `drizzle/0000_request_limits.sql`. See [build notes](BUILD.md) for earlier release context.

## Privacy and limits

Local review works after the page loads, including offline. Loading the app and checking provider availability do not submit client text. When enabled, Gemini sends the entire initial message and candidate phrases through the server to Google. Remove private details first. Replies and edited outputs stay in the browser unless you share them. WhatsApp and email open with the selected output in the URL. Review it before sending.

Storage is optional, local to the browser and origin, and can be cleared or denied. Wait for **Saved** or export a copy before leaving. Unsaved edits and the temporary restore option can disappear on reload. There is no cloud backup. On shared devices, remove saved work when done.

Requests and replies are limited to 10,000 characters each. English recognition is heuristic. Short ambiguous phrases, mixed languages, repeated quotes and multi-part requests can yield missed or incorrect findings. A matching quote cannot establish client intent. Supported reply updates include dates, page counts, ownership, sign-off and specific menu-ordering reversals. Edited free text can diverge from tracked decisions. The question editor starts with up to five questions. Check expanded questions and exports before sending.

## Changes from Round 1

The original repository comparison describes a React and Express plan with MongoDB and Gemini. This version uses Next.js route handlers with React on one origin, device-local guest storage and optional Gemini alongside local rules. These choices remove account setup and let users control when client text leaves the browser. Cross-device recovery remains unavailable.

## Credits and disclosure

- ChatGPT Codex assisted with this Round 2 code revision, test design, execution and documentation. Optional Gemini is a runtime review provider. Tests here used simulated model responses. Additional team AI tools and their uses await team confirmation.
- Bundled dependencies include [Inter](https://github.com/rsms/inter) via Fontsource and [Lucide](https://lucide.dev/) icons. The glass background is the existing `app/silk.webp`. Its creator, source and permission details and any additional artwork credits await team confirmation.
- Member names and individual contributions await confirmation from the team. Commit authorship alone does not establish a member’s role.

## Roadmap

1. Verify Gemini discovery with synthetic messages on a configured server and compare omissions against local results.
2. Check mobile downloads and WhatsApp handoff on physical Android and iOS devices.
3. Expand mixed-language detection, multi-deliverable parsing and reply coverage against team-approved examples.
