# Blocker triage pilot

**Question** Can 3–5 leads identify a real blocker, see the affected work, reach the right owner and verify resolution faster with TeamFlow? Compare each team's own workflow over time. Keep the results at team level.

## Stages

1. **Readiness.** With consent, choose one repository and one workflow per participating team. Agree on branch, timezone, working hours and a blocker definition. On isolated preview, verify guest entry, session expiry, a revoked membership, signed CI failure followed by its matching pass, replayed and out-of-order delivery, delayed review, incomplete history and an unrelated failure. Check that a viewer cannot approve and a lead's stale proposal is rejected. Verify the audit receipt. Keep fictional rehearsals out of measurement.
2. **Baseline, one week.** Use the team's current process. Independently reconcile CI runs, PR timelines and the team's incident list daily. Have the lead label each candidate as actionable, irrelevant or unknown, with a reason. Include missed blockers. Record incident timestamps and affected task keys with minimal personal information.
3. **Shadow, one week.** Show TeamFlow alongside the usual workflow. Walk from evidence to impact to owner to next action. Record alert delivery and the lead's first correct identification. Review missing mappings, stale inputs, duplicate notifications and wrong-owner assignments daily. Pause on data exposure, unexpected writes or misleading approvals.
4. **Assisted use, two weeks.** Continue normal escalation channels. Let leads compare options and review changes. Track workarounds separately from source fixes. Verify the exact source with a matching green check or completed review and confirm downstream work resumed. Reopen if the blocker returns. Debrief each lead and decide whether to iterate or extend.

## Scorecard

- Identification time runs from the first independently verifiable blocking event to correct identification of affected work and owner. Separate ingestion delay from lead response time.
- Resolution time runs from the same event to confirmed source recovery. Also record time to unblock work, even if a workaround leaves the cause open. Keep unresolved incidents visible with their age.
- Miss rate is confirmed blockers without a matching alert by the agreed response window divided by all confirmed blockers. False alert rate is alerts judged irrelevant divided by all adjudicated alerts. Deduplicate by source run or review episode, count duplicate noise separately and list unknowns.
- Report denominators, medians, ranges and individual incident explanations without ranking people. Compare like severities within each team, flag holidays and low volume. Extend observation when samples are sparse. Expand only if delays improve without a meaningful increase in missed risks, false alerts or manual work. Agree tolerances with leads before the baseline.

## Smallest tracker experiment

Start with a read-only Linear issue link on one existing task in a consenting sandbox. Require a designated project, explicit task mapping, approved read scope, stable issue identifier, timestamp and revocation path. First test a redacted fixture for renamed, missing, stale and inaccessible issues. On approval, fetch one issue on demand and display its title, status, source link and last observation only to authorized members. Recheck workspace membership and tracker visibility, handle rate limits and remove cached detail on revocation. No status automation or writes. This is a proposal only.

[Linear](https://linear.app/docs/github-integration) and [LinearB](https://linearb.io/platform/overview) describe existing capabilities. The pilot tests value to leads. [DORA](https://dora.dev/guides/dora-metrics/) informs team-level comparisons. These pilot measures are local workflow measures.
