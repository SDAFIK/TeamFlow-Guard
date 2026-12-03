# Stage 2 — Risk Impact Visualizer

## Scope
An expanded Dependency Map panel presents **active, saved evidence** alongside its **reported unfinished downstream tasks**. The path is reconstructed from the current saved task dependency graph. The source task is direct evidence; downstream work is labelled exposure, never predicted failure.

## Contracts
- Display uses existing `RiskView` fields (`active`, `stale_evidence`, `affected_task_ids`, evidence source/time) and `GraphView`.
- Pure `impactRows` projection does not recalculate the risk rule, change scores, invoke APIs, mutate plans, or submit approval actions.
- Completed tasks and tasks outside the visible workspace are excluded from displayed exposure.
- Paths unavailable in saved graph are explicitly marked, not fabricated.
- Stale evidence remains inspectable with a refresh warning. No source recency is invented.
- No new schema, secrets, auth permissions, Supabase changes or production release.

## Verification
- Unit tests: branching chains, completion filtering, freshness, foreign/inactive sources, cycles, immutability and untraceable evidence.
- REQUIRED before merging: `cd web && npm ci && npm run typecheck && npm run lint && npm test && npm run build`.
- REQUIRED: authenticated browser verification (guest demo, read-only risk panel, mobile at 390px, keyboard/contrast and empty states).
- The code workspace cannot access GitHub over local terminal networking; **the verification commands have not been executed locally**. Treat implementation as unverified until GitHub CI succeeds and authenticated acceptance is completed.

## Release gate
This branch is based on Stage 1 and should target `design/dependency-map-v4-stage1` while its PR is in draft. Do not merge Stage 2 into `main` or deploy to production until Stage 1 is accepted and both stages have passed their release checks.
