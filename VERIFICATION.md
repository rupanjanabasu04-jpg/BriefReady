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
