# Stage 3 — Recovery Comparison

## Features
- Read-only current-versus-proposed comparison inside the existing ProposalDialog.
- Proposal fields: owner, reviewer, priority, task order, deadline, dependency.
- Clearly labeled baseline version, current version, referenced-task count, assignment/dependency counts.
- Warn on stale proposals, base-plan mismatch, before-value discrepancy, duplicated target fields and missing tasks.
- Dependencies cannot be verified from the Overview snapshot; the panel labels server validation as authoritative.
- Existing original diff-table, approval/rejection endpoints, idempotency keys, lead-only permission gates and audit receipts remain intact.

## Verification gate
- Pure tests added for assignment changes, version mismatch, saved dependencies, missing tasks, duplicate actions and immutability.
- Require GitHub CI for TypeScript, lint, unit and build plus authenticated preview of lead/viewer permissions, stale proposals, single and multi-action proposals, mobile and keyboard navigation.
- No production deploy, Supabase configuration, schema migration or automatic approval.
- This branch targets Stage 2, not main; Stage 1 and Stage 2 remain draft pending authenticated acceptance.

## Release notes
This visual preview does not promise projected savings, evidence resolution or server approval eligibility. Actual server validation and state transitions remain unchanged.
