# MedTwin safety checks and independent review plan

**Status** · The software benchmark has run. No pharmacist has reviewed or adjudicated these cases. No real patient records, external clinical validation or observed treatment outcomes enter this benchmark.

## What was tested

[Fixtures](./fixtures.mjs) defines 100 fictional adult profiles, each paired with one proposed anticoagulant. Its expected alert sets were written to the intended software rules, before running this benchmark against the implementation. Its generator imports the [vocabulary](./rules.mjs) and never calls the engine. [cases.json](./cases.json) freezes each structured input and expected set. [metrics.mjs](./metrics.mjs) checks its SHA-256 digest after normalising line endings.

The test concerns 31 specified action codes. The absence of a code is a negative expectation for that code. Information-only messages, unsupported malformed inputs, reference-limit entry, the wording of explanations, dose selection and downstream outcomes are outside this particular comparison. The data include 19 profiles without a listed positive and 81 with one or more. Cases deliberately exercise boundaries, interactions and overlapping problems. The input distribution has no population interpretation.

| Case IDs | Main focus |
| --- | --- |
| M001–M012 | Controls, bleeding, indication, valves, pregnancy |
| M013–M024 | Organ conditions, missing data and specific allergies |
| M025–M036 | Other-drug controls, overlap, uncertain or completed use |
| M037–M048 | Inducers, inhibitors and alternative proposed medicines |
| M049–M060 | Bleeding prompts and completed medication controls |
| M061–M072 | Diet, missing tests and supplied result flags |
| M073–M084 | Numeric values without flags and renal boundaries |
| M085–M096 | Combinations of age, weight, creatinine and concurrent drugs |
| M097–M100 | Multiple triggers and a negative control |

## Observed software results

| Proposed medicine | Scenarios | Expected alerts detected | Expected negatives matched | False positives | False negatives |
| --- | ---: | ---: | ---: | ---: | ---: |
| Apixaban | 34 | 35 | 1,019 | 0 | 0 |
| Dabigatran | 33 | 38 | 985 | 0 | 0 |
| Warfarin | 33 | 48 | 975 | 0 | 0 |
| All | 100 | 121 | 2,979 | 0 | 0 |

All 100 actionable code sets matched. Across 3,100 case-by-code decisions, sensitivity, specificity, precision and F1 against the written specification each equalled 1.000. All six expected active-bleeding alerts appeared at urgent priority. There were no unexpected non-informational codes, duplicates or priority mismatches. [Per-code results](./results.json) include denominators and discrepancy lists.

**Interpretation.** These figures establish agreement with expectations derived from the same design as the engine. Reporting them as clinical accuracy or evidence of reduced medication errors would be misleading. The 3,100 checks are correlated within 100 artificial cases. High agreement can coexist with a missing clinical concern, a flawed rule, poor usability or an inappropriate explanation. A case without a listed positive is never a declaration that a medicine is safe.

**Counting.** The unit is one case and one prespecified rule code. Reported totals pool decision counts before computing sensitivity TP/(TP+FN), specificity TN/(TN+FP), precision TP/(TP+FP), and F1 2TP/(2TP+FP+FN). An undefined denominator returns null. A lower-priority active-bleeding detection counts as a detected code but a missed urgent alert. Extra out-of-vocabulary actions, repeated codes and wrong levels are listed separately and fail the acceptance test. A software pause in this prototype never instructs someone to change a medicine.

## Supplementary multiple-exposure checks

The [supplementary set](./challenge.json) adds 144 fictional records in 24 related scenario families with six variants each. Each medicine appears in 48 records. Every record includes at least four listed medicines with at least two current. The set combines completed courses, uncertain exposures, missing information, multiple lab flags, antiplatelet or anti-inflammatory drugs, anticoagulant overlap and interaction challenges. The inducer cases include rifampin, carbamazepine, phenytoin and St John's wort. Every tracked code has at least six positive examples. The [generator](./challenge-fixtures.mjs) writes explicit expected code lists independently of the engine.

