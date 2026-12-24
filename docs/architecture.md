# How a timeline change is saved

```mermaid
flowchart TD
  Preview["/ · sample timeline"] --> Memory["React state"]
  Reset["Reset sample data"] --> Memory
  Form["/sign-in · email and password"] --> Auth["Better Auth"]
  Auth --> Sessions[("PostgreSQL sessions")]
  Board["/app/projects/[id] · form, pointer or keyboard"] --> Route["JSON route handler"]
  Route --> Auth
  Route --> Service["Project service · membership and role"]
  Service --> Tx["pg transaction · local user ID · project lock"]
  Tx --> DB[("PostgreSQL · team and role policies")]
  DB --> Version{"Same task version?"}
  Version -->|Yes| Save["New dates and incremented version"]
  Version -->|No| Review["409 · saved task and schedule at conflict"]
  Version -->|Task deleted| Gone["404 · reconcile schedule and keep draft for copying"]
  Gone --> Board
  Review --> Board
  Save --> Board
```

## Boundaries

The public preview clones three fictional schedules into React. Reloading or resetting discards its edits. Only the theme preference is written to browser storage. The sign-in form calls Better Auth's email endpoint. Public registration is disabled. The library stores sessions in PostgreSQL. Signing out invalidates the session.

The project pages read the session on the server. Every JSON handler repeats this check, and writes also verify the request origin and JSON content type. The service gets the user ID from the session, reads the one active membership and checks its role. Clients cannot choose a team through a request body. An account with no membership sees an explanation on the projects page. Its project API returns 404. API responses carry `Cache-Control: no-store`. Pages use a no-referrer policy, disable MIME sniffing and deny framing.

The runner initializes a dedicated loopback cluster. Its administrative connection creates the restricted login, applies numbered SQL files and seeds fictional records. Only the runner needs the local administrator key. The application uses a bounded pg pool configured by `DATABASE_URL`. The runtime role owns no application tables and lacks superuser and RLS bypass privileges. It has read access to the identity records required by Better Auth and write access to sessions. It cannot grant memberships.

Each project transaction sets `relay.user_id` through `set_config` with transaction-local scope. A missing identity yields no domain rows. Membership, team, project, task and creation-request policies enforce the boundary. SQL tests connect as the actual application role. Always keep the database connection private. A direct database client with the application password could choose a different transaction identity. RLS depends on the server establishing that identity from a verified session.

## Retrying creation

Each project or task creation form sends a UUID (`requestKey`) and an integer (`attempt`) starting at 1. Every new submit in that form increments the number, including retries after a lost response. A key requires an attempt from 1 through 2,147,483,647. A missing or invalid number returns HTTP 400. Keyless API submissions are independent creates. Refreshing the page discards the form key.

PostgreSQL serializes each team, user and key combination using a primary key and a row lock. A task key is bound to its project. Only the originating member with write access can read the mapping. The record ID and highest successful attempt commit in the same transaction as the save. If attempt 2 arrives first, it creates the row. Attempt 1 can no longer change it.

An equal or lower attempt returns the saved record when the submitted values match. Different values return HTTP 409 with the latest record and schedule. Neither case writes changes. A higher attempt may revise the same record. Even if its contents match, it advances the counter without incrementing the task version. An intervening task edit by another session requires conflict review before a newer attempt can update it.

When a task creation retry conflicts, the 409 response includes `highestAttempt`, the number of the last submission the server applied for that key. The open form keeps its submitted drafts in memory by number. “Keep my draft for review” compares the current fields with that saved submission, even if a later submission never reached the server. This preserves deliberate changes back to one day or no predecessor alongside a colleague’s edits to other fields.

Deleting a task retains the mapping, so a late retry gets 404 and cannot recreate it. Mappings have no automatic expiry in this local demo. A hosted version would need an expiry policy with a defined retry window.

## Dates and concurrent writes

PostgreSQL stores a calendar date plus a duration of 1–3650 days. The API returns dates as ISO text. Arithmetic uses UTC day boundaries without converting through local midnight. The inclusive end is the start plus duration minus one. A predecessor must finish before the next task starts, so a valid chain cannot contain a cycle. The service checks both upstream and downstream dates and rejects deletion of a referenced task.

A task write locks one project row, then reads the latest schedule. This keeps dependency checks consistent when two related tasks change together. An edit or deletion carries the version the editor saw. When that task still exists and its version differs, the API returns HTTP 409 with the saved task and the schedule from the same locked read. The form shows the saved predecessor even if it was added after load. Loading the latest replaces the draft. Keeping the draft merges its changed fields onto that saved version and requires another explicit save. A further change can cause another conflict. A missing task in an accessible project returns 404 with the refreshed task list. The board drops the row and leaves the draft available to copy. A missing or inaccessible project returns a generic 404. The board does not subscribe to live changes.

Distinct arrow presses on one bar queue behind its in-flight save. Each step uses the previous response’s version. The queue stops on a failed write. Held-key auto-repeat is ignored. The coarse project lock and whole-project reads suit short demonstration timelines. Large workspaces would need pagination and narrower locking.

## Isolation and verification

The sample timeline, saved demo and test data have separate lifecycles. The local demo runs on ports 4310 and 55310. Each database-backed test command creates a fresh cluster on 55311 with a different password and a database named `relay_test`. Production browser checks start a temporary server on 4311. Each run migrates twice and stops the processes it owns. A separate mutation check intentionally drops two restrictive policies on that temporary cluster and requires the same denial assertions to fail.

The migration runner records file names and SHA-256 checksums with normalized line endings. It serializes migrations using a transaction-scoped advisory lock and rejects missing or changed migration files. Add a new numbered SQL file for subsequent changes.
