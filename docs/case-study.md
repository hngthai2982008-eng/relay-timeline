# Keeping a release schedule after refresh

## Problem

The original Relay preview could demonstrate a handoff, but every edit vanished on refresh. Giving that same preview a shared database would also turn a harmless sample reset into a potential data loss event.

## Design decision

The landing page keeps its three sample projects in memory. A separate signed-in workspace owns the durable calendar. The two experiences share typography, the warm background, a strong grid, cobalt actions and color-coded task bars. The saved workspace uses actual calendar dates and can begin with an empty team or an empty project.

![The public sample schedule](images/landing.png)

## One edit, two independent checks

An editor shifts a four-day review from 16 May to 18 May. The service derives membership from the session and checks the requested change. PostgreSQL also evaluates team and role policies under the restricted application login. A viewer sees the same dates but cannot write. A different team receives a generic missing-resource response.

A task version travels with the edit. If a second editor updates the task first, the rejected save returns a schedule snapshot. This lets the comparison name even a newly added predecessor. Keeping a title change carries forward the saved dependency unless the editor also changed that field. A second save is explicit. If the task was deleted, Relay removes the bar and leaves the draft available to copy.

An editor might lose the confirmation of a successful save, revise the draft and submit it again. A shared request key prevents duplicate records, but an older request can still arrive last. Relay numbers submissions from each creation form and stores the highest successful number with the record ID. Tests deliver the original draft after the revision, including when the revision is the first request to reach the server. The saved project name or task details survive reload.

![A conflict with a newly added predecessor](images/conflict.png)

## How to judge it

The [demo](demo.md) exercises the same edit as the automated browser scenario. The [verification record](verification.md) covers the SQL checks, request-level denials, concurrent saves and production browser evidence. The policy mutation test makes the SQL checks falsifiable by removing one protection at a time in a disposable database.

## Tradeoffs

A per-project lock makes checks across dependent tasks straightforward. This limits concurrent writes within a single large schedule. Dates use whole calendar days and each task can have one predecessor. A compact bar has a minimum visual width for pointer input. Its center moves the task and a separate grip at its right edge resizes it. At the end of a long range the bar shifts inward so the grip stays visible. The displayed dates and editor are more precise than the bar width on very long schedules.

The seeded passwords and roles are for local evaluation. A hosted product would need its own enrollment, recovery, operational monitoring and data-retention design. No production deployment, user study or business impact was measured.
