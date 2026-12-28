# MedTwin | A 3D laboratory for reviewing anticoagulant safety

## Software verification and a protocol for pharmacist evaluation

**Research manuscript draft.** Educational prototype. No clinical deployment, peer review or human evaluation is claimed. Author names, affiliations, disclosures, institutional determinations and approval for submission remain to be confirmed by the research team.

### Abstract

**Objective.** To determine whether a virtual medication review system reproduces its specified safety checks and to define a study that could test whether it improves pharmacist review.

**Methods.** The offline prototype combines a structured fictional adult record, three independent oral anticoagulant comparisons, a 3D anatomical atlas, explicit rules, and an optional synthetic exposure experiment. We specified 100 fictional scenarios with one proposed medicine each and measured agreement across 31 actionable codes. We separately verified arithmetic explanations of models fitted to public clinical datasets.

**Results.** All 100 case-level alert sets matched the software specification. There were 121 expected positive decisions and 2,979 expected negative decisions, with zero extra or missed codes. Six active-bleeding scenarios produced the urgent display priority. No independently adjudicated clinical reference was available.

**Interpretation.** Agreement demonstrates reproducibility on constructed cases. Clinical suitability, effects on review behaviour and prevention of medication errors remain unmeasured. The proposed next study uses independent pharmacist adjudication and a counterbalanced comparison with conventional review.

### Why evaluate the reviewer?

A computer can reproduce its programmed rules while failing to help a pharmacist. Relevant questions include whether reviewers notice important concerns, how many distracting prompts they receive, and whether the interface saves time. A published simulation trial of the ABiMed system used pharmacist review of fictitious records against an expert reference [1]. We use that study as a design precedent. Its results do not establish MedTwin's effectiveness.

## Methods

### Record, exposure and screening

The case editor accepts fictional demographics, conditions, allergies, medication status and laboratory values. The screen checks current and uncertain exposure. Completed courses remain visible without an assumed washout period. Numeric prompts use entered limits in the same units as the measurement. Missing information is kept separate from a measured result within an entered interval. No default threshold certifies a result as normal [2-5].

For supported scenarios, entered creatinine clearance or a Cockcroft-Gault estimate using stable serum creatinine selects one of three renal teaching references. The reference PK curve shows how an eventually absorbed input partitions between pending absorption, systemic amount and removal. The same generic atlas provides orientation. Its colours cannot locate organ injury. Eligibility for animation is a software choice and supplies no evidence of prescribing suitability.

### Explanations

The optional network uses synthetic prior observations at 4, 12 and 24 hours. We calculated exact Shapley contributions for the renal preset and the three earlier fractions, enumerating 16 input combinations [6]. The baseline uses typical synthetic observations and a 100 mL/min renal reference. Mixed observations may be implausible. The experiment does not alter the entered case, its safety screen or the independent PK comparisons.

In the separate clinical study module, fitted logistic coefficients decompose differences from a fixed fictional profile on the log-odds scale. The same assignment is retained for both trial profiles. These terms measure model behaviour, without identifying treatment benefit for the entered record.

### Verification endpoints

We defined a positive as a prespecified actionable code in a scenario. Each of the other tracked codes was a negative for that scenario. We counted exact case matches, binary agreement, incorrect priority and missed urgent alerts. The synthetic inputs were frozen before executing the acceptance comparison. They were intentionally designed from the same functional specification as the engine. The task did not test alert wording, clinical correctness or unlisted risks. No real patient was enrolled. No clinician has supplied a reference label.

## Findings

### Expected and observed alert decisions

| Proposed agent | Cases | True positives | True negatives | Extra | Missed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Apixaban | 34 | 35 | 1,019 | 0 | 0 |
| Dabigatran | 33 | 38 | 985 | 0 | 0 |
| Warfarin | 33 | 48 | 975 | 0 | 0 |
| Total | 100 | 121 | 2,979 | 0 | 0 |

Software sensitivity, specificity, precision and F1 were each 1.000 against the frozen specification. All six expected urgent alerts retained their priority. The 3,100 checks are correlated within 100 cases. The denominators are artificial, and population uncertainty intervals would be misleading. A separate implementation check verified that all 300 case-by-drug combinations respected the engine's simulation pauses.

### Exposure and prognosis are different questions

On 6,000 held-out synthetic profiles after training on 24,000, mean absolute error averaged over 24 and 48 hours was 0.605 percentage points for the exposure network, 0.612 for history-fitted PK and 5.011 for PK without history. The very small difference between the two history-aware approaches provides little reason to prefer the neural method. These errors describe simulated fractions only.

In the historical International Stroke Trial, a separate baseline-by-allocation analysis trained on 11,563 people and evaluated 7,722 from other hospitals [7]. The larger-minus-smaller predicted-benefit groups differed in observed benefit by 15.1 events per 1,000 for aspirin (95% interval -25.7 to 55.8) and 28.8 for heparin (-16.2 to 67.4). Neither contrast established differential benefit. These are different treatments and a different indication from the AF simulation.

