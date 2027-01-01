# BriefReady verification

[Official website](https://briefready-sixth-sense.vercel.app/) · [Audited commit](https://github.com/rupanjanabasu04-jpg/BriefReady/commit/1d6a6e45aa5b7ffc67f1c1e448fdaad10c9fb84c) · [Issue inventory](BUG_REPORT.md)

## Final audit · 1 January 2027

The audit corrected three issues. Requests such as “Need a logo with no website” now keep the logo in scope. Equivalent page counts such as “five-page” and “5 pages” no longer conflict. The request field stays read-only during startup until the app can process typed text. Six unit tests and one browser test cover these scenarios and related cases, including approval and undo of a “10 pages” reply.

| Check | Result on 1d6a6e4 |
| --- | --- |
| Build and code checks | ESLint, TypeScript, Next.js production build, storage and Worker checks passed |
| Vitest | 209 of 209 passed across seven files |
| Playwright | 42 Chromium and one Firefox test passed together. One WebKit test passed separately using headless WebKit with software rendering. |
| Local HTTP | 12 checks passed, covering malformed input, size limits, unsupported modes and methods, missing configuration, invalid decision references and valid reviews |
| [Vercel Preview](https://briefready-sixth-sense-n422nfti3-sixth-sense2.vercel.app/) | Four checks passed. Two live Gemini requests returned HTTP 200 with matching evidence at 1440 and 390 CSS pixels. The other checks covered all five examples and the exclusion, page count and reply cases. |

Browser checks covered 320–1920 CSS pixels, keyboard and touch controls, automated accessibility scans, saved briefs, opt-in autosave, readiness, risk alerts, reply changes, recovery, copy and exports. Local tests simulated provider failures and reconnection. The preview tests used a temporary local relay to reach the protected deployment. Phone checks used emulation. Messaging checks inspected the handoff links without sending messages. These counts cover overlapping workflows.

The production rollback point recorded before this release was deployment `dpl_AUWudgo5CGu7pr6mBzbsDAFbiziT` at commit `25c4f71`.

## Earlier stability branch audit

The following results describe earlier revisions and are retained for comparison.

## Failures first

Before editing, main `43104d1` passed storage, 94 Vitest checks and 35 Chromium tests. A separate comparison used exactly the 50 messages and expected confirmed task phrases in [the new unit suite](tests/stability.test.ts). Main matched 40/50. It missed eight features or assets and included deadlines in two writing or editing tasks. The revised parser matched 50/50. This measures those fixtures alone.

During implementation, page-count changes were suppressed, a removal could repeat, dialog Escape was intercepted and a tablet hover check failed. The [issue inventory](BUG_REPORT.md) records fixes and reproductions. No original tests were removed or weakened.

The first [GitHub run](https://github.com/rupanjanabasu04-jpg/BriefReady/actions/runs/53109232672) passed 41 of 42 browser checks. A Chromium accessibility scan caught a tooltip outside a landmark during its exit transition. The follow-up adds a labelled help region, hides it from assistive technology on dismissal and scans both visible and dismissed states. See [branch checks](https://github.com/rupanjanabasu04-jpg/BriefReady/actions?query=branch%3Afix%2Fround2-stability) for the rerun.

## Checks on the feature branch

| Check | Local result |
| --- | --- |
| TypeScript, ESLint and Next.js production build | Passed with Node 24.24.0 |
| Storage and Vitest | Storage script passed and 201 tests passed across seven files |
| Rule coverage | 50 project requests, 15 invalid inputs, 20 reply cases, 10 false-positive controls and targeted regressions |
| Chromium 158 production browser checks | 39 checks plus a separate end-to-end journey passed |
| Responsive checks | 320, 360, 390, 412, 768, 1024, 1280, 1440 and 1920 CSS px checked for document overflow on entry and comparison |
| Accessibility | Automated axe checks on the guest workflow and expanded review, keyboard quote links, Tab help, Escape, disabled hover, touch guide, reduced motion and zoom passed |
| Storage and output | Refresh, opt-in draft and named saves, recovery after failed writes, selective approval, pending, rejection, Undo, clipboard, TXT, print, PDF and intercepted sharing checked |
| Worker adapter | Local page, static assets, review and reply routes, missing credentials, shared counters, expiry, route separation and storage error checks passed |

[Browser checks](stability.spec.js) include an edited café project, ₹15,000 in PDF text, the restored date question, WhatsApp and email URL values and retention of a saved copy after reset. The private standalone preview was also opened in Chromium at 390 and 1440 px. Both showed three proposals and supported approval and Undo without HTTP requests during the test.

For a small parser timing sample, Node ran the 50 fixture strings 20 times in sequence after a first pass. One local run took 21.6 ms on main and 21.0 ms on this branch. These are 1,000 in-memory calls per version. They exclude rendering and network work, and the difference is too small to support a speed claim.

## Reproduce and interpret

Run `npm ci`, `npm run check`, `npm run lint`, `npm test`, `npm run build`, `node hosting/build.mjs` and `node hosting/check.mjs`. Install Playwright browsers and start the production app. In a second terminal run `BASE_URL=http://127.0.0.1:3000 npx playwright test`. Set `BR_EVIDENCE` to a writable folder to capture workflow images.

[Architecture and rules](README.md) describe how tracked decisions feed the checklist, current questions and previews. Readiness divides passed checks by applicable checks. Risks group conflicting or uncertain evidence by severity and question. Approval validates the current source and revision. Optional saving retains messages on the device. Only an opted-in provider review sends the original request and candidate phrases to Google.

Tests used synthetic text and simulated provider responses or missing credentials. No live Gemini or production database test was made. Sharing links were intercepted and no messages sent. Viewports and touch were emulated. Physical phones, installed sharing apps, full screen-reader review, all fonts and every free-form sentence remain unverified. Team credits and artwork provenance still require confirmation. Suitable for a supervised demo with local review. Public release remains pending approval.

---

# Archived glass dashboard verification · 1 January 2027

[Existing public guest app](https://briefready-sixth-sense.moderndace128.chatgpt.site/) · [Architecture, API contracts, privacy, Round 1 comparison, credits and roadmap](README.md)

Branch `design/glass-dashboard`, based on `e2d2e41`. The existing public page returned BriefReady HTML. Results below refer to a local production build of the branch changes. Nothing in this report certifies a new deployment.

## Failures recorded before changes

The first run of the new cases on the original code passed 12 of 26 and failed 14. All five client replies passed. The additional provider test returned HTTP 502 for a new, exact task phrase.

| Original request or fixture | Original failure | Expected outcome |
| --- | --- | --- |
| Need a portfolio site | Two tasks | One “portfolio site” |
| Android app | Lost platform | Preserve “Android app” |
| Create two posters | Missed quantity and plural | “two posters” |
| Make 5 Instagram posts | Missed task | “5 Instagram posts” |
| Social posts | Missed task | “Social posts” |
| Edit my wedding video | Missed task | Keep editing instruction |
| Write a blog post | Reduced to “blog” | Keep writing instruction |
| Draft an article on robotics | Missed task | Keep topic and action |
| Create a 10-slide presentation | Missed task | Preserve slide count |
| Raina Dey, Hello there, asdf random xyz, 123456 | Four non-requests generated review rows | Stay in the editor with an example |
| Draw a sundial. No payments. Maybe a clock later. | Unmatched Gemini task discarded | Offer only “sundial” and require individual approval |

The system Chromium launcher pointed to a missing binary and the Playwright browser download returned HTTP 403. The first browser launch failures occurred before the app opened. A separate Chromium 158 headless binary supplied via @sparticuz/chromium was used for the successful runs without changing project dependencies.

## Reproduction and results

Node 24.24.0, Linux, clean installation from package-lock.json. No live provider key was used.

| Check | Observation |
| --- | --- |
| npm run check and npm run lint | Both exited successfully |
| npm test | Storage regression and 94 Vitest cases passed across six files |
| npm run build | Next.js production build passed with the home page and three API routes |
| node hosting/build.mjs and node hosting/check.mjs | Passed page, asset, rules, reply, expected missing-key 503, private path and shared quota tests. Node emitted a module-type warning. |
| Playwright Chromium | 35 passed, including individual Gemini approval and edited request recovery |
| Standalone local preview | Loaded at 390 and 1440 CSS pixels. A portfolio site was approved and appeared once in the brief. No HTTP requests observed during this flow. |

The [request and reply tests](tests/round2.test.ts) contain all 20 inputs and expected phrases. Each input runs through local extraction and a second API case with a simulated Google client. Four invalid inputs stop before the provider call. The remaining fixtures return known quotes to test integration, not model accuracy. A separate discovery case rejects changed case, invented wording, conditional work and excluded payments. Six extra cases cover greetings, polite wording, channel placement, a single landing page, writing website copy and urgency alongside a specific date.

| Client reply | Expected proposal |
| --- | --- |
| Launch on 3 May. | Deadline |
| Use five pages. | Page count |
| We'll supply the copy. | Content owner |
| Done when the form works. | Sign-off |
| Menu only for launch. | Exclude optional online ordering |

All five produced proposals and recorded the exact reply only upon approval. The browser suite additionally checks approval and Undo.

## Browser scope

Use a running local production server. With Playwright Chromium installed, run the following in a second shell. Set CHROMIUM_PATH to an alternative Chromium executable if needed.

```sh
BASE_URL=http://127.0.0.1:3000 npx playwright test --project chromium
```

- [Round 2 checks](round2.spec.js) use a 1440 px laptop viewport and a 390 px touch-enabled mobile viewport. Keyboard actions include Ctrl + Enter, Enter and Escape. The tests trace a quote, detect conflicting dates, block an excluded label, approve and undo a reply, reload saved text, compare clipboard contents, inspect PDF bytes and check the encoded WhatsApp destination. The handoff is intercepted before anything is sent.
- The wider suite exercises 320, 390, 768 and 1440 px layouts, keyboard focus, reduced motion, zoom, axe scans, editing, named briefs, storage denial, stale writes, reset, offline behavior and simulated provider failures. See also [sharing](share.spec.js) and [recovery](recovery.spec.js).
- The app uses local JavaScript and React for normal review. Only opt-in Gemini review forwards request text and candidate quotes through the server to Google. See the [README](README.md) for API details and browser storage boundaries.

## Remaining evidence

No physical handset, live Gemini response, delivered WhatsApp message, Firefox or WebKit run, independent user feedback or live Round 2 release is claimed here. Validate real-device downloads, provider access and unusual language before broad use. Team contributions, additional AI use and artwork attribution need team confirmation. Earlier reports below describe other releases.

---

# Release verification · 31 December 2026

[Published guest app](https://briefready-sixth-sense.moderndace128.chatgpt.site) · [GitHub checks](https://github.com/rupanjanabasu04-jpg/BriefReady/actions/runs/52974145540) · [PR 1](https://github.com/rupanjanabasu04-jpg/BriefReady/pull/1)

Application commit cc5cd1f9a92a6ae746e384296f64b48afe6ff5f0 on feature/sage-review. The subsequent documentation update leaves the deployed code unchanged. Upstream baseline 6514d0a passed 22 Vitest checks before edits.

## Executed

Clean dependency installation with the lockfile, ESLint, TypeScript, legacy storage assertions and Next.js production build passed on Node 24. All 29 Vitest cases and 15 Playwright cases passed in the final local run. GitHub Actions run 52974145540 succeeded on the application commit. The Worker check verified the page, referenced asset bytes, local review, reply, missing credentials and a private path. Static assets contained no Gemini variable name or Google key pattern. This was a limited check, not a security audit.

| Test | Input and expected result | Observed |
| --- | --- | --- |
| Public Chrome session, guest review | Build a website for Dawn Studio. No login. Launch on 1 May. | Approved website appeared and login stayed outside scope. |
| Public Chrome session, reply | Launch on 7 June. We supply the copy. Approve only the date. | 7 June appeared, ownership stayed open. Undo restored 1 May. Refresh returned to guest entry. |
| Public HTTPS | GET / and POST to /api/review in rules mode and /api/reply with a 1 May reply | All 200. Website evidence and a date patch returned. The HTML build ID and asset references matched. Hosting added script markup before the closing body tag. |
| Chromium | Four views at 320, 390, 768, 1440 px, keyboard, zoom and reduced motion | Layout tests passed and axe found no violations on the four scanned views. |
| Firefox, WebKit and Chromium | Website, date change, other question pending, resize brief to four widths and undo | Passed in each engine. |
| Client recovery | Old draft, refused write, competing tab, reload and reset | Chromium passed. Forced Gemini errors and offline mode retained usable local review. |
| Export | Edited brief and questions, clipboard denial, manual approval and downloaded text | Clipboard and file contents matched. Denial selected text for manual copy. |
| API and state | Exact spans, duplicates, unsupported model result, stale revision, body limits, throttling and scope reversal | Passed with deterministic inputs or simulated model responses. |

Initial test runs used an unavailable system browser, then a Chromium launch override affected other engines. Separate projects fixed the timeouts. The over-limit test originally matched the framework announcement as well as the form error. Scoping the selector to the form fixed it. No test failures remain in the final run.

## Limitations

Gemini has no live credential or quota verification. Set GEMINI_API_KEY and GEMINI_MODEL in server bindings only, redeploy and verify a synthetic match. Per-process throttling is not a shared quota. No physical phone, independent review, authenticated workspace, cloud database, event submission, Vercel promotion or full penetration test was performed. Browser drafts are local to each origin. English heuristics can miss unusual phrasing. Manual entries require a unique source phrase. Only supported replies are matched. Review every output before sharing.

## Plum dashboard release · 31 December 2026

Based on the guest release plus the shared quota and undo fixes at 1c5b636. Node 24 production build, lint, type checking, storage regression and 32 Vitest tests passed. All 14 Chromium cases passed across the main run and a rerun of quality.spec.js after updating its retired SVG selector. The replacement checks the bundled artwork and reduced motion. Layouts checked at 320, 390, 768 and 1440 CSS pixels and 200% zoom. Automated accessibility checks covered entry, scope, brief and questions. Local Worker tests exercised the D1 migration with SQLite, counter isolation, expiry and missing storage. No live Gemini credential was used. Firefox and WebKit downloads were blocked locally. The GitHub workflow includes those engines.

A manual conflict now shows the changed lines before applying. Custom wording survives a confirmed merge. Review retained free text after changing tracked decisions.
