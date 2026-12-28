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

## Reproduce with Node 24

From the project root, run these commands to rebuild the synthetic inputs and blank packet, evaluate the current engine and run the benchmark tests.

```sh
node validation/fixtures.mjs
node validation/packet.mjs
node validation/evaluate.mjs
node --test validation/benchmark.test.mjs
```

The evaluation script overwrites the aggregate software results and exits unsuccessfully for discrepancies. Preserve the original outputs for comparison before modifying the software. An intentional change of cases or scoring rules should receive a new version, digest and analysis plan before rerunning. The benchmark includes no training and performs no network calls.

## Proposed blinded pharmacist exercise

1. Finalise the study protocol with the relevant supervisor and check institutional requirements before enrolling anyone. Prespecify endpoints, what counts as an urgent concern, permissible reference resources, unresolved labels and how the vocabulary will be judged. Use fictional material only.
2. Give each independent pharmacist only [reviewer.html](./reviewer.html) and a separate copy of [review-template.csv](./review-template.csv). Keep the rest of the project, the engine, this document and each other's responses hidden during first review. Browser print settings should use A4 portrait at 100% scale with browser headers and footers off. The packet contains one cover sheet and two cases per subsequent sheet. The reviewers see the proposed medicine and laboratory context, so blinding applies to the software output and reference answers only.
3. Reviewers first record concerns in their own words away from the structured response file. Then they map concerns to the supplied vocabulary. A checklist may cue reviewers and the packet cannot establish the rate of naturally occurring hazards. Capture concerns outside the vocabulary separately and report them alongside agreement. The app must have no role in resolving the human reference labels.
4. In `codes`, enter one or more exact uppercase codes separated by a vertical bar, `NONE` for no listed concern, or `DISCUSS` if unresolved. In `outside_scope`, enter `YES` or `NO`. Keep every ID, proposed medicine and version token unchanged. Use plain comma-separated UTF-8. Do not include names, contact details or patient information. Keep responses and research notes outside the project, shared archives and version control.
5. Compare the two responses using the first command below. A third independent pharmacist or prespecified consensus procedure should address discrepancies, uncertainties and all out-of-vocabulary findings. Agree on a separate consensus copy of the template and lock it before seeing engine predictions. Then use the second command.

```sh
node validation/score.mjs compare ../review-A.csv ../review-B.csv
node validation/score.mjs adjudicated ../consensus.csv
```

The first command only compares the submitted response sets. It reports exact agreement among jointly resolved cases and a reconciliation queue. The second command requires all 100 decisions and no `DISCUSS` entries. It prints JSON to the console and leaves the software benchmark file unchanged. It treats each selected code as present, uses the fixed software vocabulary for priority and returns IDs flagged outside scope. It cannot verify credentials, independence, true urgency or the adequacy of adjudication. Scores capture agreement with supplied labels in the limited vocabulary. A separate blinded external case set would be needed for generalisation.

**Comparison with conventional review.** This packet alone cannot show that using the app improves review. A further study could use a separate group of pharmacists, randomly assign disjoint case sets to usual review and app-assisted review, counterbalance order and prevent repeated exposure to a case. Use a locked independent reference, log elapsed review time, false alarms and missed urgent issues, account for reviewer and case clustering, and plan sample size before collecting any responses. Do not reuse the same pharmacists who established the reference for the assisted evaluation.
