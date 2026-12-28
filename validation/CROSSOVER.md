# Three-arm pharmacist feasibility protocol

**Planning materials only.** The schedule allocates 300 blank tasks across 12 placeholder slots. No participant has been assigned. No independent assessment, ethics determination, power calculation or claim of clinical benefit follows from this schedule. Use the public 100 cases for logistics rehearsal only. The supplementary challenge set is separate.

## Question and comparison

With identical alerts and evidence, does 3D anatomy change the proportion of adjudicated medication concerns that pharmacists find in fictional adult atrial fibrillation cases? Define a minimum useful improvement, a tolerable loss of review time and an acceptable false-alert burden before collecting outcomes.

| Arm | Workflow |
| --- | --- |
| control | Conventional medication review using the approved references and fictional record only |
| text | Same references and record, plus the [text review](../Patient-Twin-3D.html?arm=text) with the anatomy view hidden |
| 3d | Same references and record, plus the [3D review](../Patient-Twin-3D.html?arm=3d) with anatomy visible |

Open the local HTML links from an extracted checkout. In assisted periods use New patient, enter the supplied profile and history, preserve any qualitative lab interpretations without inventing cutoffs, then select Apply & compare. Choose the assigned medicine only. Confirm the intended mode for every task before timing. Keep alerts, evidence, available time and training equivalent across assisted conditions. Record and investigate deviations. A failure to render the assigned mode is a protocol deviation.

## Before any real study

1. Have the supervisor finalise eligibility, recruitment, oversight, consent, permitted references, storage, withdrawal handling, retention and adverse-event escalation for the study. Obtain the required institutional determinations before recruitment. Never include real patient records or identifying details in this app, repository or study outputs.
2. Recruit independent reference pharmacists experienced in medication review and a separate adjudicator. Use the [two-stage procedure](./README.md#independent-reference-review). Lock the reference concerns, severity ratings and actions before examining software outputs. Protect free-text source notes and record disagreements separately. Keep outside-vocabulary concerns for manual analysis.
3. Recruit a separate group of qualified pharmacists for workflow comparison. Document prior experience with anticoagulation, digital tools and these materials. Exclude anyone who saw answer sets or helped design the cases. Randomly assign eligible participants to slots without revealing future cases. Keep participant-to-slot links in a separate restricted location. A sequence generator cannot perform or verify recruitment or consent.
4. Pilot timing, accessibility and fatigue using practice cases excluded from analysis. Check that each required input can be represented and that text content matches across assisted modes. Freeze the code, packet, assignment seed, hypotheses, analysis plan and rules for incomplete observations. Use a sample size analysis informed by between-reviewer and between-case variability before a definitive study.

## Generate a rehearsal schedule

From the project root in PowerShell with Node 24, use a private directory outside this repository. The first two output files are the coordinator's master and an example sheet for one slot. The remaining slots run through S12. The seed shown is the reproducible default.

```powershell
node validation/allocate.mjs all 701271 | Set-Content -Encoding utf8 ../master.csv
node validation/allocate.mjs S01 701271 | Set-Content -Encoding utf8 ../S01.csv
```

The [allocator](./allocate.mjs) shuffles within medicine and period and uses all six possible arm orders twice. Each period has four slots per arm. Each reviewer handles 25 distinct cases in three periods of 8, 8 and 9 tasks in varying order. Every period includes two or three of each proposed medicine per reviewer. Each case appears once per arm under three different reviewers. All 300 rows are assignments. The cases were neither sampled at random from routine care nor weighted to any population.

## Conduct and record

1. Give the reviewer one fictional case at a time. Mask the other case on the page. Do not show the vocabulary, schedule outcomes or key. Use equal orientation, scheduled breaks between periods and equivalent devices. Provide no feedback. Never reuse a case with the same reviewer.
2. Begin timing when the case is shown. Include data entry, reference checks and written concerns. Stop at final submission. Ask reviewers to give each concern, urgency, proposed action and rationale in their own words. After timing, collect a single workflow ease rating from 1 (very difficult) to 5 (very easy). This is a descriptive rating, not a validated usability scale.
3. Keep the original responses, deviations and incomplete-task reasons separately. Remove arm and reviewer information from the narratives before independent coding where feasible. After each narrative is locked, have two trained coders apply the [mapping guide](./vocabulary.html). Resolve mapping disagreements without changing the original review. Do not use software output to fill omissions.
4. Merge completed tasks into a single copy of the master. Preserve all design fields. Supply positive decimal seconds, codes, aligned severity and action lists, outside-scope status and integer rating. Follow [the coding rules](./README.md#coding-rules), except that DISCUSS must be resolved before pilot scoring. Keep all six response cells blank for an incomplete task. Record partial responses and reasons separately for sensitivity analyses. Do not remove missing rows or substitute negative answers.

## Analysis plan

The primary contrast is 3d minus text for **case-level recall**, using the final reviewer decisions. For cases with one or more adjudicated in-scope concerns, divide the number detected by the number adjudicated for each workflow. Pair by case before averaging differences. A concern may be detected yet assigned lower urgency. Report that separately. Secondary contrasts compare each assisted workflow with control.

Use the independently adjudicated reference sheet and the completed 300-row master with the same seed.

```powershell
node validation/pilot.mjs ../consensus.csv ../master.csv 701271
```

The [descriptive scorer](./pilot.mjs) checks assignment integrity, rejects blank studies, and reports completed and missing tasks by arm and period. It reports paired recall, extra concerns per case, median paired time differences, missed urgent concerns and detected urgent concerns assigned lesser priority. Arm summaries include extra concerns on cases with no reference positives, ease distributions and action agreement conditional on detection. Extra codes can reflect an incomplete reference. Agreement on a broad action category cannot establish appropriateness. Review out-of-vocabulary problems separately.

Report missing pairs and reasons by arm. Explore best- and worst-case bounds for missing positive cases, period trends, first-period-only results and order effects. Carryover, unblinded mode, transcription errors, training effects, case dependence and review fatigue can bias estimates. For formal inference, prespecify a crossed case and reviewer model accounting for period, order and medicine. Estimate the marginal contrast on the recall scale with uncertainty and a plan for sparse urgent outcomes. This small rehearsal and descriptive scorer do not provide clustered inference.

## External evaluation

Use new, independently authored fictional cases from another team, including plausible combinations of multiple current medicines, incomplete tests, timing conflicts, comorbidities and no-alert controls. Avoid exposing the software expectations to reference reviewers. Version the case schema and vocabulary, generate a fresh locked digest and revalidate the allocation and scorer before enrolling anyone. The included allocation and scoring scripts deliberately accept only the frozen public 100-case layout. Report new-site outcomes separately. A simulated pharmacist study alone cannot establish patient outcomes or the safety of prescribing decisions.
