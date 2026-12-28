# MedTwin | A 3D laboratory for reviewing anticoagulant safety

## Software verification and a protocol for pharmacist evaluation

**Research manuscript draft.** Educational prototype. No clinical deployment, peer review or human evaluation is claimed. Author names, affiliations, disclosures, institutional determinations and approval for submission remain to be confirmed by the research team.

### Abstract

**Objective.** To determine whether a virtual medication review system reproduces its specified safety checks and to define a study that could test whether it improves pharmacist review.

**Methods.** Version 2 combines fictional follow-up visits, medication review, an anatomical atlas and optional pharmacokinetic (PK) experiments. We compared 31 actionable codes with a predefined specification in 100 original cases and 144 multi-medicine variants. We replayed entry through the browser, tested synthetic forecast intervals and compared scaled reference curves with published plasma measurements.

**Results.** All 244 alert sets matched the specification, including 769 expected alerts. On a new simulated test across nine parameter settings, fitted PK slightly outperformed the neural network. The neural prediction bands covered 89.76% of profiles under stable assumptions and 43.12% with higher measurement noise. The scaled curves overpredicted apixaban and dabigatran concentrations on average. Warfarin had negative mean bias in a separate time window.

**Interpretation.** Agreement demonstrates reproducibility on constructed cases. Clinical suitability, effects on review behaviour and prevention of medication errors remain unmeasured. The proposed next study uses independent pharmacist adjudication and a counterbalanced comparison with conventional review.

### Why evaluate the reviewer?

A computer can reproduce its programmed rules while failing to help a pharmacist. Relevant questions include whether reviewers notice important concerns, how many distracting prompts they receive, and whether the interface saves time. A published simulation trial of the ABiMed system used pharmacist review of fictitious records against an expert reference [1]. We use that study as a design precedent. Its results do not establish MedTwin's effectiveness.

## Methods

### Record, exposure and screening

The case editor accepts fictional demographics, conditions, allergies, medication status and laboratory values. The screen checks current and uncertain exposure. Completed courses remain visible without an assumed washout period. A reviewer can record an explicit lab interpretation or enter numeric limits in the same units as the measurement. The report preserves the source of a flag. Missing information is kept separate from a measured result within an entered interval. No default threshold certifies a result as normal [2-5].

Visit snapshots preserve selected structured fields in memory. The separate repeated-input timeline superposes unit inputs with a user-selected prior kidney reference. A change of preset at hour zero preserves systemic amount. No interaction magnitude, prescribed dose or omitted event is inferred from notes.

For supported scenarios, entered creatinine clearance or a Cockcroft-Gault estimate using stable serum creatinine selects one of three renal teaching references. The reference PK curve shows how an eventually absorbed input partitions between pending absorption, systemic amount and removal. The same generic atlas provides orientation. Its colours cannot locate organ injury. Eligibility for animation is a software choice and supplies no evidence of prescribing suitability.

### Explanations

The optional network uses synthetic prior observations at 4, 12 and 24 hours. We calculated exact Shapley contributions for the renal preset and the three earlier fractions, enumerating 16 input combinations [6]. The baseline uses typical synthetic observations and a 100 mL/min renal reference. Mixed observations may be implausible. The experiment does not alter the entered case, its safety screen or the independent PK comparisons.

In the separate clinical study module, fitted logistic coefficients decompose differences from a fixed fictional profile on the log-odds scale. The same assignment is retained for both trial profiles. These terms measure model behaviour, without identifying treatment benefit for the entered record.

### Verification endpoints

We replayed the same records using Chrome, checked alert titles and priorities, and inspected downloadable reports. We compared directly entered with calculated clearance at 30, 50, 80 and 120 mL/min. The release uses decimal-safe threshold comparisons and shows adjacent curves near internal boundaries.

We defined a positive as a prespecified actionable code in a scenario. Each of the other tracked codes was a negative for that scenario. We counted exact case matches, binary agreement, incorrect priority and missed urgent alerts. The synthetic inputs were frozen before executing the acceptance comparison. They were intentionally designed from the same functional specification as the engine. The task did not test alert wording, clinical correctness or unlisted risks. No real patient was enrolled. No clinician has supplied a reference label.

## Findings

### Original 100 fictional scenarios

| Proposed agent | Cases | True positives | True negatives | Extra | Missed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Apixaban | 34 | 35 | 1,019 | 0 | 0 |
| Dabigatran | 33 | 38 | 985 | 0 | 0 |
| Warfarin | 33 | 48 | 975 | 0 | 0 |
| Total | 100 | 121 | 2,979 | 0 | 0 |

Software sensitivity, specificity, precision and F1 were each 1.000 against the frozen specification. All six expected urgent alerts retained their priority. The 3,100 checks are correlated within 100 cases. The denominators are artificial, and population uncertainty intervals would be misleading. A separate implementation check verified that all 300 case-by-drug combinations respected the engine's simulation pauses.

### Supplementary multi-medicine challenge

Another 144 fictional cases covered 24 related families, each with six variants. Every case listed at least four medicines including at least two current exposures. The engine reproduced 648 expected alerts and 3,816 expected absences, including all 18 active-bleeding alerts. These correlated cases exercise rules. They do not estimate accuracy in a sampled patient population.

