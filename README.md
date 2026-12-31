# BriefReady
Round 2 working build. Serve dist with any static server, for example python3 -m http.server 8080 --directory dist. Run node test.cjs for local review checks.
The browser extracts common English project terms and date patterns, groups questions and lets reviewers edit and copy results. Review every suggestion. This rule-based version has limited vocabulary, date and negation handling. It uses optional local storage, with no API credentials. The production model route and cross-browser acceptance tests are pending.

## Optional server review
Deploy the repository root to Vercel with output directory dist and framework Other. Configure GEMINI_API_KEY as a server-side production variable and select a supported structured-output model via GEMINI_MODEL. Redeploy after configuration. Local review works independently. Opting into Gemini sends the initial message to the provider through api/review.js. Replies are processed locally. Run node --test server.test.cjs for simulated provider checks.
