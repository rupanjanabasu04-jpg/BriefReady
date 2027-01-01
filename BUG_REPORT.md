# Stability audit · 1 January 2027

Baseline main `43104d1` passed the existing 94 unit and 35 Chromium tests plus storage checks. Comparing the 50 new request fixtures against the original parser exposed 10 exact task mismatches. The table groups related cases by cause. P0 means crash, loss or unusable workflow, P1 incorrect core behaviour, P2 interaction or accessibility and P3 polish. The last five rows were found during feature development.

| ID | Priority | Reproduce | Observed | Cause and correction | Verification |
| --- | --- | --- | --- | --- | --- |
| BR-01 | P1 | Review “Mobile app with live chat” or “Add subtitles” | Secondary or standalone task missing | Extend the task vocabulary to preserve each exact phrase. Eight cases cover this group. | Request matrix passed |
| BR-02 | P1 | Review “Write a blog post by 3 June” or “Edit two clips by 4 June” | Task included its deadline | Stop the action at the date boundary so each fact can change independently | Both cases passed |
| BR-03 | P1 | Review “Build a website with a budget of ₹5000 by 4 June.” | Site lost and whole line repeated as constraint and date | Extract price and date separately and continue parsing work | Mixed-field test passed |
| BR-04 | P1 | Review “Design a poster within three days. Budget around ₹5,000. Revisions included.” | Approximate amount appeared agreed and open terms disappeared | Detect uncertainty and short timelines and ask about revisions | Risk and generated text assertions passed |
| BR-05 | P1 | Review “I need a logo and maybe a poster later.” | Logo became conditional | Split before the optional clause | Only the logo can be bulk approved |
| BR-06 | P1 | Review “Add online payments. No payments.” or “Make a logo. No logo.” | Alias missed or generic duplicate prompt hid the contradiction | Compare equivalent payment wording and preserve conflicting evidence | Both conflict tests passed |
| BR-07 | P1 | Review “Make an app. No Apple branding.” | Substring comparison marked app as disputed | Compare whole words within exclusions | Exact task test passed |
| BR-08 | P1 | Change a five-page site to eight or three pages | No proposal during development | Compare quantities before suppressing repeated page facts | Both directions passed |
| BR-09 | P1 | Approve removal of the contact form and preview the reply again | Removal appeared twice | Skip already excluded items unless active work remains | Repeat-preview check passed |
| BR-10 | P2 | Press Enter on Start over, then Escape | Automatic dialog focus opened help and consumed Escape | Show keyboard help on Tab navigation and keep default dialog behaviour | 390 and 1440 px passed |
| BR-11 | P2 | Scroll to the last proposal and hover at tablet width | Scroll could cancel delayed help | Reposition visible help on scroll and exercise the control in view | 768 px passed |
| BR-12 | P2 | Scan the tablet reply control while help fades out | GitHub Actions caught an axe region violation missed locally | Mount help in a labelled region and immediately remove its accessibility exposure on dismissal | Added scans during display and after Escape. See latest branch checks. |

Twelve grouped issues reproduced and addressed, including nine P1 and three P2. No P0 or P3 findings in this inventory. The count excludes requested enhancements, external configuration and untested combinations. See [verification](VERIFICATION.md) for the scope of the checks. English rule coverage, browser storage availability and real-device integrations remain limitations.