The postoperative creatinine model in VitalDB had 54 measured rises among 2,267 eligible operations [8]. Adding drug indicators changed AUROC by 0.014 (95% interval -0.023 to 0.051). The GUSTO-I mortality model and FDA report classifiers likewise answer separate questions [9,10]. Drug reports do not provide an exposed population denominator. No model supplies personal AF injury probabilities or treatment rankings.

## Planned clinical evaluation

### Stage 1. Establish an independent reference

Have at least two independent pharmacists review only the case packet and blank response sheets. Withhold software predictions and the development specification. Record concerns outside the code list. A separate adjudicator should resolve disagreements, discuss potentially missed harms and document the final labels before anyone compares them with outputs. Record which sources were available to reviewers. Separate reference adjudicators from the evaluation team.

### Stage 2. Compare workflows

The supplied feasibility schedule has ten reviewer slots and twenty different cases per slot. Each case appears under conventional and assisted review with different reviewers. Each reviewer starts with one mode and switches once. Counterbalance order, use equivalent references, standardise training on additional practice cases and time data entry as part of assisted review. The allocation is a planning exercise. No one has been assigned or assessed.

For cases with at least one adjudicated concern in scope, calculate the fraction found by each reviewer. Average the paired differences in case-level recall (assisted minus conventional). Report missing pairs. Also report false alarms, missed urgent concerns, paired review time, usability and concerns outside the vocabulary. Account for case and reviewer dependence using a prespecified analysis. Rehearse the workflow before choosing a confirmatory sample size. Ten slots do not establish adequate statistical power.

### Limitations and next decision

The fixtures deliberately exercise known boundaries. Public availability of software expectations can also compromise blinding. For independent clinical evaluation, use a fresh, locked set of externally authored cases and document any prior exposure to the public fixtures. Seek appropriate institutional review and participant consent determinations before enrolment. Consider testing an identical text-only interface to isolate the value of 3D visualisation itself. Reporting guidance includes TRIPOD+AI for prediction models and DECIDE-AI for early clinical evaluation [11,12].

### Reproducibility and disclosure

The release contains evaluation scripts, case definitions, aggregate results, model parameters, study-specific methods and source links. Run npm test and npm run benchmark. The case set hash is stored in validation/results.json. Clinical records and completed reviewer responses are excluded. The software and draft were prepared with coding-assistant support and require independent expert review before submission.

## References

1. [A simulation trial evaluating ABiMed, a clinical decision support system for medication reviews and polypharmacy management](https://pubmed.ncbi.nlm.nih.gov/40555596/)
2. [DailyMed. Eliquis (apixaban), US prescribing information](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a454cd24-0c6d-46e8-b1e4-197388606175)
3. [DailyMed. Pradaxa (dabigatran), US prescribing information](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=80637981-d5a7-48cb-b7b2-f50807a8ab20)
4. [DailyMed. Warfarin sodium, US prescribing information](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=51e98fb6-ba76-497e-95d8-fe895ef0b7ed)
5. [NHS Specialist Pharmacy Service. Direct oral anticoagulants monitoring](https://www.sps.nhs.uk/monitorings/doacs-direct-oral-anticoagulants-monitoring/)
6. [Lundberg and Lee. A unified approach to interpreting model predictions. NeurIPS, 2017](https://papers.nips.cc/paper_files/paper/2017/hash/8a20a8621978632d76c43dfd28b67767-Abstract.html)
7. [Sandercock, Niewada and Czlonkowska. International Stroke Trial database, version 2](https://doi.org/10.7488/ds/104)
8. [Lee et al. VitalDB, a high-fidelity multi-parameter vital signs database in surgical patients. Scientific Data, 2022](https://doi.org/10.1038/s41597-022-01411-5)
9. [GUSTO investigators. An international randomized trial comparing four thrombolytic strategies for acute myocardial infarction. NEJM, 1993](https://doi.org/10.1056/NEJM199309023291001)
10. [US Food and Drug Administration. Public drug adverse event reports and limitations](https://open.fda.gov/apis/drug/event/)
11. [Collins et al. TRIPOD+AI statement. BMJ, 2024](https://pubmed.ncbi.nlm.nih.gov/38626948/)
12. [Vasey et al. DECIDE-AI reporting guideline for early-stage clinical evaluation. Nature Medicine, 2022](https://pubmed.ncbi.nlm.nih.gov/35585198/)

Contains information from the International Stroke Trial database (version 2), Sandercock, Niewada and Czlonkowska, University of Edinburgh (2011), available under the [ODC Attribution License](https://opendatacommons.org/licenses/by/1-0/). VitalDB data from Lee et al. were filtered and modelled under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Additional acknowledgements and analytic details appear in the clinical study report.
