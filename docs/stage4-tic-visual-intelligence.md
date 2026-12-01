# Stage 4 — TIC Visual Intelligence

## Read-only view
Displays the already-computed TIC project-intelligence report with:
- Longest unfinished *effort-proxy* path (not a critical-path schedule forecast).
- Tasks with active evidence and unfinished prerequisites.
- Counts of evidence-backed tasks, waiting tasks, and effort-path tasks.
- Clear deadline-versus-effort proxy warnings, without claiming missed deadlines.
- Evidence-inspection actions that use the existing Risk Center flow.

## Source boundaries
Uses the existing `/projects/{workspace}/project-intelligence` report. No client-side scoring, risk inference, permissions changes, database writes, migrations or automatic recovery. The synthetic ML model remains in its separately labeled laboratory.

## Acceptance gates
- Unit tests for report projection, empty state, deadline null handling, source immutability and effort path.
- GitHub TypeScript, lint, unit, build, backend and hosting checks.
- Authenticated desktop/mobile and keyboard testing with a safely isolated preview.
- Verify both demo and real-workspace distinctions and no action mutates the plan.
- No production deployment until Stage 1–4 acceptance and final release stage are complete.

Stacked branch based on Stage 3 draft. Documented evidence must be refreshed before asserting live freshness.