### End-to-end verification

The initial form omitted 11 expected alerts across nine cases when the packet supplied qualitative flags without numeric limits. After adding explicit flag entry, all 244 case replays matched the actionable titles and priorities. The four exact clearance boundary tests also passed. Discrete teaching bands still introduce jumps for neighbouring values. Near a boundary, the comparison now displays that sensitivity.

## Exposure and prognosis

### Synthetic model comparisons

On 6,000 held-out synthetic profiles after training on 24,000, mean absolute error averaged over 24 and 48 hours was 0.605 percentage points for the exposure network, 0.612 for history-fitted PK and 5.011 for PK without history. The very small difference between the two history-aware approaches provides little reason to prefer the neural method. These errors describe simulated fractions only.

A separate calibration set and test set each contained 18,000 simulated profiles with equal representation of the nine drug and kidney settings. The larger absolute error across 24 and 48 hours defined a joint interval per setting. Fitted PK error was 0.5565 percentage points against 0.5637 for the network. Nominal 90% neural bands covered 89.76% of stable test profiles, 43.12% after tripling noise and 11.28% when elimination history was unrelated to the new episode.

### Published plasma profiles

We fitted one scale per reference curve using observed plasma values through four hours and assessed later observations through 48 hours. For nine individual dabigatran traces, the mean absolute error was 35.15 ng/mL. A simpler exponential decay from the last early value yielded 34.98 [13]. Error was 12.69 for one further dabigatran mean curve and 26.33 for four apixaban mean curves [14,15]. Average signed error was positive in all three comparisons. Group means cannot establish person-level validity. These exploratory checks excluded the neural network.

A separate warfarin check used 32 historical profiles. Using the observed concentration at hour 24 to scale the reference, the mean absolute error at 36 and 48 hours was 0.649 mg/L. Mean bias was -0.337 mg/L. The different time window and units preclude a pooled error. These data do not measure INR response [16].

### Other endpoints

In the historical International Stroke Trial, a separate baseline-by-allocation analysis trained on 11,563 people and evaluated 7,722 from other hospitals [7]. The larger-minus-smaller predicted-benefit groups differed in observed benefit by 15.1 events per 1,000 for aspirin (95% interval -25.7 to 55.8) and 28.8 for heparin (-16.2 to 67.4). Neither contrast established differential benefit. These are different treatments and a different indication from the AF simulation.

The postoperative creatinine model in VitalDB had 54 measured rises among 2,267 eligible operations [8]. Adding drug indicators changed AUROC by 0.014 (95% interval -0.023 to 0.051). The GUSTO-I mortality model and FDA report classifiers likewise answer separate questions [9,10]. Drug reports do not provide an exposed population denominator. No model supplies personal AF injury probabilities or treatment rankings.

## Planned clinical evaluation

### Stage 1. Establish an independent reference

Use unseen cases written externally. Two independent pharmacists first review the free-response packet without the software or answer vocabulary. Lock concern descriptions, severity and intended actions before coding. Preserve out-of-scope concerns. Resolve discrepancies with a third adjudicator and freeze the reference before comparison.

### Stage 2. Compare workflows

The rehearsal allocates 300 blank tasks to 12 slots in balanced sequences. Each slot has 25 distinct cases. Each case receives conventional review, text alerts and identical alerts with 3D anatomy from different reviewers. Keep evidence, practice, training and timing rules equivalent. Record inability to display the 3D view as a deviation. No participants have been enrolled.

The primary contrast is the paired difference in case-level recall between 3D and text review on positive cases. Compare conventional review secondarily. Report false alerts on negative cases, missed urgent concerns, elapsed time, ease ratings and missing pairs. Prespecify analysis accounting for both reviewer and case dependence, study period and order. Estimate the required sample size from pilot variability and a meaningful effect.

### Limitations and next decision

The fixtures deliberately exercise known boundaries. Public availability of software expectations can also compromise blinding. For independent clinical evaluation, use a fresh, locked set of externally authored cases and document any prior exposure to the public fixtures. Seek appropriate institutional review and participant consent determinations before enrolment. Reporting guidance includes TRIPOD+AI for prediction models and DECIDE-AI for early clinical evaluation [11,12].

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
13. [Delavenne et al. Dabigatran absorption and clarithromycin interaction](https://pubmed.ncbi.nlm.nih.gov/23210726/)
14. [Bouhajib et al. Plasma profiles following dabigatran etexilate](https://pubmed.ncbi.nlm.nih.gov/31652461/)
15. [Frost et al. Single-dose apixaban and food effect](https://pubmed.ncbi.nlm.nih.gov/22759198/)
16. [nlmixr2data. Warfarin PK and PD dataset](https://nlmixr2.github.io/nlmixr2data/reference/warfarin.html)

Contains information from the International Stroke Trial database (version 2), Sandercock, Niewada and Czlonkowska, University of Edinburgh (2011), available under the [ODC Attribution License](https://opendatacommons.org/licenses/by/1-0/). VitalDB data from Lee et al. were filtered and modelled under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Additional acknowledgements and analytic details appear in the clinical study report.
