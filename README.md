# BriefReady

[Open the public guest workspace](https://briefready-sixth-sense.pottedmerit256.chatgpt.site/) · [Test results](https://github.com/rupanjanabasu04-jpg/BriefReady/actions/runs/52994189140)

Next.js App Router, React, TypeScript, Tailwind CSS, Radix Dialog, Dexie, Zod and Google GenAI.

Use Node 24. Run npm ci, npm run dev, then open http://localhost:3000. For production use npm run build and npm start. Vercel should use Next.js framework detection and its default output directory.

Use Try an example, review the source quote, add each agreed deliverable to the checklist, then open Brief or Questions to edit and copy. Remember draft enables IndexedDB on this device. Local analysis uses language rules and can miss unusual wording. Optional Gemini mode sends the initial request through app/api/review to Google. Set GEMINI_API_KEY and GEMINI_MODEL on the server before enabling a live provider test.

Run npm run lint, npm run check and npm test. The original regression suite covers local rules, the earlier provider adapter and simulated storage denial. Run npx playwright test with BASE_URL set to a running Next.js release. Install browsers with `npx playwright install chromium firefox webkit`. Set BASE_URL to http://127.0.0.1:3000 before running the Playwright suite.

The dist directory contains the shared local analysis functions and the archived guest UI. The old static client and API are retained for baseline comparisons. Only app, the shared styles and review module, and package/build inputs are sent to the Next.js preview.

## Workspace update

Start with Website redesign, Brand identity or Café menu in the sidebar. Use Ctrl/Command + Enter to review. Click the quoted words to trace a finding. A reply remains a proposal until you approve it. For the café sample, compare “Menu only for launch.” with “Include online ordering at launch.” These are narrow English rules. Check the results against the source before sharing. Ambiguous repeated phrases can require rewording.

The Next.js workspace now uses app/globals.css and locally bundled Inter. The glossy plum and rose artwork is bundled locally as app/silk.webp. The optional provider route requires server credentials. A local fallback is labelled in the UI. There is no live Gemini verification in this snapshot. The supported ordering reversal needs explicit approval. Review unusual clauses manually.

## Review workflow

[Open BriefReady](https://briefready-sixth-sense.vercel.app). Use the Review tab to inspect the exact wording and add, edit or reject a deliverable. Editing makes a fresh approval necessary. The Brief tab tracks completion separately. In Questions, place the cursor on a line and use the arrows to reorder it. Only the first five are shown initially. Copy uses the visible editor contents.

The local engine is English-language and rule based. Check inferred scope before sharing. Editing the free-text output can change its meaning independently of tracked decisions. A conflicting tracked change previews the affected lines and preserves custom wording. Review any retained custom text for obsolete decisions before sharing. Local storage is per browser. There are no accounts or cloud backup.

GitHub main carries the current release. The baseline/guest branch preserves the original static guest source. Earlier archive imports are snapshots because they contained no original Git objects. See BUILD.md for verification and release details.

## Feature inventory

| Screen | Available in the release | Current limits |
| --- | --- | --- |
| New brief | Paste a request, load one of three examples, review locally or opt into Gemini. Cancel an active provider request. | Up to 10,000 characters. English rules support common freelance work. A live Gemini result requires working credentials and quota. |
| Review scope | Trace findings to exact phrases, see exclusions, amend or reject deliverables, preview a reply and approve individual changes. | Repeated phrases need clarification. The reply parser recognises dates, page counts, ownership, sign-off and a narrow ordering example. Arbitrary scope reversals remain unsupported. |
| Project brief | Generate a checklist from approved work, tick completion, edit text, copy and restore generated wording. | Manual output text can differ from the decision record. A confirmed restore can replace manual changes. Undo covers the last approved reply. |
| Client questions | Show five questions first, expand the list, edit, move a line up or down and copy the current text. | Moving lines treats each newline as a question boundary. Clipboard denial selects the text for manual copying. |
| Remember draft | Opt into one IndexedDB draft, migrate an older saved review and detect stale writes across tabs. | Device and browser specific. No account, cloud sync or automatic conflict merge. Storage denial leaves memory editing available. |

## Architecture and changes from Round 1

1. The Next.js App Router renders the initial page. React handles editing in the browser. The shared English rules in `dist/review.js` and typed decision functions in `app/decisions.ts` produce findings, exclusions and outputs. Each supported quote has a source ID and offsets. Approval and completion are independent.
2. The browser runs default review locally. Optional Gemini review sends the initial message to `POST /api/review`. The Node handler checks Gemini proposals against the exact local quote, key and status. Only corroborated findings receive a Gemini label. A provider error or an unsupported confirmation triggers local fallback. An invalid or unavailable response leaves the local flow available. A caller can explicitly pass `mode: "rules"` for deterministic server extraction without Google. The key stays on the server.
3. The browser previews replies locally using `app/patches.ts`. The same logic is available to API clients at `POST /api/reply`. It checks source spans and decision IDs and returns proposals with the supplied base revision. No model call is needed. The browser rechecks the current revision, IDs and reply before applying a proposal. The server holds no authoritative project history.
4. Dexie stores a single opted-in draft in IndexedDB. A transaction compares the last observed write stamp before overwriting an existing draft. On conflict, copy the current edits and reload.

| Round 1 proposal | Shipped implementation | Reason |
| --- | --- | --- |
| React frontend and separate Express backend | React with Next.js route handlers deployed together on Vercel | A shared origin and shared validation code simplify anonymous review and deployment. |
| MongoDB for saved briefs | Browser IndexedDB via Dexie | Guest users can save locally without accounts or a server copy of every request. Cross-device recovery remains a tradeoff. |
| Gemini for extraction | Optional Gemini plus deterministic local review | Users can choose when to send a request externally. Local review remains usable after the page loads when the provider is unavailable. |

To verify the guest workflow, use `npm ci`, `npm run check`, `npm run lint`, `npm test`, then `npm run build`. Run `npm start` and use a second terminal for `npx playwright test`. Provider fixtures are simulated. These checks cannot establish live model availability.


## Review candidate

Use **Propose selected text** on a unique part of the original request to create a manually labelled suggestion. Approve that suggestion separately. For competing dates in separate clauses, **Use this deadline** prompts before choosing. For an ordering change, preview “Menu only for launch.” and then “Include online ordering at launch.” Approve each separately. The reply history retains both messages. **Save .txt** downloads exactly the visible editor text. A confirmed reset removes the local copy in the active browser. Storage and clipboard failures are surfaced in the workspace.

## Production targets

- Next.js on Vercel uses the repository root, Node 24, npm ci, npm run build and automatic output detection. Keep the optional Gemini variables in server settings. For a provider check, use fictional input and verify a Gemini match before claiming provider availability.
- For a Worker host run `node hosting/build.mjs` and `node hosting/check.mjs` after the production build. Publish `hosting/output/server/index.js` as an ES module with the optional environment bindings in .env.example. The adapter serves the same generated page and immutable assets. The two POST routes share the Next handlers. Rebuild if the page, assets or API change.
- Bind the Worker to D1 as DB and apply drizzle/0000_request_limits.sql before serving API requests. Worker counters are shared across instances. Next.js uses per-process limits in one-minute windows. Allow up to 30 calls per route and 8 provider attempts per client. Configure a shared limit on the hosting platform before enabling a paid provider at scale. No client content is logged by application code.
- Deploying on another origin leaves existing drafts in the original browser origin. Export before switching. Before promotion record the previous deployment, check the public guest workflow, review, undo and export, then verify the exact deployed version. Restore the previous working version through the hosting dashboard if checks fail.

## Roadmap

1. Test reusable project templates and rich exports against five briefs. Keep every exclusion and checklist state intact.
2. Offer opt-in accounts for cross-device recovery. Verify ten round trips without losing an edit.
3. Add team review with a named reviewer, timestamp and source for every change in a two-person pilot.

## Published guest app

[Open BriefReady](https://briefready-sixth-sense.pottedmerit256.chatgpt.site) · [Release history](https://github.com/rupanjanabasu04-jpg/BriefReady/pull/1)

The public deployment uses the Worker target. The existing Vercel site remains separate. Gemini is unconfigured on the new deployment. Use local review for the verified workflow. See [release evidence](VERIFICATION.md).
