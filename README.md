# BriefReady

Next.js App Router, React, TypeScript, Tailwind CSS, Radix Dialog, Dexie, Zod and Google GenAI.

Use Node 24. Run npm ci, npm run dev, then open http://localhost:3000. For production use npm run build and npm start. Vercel should use Next.js framework detection and its default output directory.

Use Try an example, review the source quote, add each agreed deliverable to the checklist, then open Brief or Questions to edit and copy. Remember draft enables IndexedDB on this device. Local analysis uses language rules and can miss unusual wording. Optional Gemini mode sends the initial request through app/api/review to Google. Set GEMINI_API_KEY and GEMINI_MODEL on the server before enabling a live provider test.

Run npm run lint, npm run check and npm test. The original regression suite covers local rules, the earlier provider adapter and simulated storage denial. Run npx playwright test guest.spec.js with BASE_URL set to a running Next.js release. Install Chromium via npx playwright install chromium if necessary.

The dist directory contains the shared local analysis functions and the archived guest UI. The old static client and API are retained for baseline comparisons. Only app, the shared styles and review module, and package/build inputs are sent to the Next.js preview.

## Workspace update

Start with Website redesign, Brand identity or Café menu in the sidebar. Use Ctrl/Command + Enter to review. Click the quoted words to trace a finding. A reply remains a proposal until you approve it. For the café sample, compare “Menu only for launch.” with “Include online ordering at launch.” These are narrow English rules. Check the results against the source before sharing. Ambiguous repeated phrases can require rewording.

The Next.js workspace now uses app/globals.css and locally bundled Instrument fonts. The illustrated cover lives in app/Cover.tsx. The optional provider route requires server credentials. A local fallback is labelled in the UI. There is no live Gemini verification in this snapshot. Revision-based server reply validation, general scope reversals, full accessibility testing and cross-browser checks remain open.

## Review workflow

[Open BriefReady](https://briefready-sixth-sense.vercel.app). Use the Review tab to inspect the exact wording and add, edit or reject a deliverable. Editing makes a fresh approval necessary. The Brief tab tracks completion separately. In Questions, place the cursor on a line and use the arrows to reorder it. Only the first five are shown initially. Copy uses the visible editor contents.

The local engine is English-language and rule based. Check inferred scope before sharing. Editing the free-text output can change its meaning independently of tracked decisions. A conflicting tracked change asks before restoring generated text. Copy manual changes before choosing to restore. Local storage is per browser. There are no accounts or cloud backup.

GitHub main carries the current release. The baseline/guest branch preserves the original static guest source. Earlier archive imports are snapshots because they contained no original Git objects. See BUILD.md for verification and release details.
