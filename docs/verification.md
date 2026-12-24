# Local verification

The production build ran on 24 December 2026 on Windows 11 x64 with Node.js 24.21.0, npm 11.19.0, Next.js 16.5.3 and embedded-postgres 19.0.0-beta.20. Browser checks used headless Chrome 159.0.8154.113, one Playwright worker and fictional records on loopback.

## What was checked

| Area | Observed result |
| --- | --- |
| Build prerequisites | A clean build without setup failed while rendering `/app`. The workflow now runs setup before verification. The runner records three migrations and checks them twice on each new test database. |
| Static and unit checks | Lint, generated route types, TypeScript and production compilation passed. Four unit tests covered date boundaries, leap years, daylight-saving weeks, the one-day minimum, dependencies and pricing. |
| Creation retries | The browser discarded a successful server response for a task and a project. Saving an edited draft in the same form kept one record with the original ID and new values. Concurrent submissions with one key and identical inputs returned the same record. For both projects and tasks, requests delivered as 1, 2, 1 or 2, 1 preserved the contents saved by attempt 2. Equal or lower numbers with different values returned 409. Missing or invalid numbers with a key returned 400. Other users and teams received independent records. |
| Draft review after a lost response | After another editor renamed the task, keeping the draft preserved the new title, a one-day duration and no predecessor. Saving and reloading confirmed all three values. The same result held when an intermediate retry never reached the server. When the original author changed nothing, the colleague’s new title and the original three-day duration survived the next save and reload. |
| Stale tasks | Two writes from the same version yielded one 200 and one 409. Both conflict choices resolved a new predecessor by name. Keeping a title edit preserved the updated predecessor and duration after reload. A remote deletion returned 404, preserved the text and removed the obsolete bar. |
| Input and navigation | Names and titles containing a null character returned 400. An unassigned account saw a plain page and received 404 from the API. A delayed project link showed progress. Page and API response headers were checked. |
| Timeline | Mouse and emulated touch center drags moved a one-day bar, the resize grip stayed inside the track and the last supported date had no repeated ticks. Two quick Right presses survived a delayed first request. A form save focused the bar. The minimum duration used singular wording. Sample reset left saved dates unchanged. |
| Access boundaries | A viewer had no editing controls and received 403 on writes. A different team received 404 for the protected project and its tasks. SQL assertions exercised restricted reads and writes under transaction-local identities. |
| Policy sensitivity | Removing the task editor restriction changed the viewer update count from 0 to 1. Removing the team restriction changed the other team's task read count from 0 to 1. The mutation command requires both specific failures on its temporary database. |

The production browser suite contains 26 tests in [the original scenarios](../tests/browser/acceptance.spec.ts) and [the regression scenarios](../tests/browser/acceptance2.spec.ts). The SQL checks are in [policies.mjs](../tests/policies.mjs).

## Accessibility scope

Four routes were checked at 360, 390, 768 and 1440 CSS pixels in both light and dark themes with reduced motion enabled. Those 32 resting page states had no document-level horizontal overflow, console errors or serious or critical axe findings. The narrow public sample scrolls inside its own grid.

Two additional scans at 390 px in dark mode covered the open [locked Studio annual estimate](images/annual-dark.png) and [live demo](images/demo-dark.png). Neither had a serious or critical axe finding. The tests check focus entry, Tab and Shift+Tab, Escape and return to the opener. Switching to monthly billing cleared the annual confirmation. The risk-chain jump completed without a smooth scroll under reduced motion.

The [conflict comparison](images/conflict.png) and [account without a team](images/no-team.png) have separate functional checks. At all four widths, the board alert had space above the timeline card both with the form open and after a keyboard error with the form closed. These screens were outside the axe sample. Physical touchscreens, screen-reader output, other browser engines and deployment were not tested.

## Lighthouse

Lighthouse 13.9.1 measured the production landing page three times in sequence on the same build. Each run used a fresh local database and server. The mobile simulation used a 412 × 823 CSS pixel viewport, a device scale factor of 1.75, a 150 ms round trip, 1,638.4 Kbps throughput and 4× CPU slowdown. The CPU column shows host utilization during the second before each audit command started.

| Run | UTC | CPU | Performance | Accessibility | Best practices | SEO | FCP | LCP | TBT | CLS |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 10:43:08 | 20.6% | 100 | 100 | 100 | 100 | 0.9 s | 0.9 s | 50 ms | 0 |
| 2 | 10:43:31 | 20.7% | 100 | 100 | 100 | 100 | 0.9 s | 0.9 s | 90 ms | 0 |
| 3 | 10:43:56 | 11.6% | 99 | 100 | 100 | 100 | 0.9 s | 0.9 s | 90 ms | 0 |

All three runs met the targets of 90 for performance and 95 for each other category. These are local lab measurements. Field performance and signed-in pages were outside the Lighthouse sample.

Nine earlier runs of the same page scored 83 to 100 for performance, and the two lowest scores, 83 and 86, were measured while two other heavy jobs were running.

npm reports the pinned ESLint 9 release as deprecated and warns about install scripts for the embedded database and esbuild. These warnings did not prevent local installation.
