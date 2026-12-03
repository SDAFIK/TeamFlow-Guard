# TeamFlow Guard — Diagram Experience Upgrade

## Purpose
Help teams answer four questions with less visual effort: **What is connected? Where is the risk? What would a recovery change? Who can approve it?**

Design direction: **Premium Hybrid** — editorial hierarchy and restrained data-ink inspired by [Cathryn Lavery's Diagram Design](https://github.com/cathrynlavery/diagram-design), together with TeamFlow Guard's existing dark navy/teal interface. Diagram Design is a generation/design skill (not an interactive graph runtime), so we preserve the existing React Flow implementation. This stage adapts visual principles rather than importing or modifying third-party source.

## Invariants across every stage
- Keep existing plan versions, tasks, dependencies, evidence, permissions and human approval rules unchanged.
- Graph focus and drag positioning are **view-only**; proposed edges must pass existing validation and await approval.
- Never turn synthetic model scores into real-world accuracy claims.
- Preserve keyboard access, task-list alternative, colour-independent legends and reduced-motion support.
- No production database writes, migrations, paid services or auth changes.
- Use feature branches, code review, automated acceptance and staged production builds before any promotion.

## Stage 1 — Dependency Map V4 (current PR)
**Scope:** editorial task cards, separate identifiers/titles/owners/status, clear risk source styling, map metrics, map lenses (full, risk paths, selected chain), readable impact help and mobile layouts.

**Logic contract:** `diagramFocus` computes a read-only set of emphasized task IDs. It never drops graph nodes or edges, creates a dependency, or modifies persisted state. Existing React Flow selection, connection proposals, DAG layout and approval constraints remain authoritative.

**Checks:** pure focus tests (branches, ancestors, disconnected nodes, no-risk fallback, invalid historical edges), TypeScript/lint/unit tests, responsive smoke, authenticated workspace regression, and Vercel preview. No production release during this stage.

## Stage 2 — Risk Impact Visualizer
Add an evidence-to-downstream explanation panel with direct vs propagated risk, traceable source event, task counts and explicit freshness. No speculative cascade or automated plan mutation.

## Stage 3 — Recovery Comparison
Show **current plan vs proposed plan** with legible changed-edge and changed-owner highlighting and validation feedback before an authorized approval. Read-only visualization derived from versioned proposal data; approval stays in Decision Inbox.

## Stage 4 — TIC Visual Intelligence
Visualize evidence-supported bottlenecks, critical unfinished work and dependencies, with clearly labeled synthetic laboratory separate from real project evidence.

## Stage 5 — Polish and release
Profile large DAGs, test small screens, keyboard navigation, zoom, focus restore, reduced motion and contrast. Require all existing CI and authenticated browser checks to pass. Review a staged deployment before any production promotion.

## Source and attribution
- Design principles: [diagram-design](https://github.com/cathrynlavery/diagram-design) (MIT, © 2025 Cathryn Lavery). This PR contains original TeamFlow Guard React components/CSS and does not vendor third-party diagram templates.
- Interactive graph: [React Flow / @xyflow/react](https://reactflow.dev/), already used by TeamFlow Guard.
