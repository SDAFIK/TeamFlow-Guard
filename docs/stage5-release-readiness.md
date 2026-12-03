# Stage 5 — Diagram Experience Release Readiness

## Scope and chain
Stacked draft PRs: **#51 → #52 → #53 → #54 → Stage 5**. The release branch contains all four design stages but is **not production**. Keep human approvals, server risk rules, Supabase RLS, data, and auth unchanged.

## Checks completed by repository inspection
- Stage 1 CI previously green at `13cfa5e`.
- Stage 2 CI previously green at `bbfbd81`.
- Stage 3 originally failed ESLint on a JSX apostrophe; fixed at `02fe548` and CI subsequently green.
- Stage 4 TypeScript mismatch with optional `critical_effort_hours` fixed in presentation types. Verify latest CI.
- Added simulated browser smoke assertions for the Risk Impact Visualizer empty state, no-risk lens, recovery comparison, and preservation of plan version/edges.
- Existing validation workflow already executes ESLint, typecheck, Vitest, Next.js build, simulated Playwright smoke (1440/768/390 via UX script), backend tests and Docker fail-closed hosting check.

## Release blockers, must resolve before merge/deployment
1. **Authenticated acceptance**: verified isolated Supabase preview credentials, test user role (lead and viewer), usable guest demo and read-only evidence. Never copy production credentials into preview. Do not assert this is done based on simulated API tests.
2. **GitHub CI**: require latest SHA to pass frontend, backend and hosting-image jobs; inspect logs and rerun after fixes.
3. **Dependency vulnerability**: `npm ci` printed **1 critical severity vulnerability**. Run `npm audit --json` in isolated CI/local runtime, identify vulnerable package/paths and patch/test before release. Avoid blindly upgrading framework packages or editing lockfiles.
4. **Manual UI acceptance**: inspect dependency map and risk visualizer at 1440px, 768px, 390px; long titles, 100+ task DAG, pan/zoom, keyboard navigation/focus return, contrast and reduced motion.
5. **Proposal governance**: stale versions, owner/reviewer/dependency changes, permissions, cycle validation, decision inbox audit receipt; approval only from authorized action.
6. **TIC evidence provenance**: real workspace data never uses synthetic model probability; stale sources labeled, no implied forecast.
7. **Production rollout**: review deploy diff and environment variable separation, backup/rollback point, health/smoke checks, and explicit manual promotion. No automatic merge or production promotion.

## Manual acceptance matrix
| Flow | Simulated checks | Authenticated preview |
| --- | --- | --- |
| Map lenses/drag/focus | Existing + Stage 5 simulated browser checks | Pending |
| Risk impact/evidence freshness | Unit + browser empty state | Pending |
| Recovery before/after and approvals | Unit + browser read-only view | Pending |
| TIC bottlenecks/path/evidence | Unit | Pending |
| Permissions/RLS, audit and guest demo | Backend and existing fixtures | Pending |
| Responsive/performance/accessibility | Browser smoke plus manual review | Pending |

## Deployment decision
**NO-GO** until all release blockers pass. Release candidate remains a Draft PR against Stage 4, never main, and no production credentials/database edits are authorized.