All 144 code sets matched the frozen [software specification](./challenge-results.json). Of 4,464 code decisions, 648 were expected positive and 3,816 expected negative. All 18 expected urgent alerts appeared. These cases deliberately concentrate difficult combinations. Variants within a family share an expectation, so these records do not represent 144 independent clinical examples. A drug list indicates test inputs only. No regimen is endorsed. The 100-case reference review and crossover rehearsal remain separate.

## Reproduce with Node 24

From the project root, the first commands regenerate versioned synthetic cases, blank materials and aggregate acceptance results. Skip regeneration if you only want to test the released snapshots.

```sh
node validation/fixtures.mjs
node validation/packet.mjs
node validation/evaluate.mjs
node validation/challenge-fixtures.mjs
node validation/challenge-evaluate.mjs
node --test validation/benchmark.test.mjs validation/challenge.test.mjs validation/allocate.test.mjs validation/pilot.test.mjs
```

Preserve the original outputs for comparison before modifying the software. An intentional change to cases, labels or analysis should receive a new version, digest and protocol before rerunning. The benchmark does not train a model or perform network calls.

## Independent reference review

1. Use the public 100-case materials to rehearse the logistics. Their answer sets are public and unsuitable for a blinded external evaluation. Obtain the required institutional determinations and finalise the protocol before recruiting anyone. Use fictional records only.
2. Give at least two independent reference pharmacists only [reviewer.html](./reviewer.html), separately. It includes one cover and 50 sheets with two cases each. Print on A4 at 100% without browser headers or footers. Keep software predictions, study expectations, other reviewers' answers, coding forms and the vocabulary hidden until all initial narratives are locked.
3. Each pharmacist records concerns, urgency, actions and rationale independently in their own words. Keep original responses private. Include issues beyond the scope of the software. Lock the narratives before introducing codes.
4. Have trained coders map the locked narratives using the [separate vocabulary](./vocabulary.html) and a fresh [blank coding sheet](./review-template.csv) per review. Document uncertainty without silently imputing recommendations. Use the first command below to compare the coded sheets.
5. A separate adjudicator should address code, severity and action differences, unresolved concerns and anything outside the vocabulary. Preserve the rationale. Lock a consensus file before software comparisons. The second command compares the program with the adjudicated in-scope reference.

```sh
node validation/score.mjs compare ../review-A.csv ../review-B.csv
node validation/score.mjs adjudicated ../consensus.csv
```

The comparison reports exact code-set agreement and a queue for discussion, including disagreements on severity and action. The adjudicated command counts urgent concerns using supplied consensus severity. Software level mismatches still check the internal display specification. The program cannot establish credentials, independence, adequacy of adjudication or action quality. Both commands write results only to the console. Keep response files, notes and any redirected output outside the repository, archives and shared screenshots.

## Coding rules

Keep each ID, medicine and case version unchanged. Use UTF-8 comma-separated values. Do not include identifiers, free text or clinical narratives in these fields. Store any outside-vocabulary descriptions separately. Establish the severity and action definitions with the study team before use. These categories code fictional reviewer findings and provide no treatment instructions.

| Field | Entry |
| --- | --- |
| codes | Distinct uppercase concern codes separated by a vertical bar. Use NONE if there is no listed concern or DISCUSS for unresolved reference review only. |
| severity | One category per listed concern, in the same order. URGENT indicates immediate concern, MAJOR a significant concern without immediate urgency, and ROUTINE a lower priority review item. |
| action | One primary action per concern in the same order. ESCALATE means seek another assessment, CLARIFY means verify missing or uncertain details, MONITOR means plan a follow-up check, REVIEW means reassess the regimen, and OTHER preserves a different action documented in the narrative. |
| outside_scope | YES if any additional concern cannot be coded. Otherwise NO. |

Enter NA in both severity and action for NONE or DISCUSS. A two-code entry requires two severity values and two action values, each list separated by a vertical bar. Resolve DISCUSS before adjudicated scoring. Keep empty cells for truly uncollected data only. The consensus reference requires complete responses for every case.

The [three-arm protocol](./CROSSOVER.md) uses a separate team and sheet format for comparing conventional, text-assisted and 3D-assisted review. Its [scorer](./pilot.mjs) uses the consensus file alongside the completed task master.
