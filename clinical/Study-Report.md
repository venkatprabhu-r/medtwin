# MedTwin clinical studies

[Open the offline lab](../Patient-Twin-3D.html) and select **Clinical studies**. Each view has its own cohort, endpoint and **Methods** panel. Select **Simulation** to return to the fictional oral medication timeline.

**Principal finding.** Baseline clinical information was useful for ranking several outcomes. It was much harder to show that a medicine improved outcomes for one group more than another. In a test on 187 held-out stroke hospitals, neither treatment comparison showed convincing evidence that the model identified a subgroup with a greater benefit. There is no supported individual drug ranking.

## What was trained

| Data source | Available records | Analysis | Evaluation |
| --- | ---: | --- | --- |
| [International Stroke Trial v2](https://doi.org/10.7488/ds/104) | 19,435 randomised participants | Six outcome models and two independent treatment comparisons | Hospital-level cross-validation for outcomes. Separate hospital holdout for treatment comparisons |
| [VitalDB](https://www.nature.com/articles/s41597-022-01411-5) | 6,388 operations, 928,448 lab rows | Preoperative and intraoperative predictors of a recorded creatinine rise in 2,267 eligible adults | Five folds without patient overlap |
| [GUSTO-I extract](https://libuplift.readthedocs.io/en/latest/_modules/libuplift/datasets/Gusto.html) | 40,830 historical trial records | Death by day 30 following myocardial infarction | Stratified test split of 8,166 |
| [openFDA drug events](https://open.fda.gov/apis/drug/event/) | 59,244 matching reports | Three classifiers of reported reaction terms | Train on 2024 reports, test on 2025 reports |

Trial participants, operations, laboratory observations and submitted reports are different units. They were never concatenated into one patient file. The clinical prediction models are regularised logistic regressions. They were fitted separately from the synthetic neural network that animates pharmacokinetics. The app shows aggregate results and performs computations on fixed fictional inputs. It contains no patient lookup and does not ingest health records.

## Acute stroke outcomes

[Open the stroke screenshot](./Stroke-Study.png) · [Trial publication](https://pubmed.ncbi.nlm.nih.gov/9174558/) · [Data corrections](https://doi.org/10.1186/1745-6215-13-24) · [Training script](./train_trial.py) · [Results](./trial.json)

| Endpoint | Recorded events / assessed | AUROC | Average precision | Brier | Case estimate |
| --- | ---: | ---: | ---: | ---: | --- |
| Cerebral bleeding | 161 / 19,435 | 0.741 | 0.0245 | 0.008157 | Illustrative |
| Major extracranial bleeding | 166 / 19,435 | 0.686 | 0.0183 | 0.008438 | Withheld |
| Recurrent ischaemic or unknown-type stroke | 653 / 19,435 | 0.571 | 0.0395 | 0.032451 | Withheld |
| Pulmonary embolism | 134 / 19,435 | 0.663 | 0.0112 | 0.006839 | Withheld |
| Death by day 14 | 1,781 / 19,433 | 0.807 | 0.3061 | 0.072794 | Illustrative |
| Death or dependency by six months | 12,125 / 19,285 | 0.791 | 0.8639 | 0.177461 | Illustrative |

**Predictors.** Age, sex, systolic blood pressure, hours of delay, drowsiness, unconsciousness, atrial fibrillation, prior aspirin in three days, prior heparin in 24 hours, indicator variables for unavailable baseline data, pre-randomisation CT, visible infarct and counts of present and unassessable deficits. A shared indicator captures missing atrial fibrillation and previous aspirin information in the pilot. The full model adds two randomised indicators for aspirin and any heparin. It does not use observed response, actual receipt or post-randomisation medication history.

**Labels.** The early indicators are H14, TRAN14, ISC14 or NK14, PE14, and ID14 where SET14D is 1. Early events may only be recorded through discharge. Death or dependency is OCCODE 1–2 compared with 3–4, excluding 150 unknown outcomes. The trial publication describes 467 hospitals. The corrected file contains 466 distinct hospital codes, of which 464 have six-month outcomes.

**Evaluation.** Five folds keep each hospital entirely on one side of each split. Standardisation and ridge fitting take place inside training folds, with a fixed penalty of 25 and an unpenalised intercept. Each endpoint is compared against training prevalence, assignment only and baseline only. Predictions from the held-out folds give the metrics. The app uses a final fit on eligible data for its fictional examples.

AUROC measures ranking. It does not measure how often the model gives a correct answer. Average precision is sensitive to event frequency. For cerebral bleeding, the observed frequency was only 0.83% and average precision was 2.45%. This is unsuitable for a stand-alone alert. The Brier score measures mean squared probability error, where lower is better. The lab reports calibration in five groups as well as the ratio of observed to expected events.

**Display rule.** We resampled hospitals 2,000 times with the same held-out predictions. We display a stroke case estimate only when the central 95% interval for the assignment-only Brier score minus the full Brier score lies above zero. This exploratory filter does not include model-refitting uncertainty, adjust for multiple endpoints or establish clinical usefulness. Observed assignment-group rates remain visible for all six outcomes.

**Trial-wide trade-offs.** Compared with avoiding trial aspirin, aspirin allocation was associated with 10.6 fewer recurrent ischaemic or unknown-type strokes per 1,000 participants (95% interval 5.6 to 15.7 fewer) and 5.3 more major extracranial bleeds (2.8 to 8.0 more). Heparin assignment was associated with 8.1 more cerebral bleeds per 1,000 (5.6 to 10.8 more). These are marginal, unadjusted differences computed from the historical data with Newcombe intervals based on Wilson limits. Any heparin pools the regimens. Endpoints can overlap and should not be added.

Contains information from the International Stroke Trial database (version 2), Sandercock, Peter, Maciej Niewada and Anna Czlonkowska, University of Edinburgh (2011), [data and dictionary](https://doi.org/10.7488/ds/104), made available under the [ODC Attribution License](https://opendatacommons.org/licenses/by/1-0/). Changes include endpoint derivation, grouped splitting, statistical modelling and aggregation.

## Can a model identify who benefits more?

[Methods and subgroup counts](./comparison.md) · [Screenshot](./Benefit-Study.png) · [Training](./train_comparison.py)

Two separate assignment-by-baseline interaction models estimated possible benefit for each trial comparison. Within each comparison, the model split held-out participants into larger and smaller predicted benefit groups using a threshold from training. A positive benefit here means fewer six-month deaths or dependent survivors per 1,000 with assignment, calculated as avoidance minus assignment. This reverses the sign of the event difference in the acute stroke chart. Neither analysis directly compared aspirin against heparin.

| Trial comparison | Observed benefit in larger group | In smaller group | Difference per 1,000 (95% interval) |
| --- | ---: | ---: | ---: |
| Aspirin vs avoid aspirin | +19.1 | +4.0 | +15.1 (−25.7 to +55.8) |
| Any heparin vs avoid heparin | +14.8 | −13.9 | +28.8 (−16.2 to +67.4) |

Training used 11,563 participants in 277 hospitals. The test used 7,722 participants in a separate 187 hospitals from the same trial. Both uncertainty intervals crossed zero. An overall treatment effect can exist even if the model cannot distinguish who benefits more. The app therefore presents differences and uncertainty without selecting an individual medicine.

## Kidney and heart outcomes

**Kidneys.** [Methods and selection](./vital.md) · [Screenshot](./Kidney-Study.png) · [Training](./vital_train.py)

The outcome was a recorded creatinine rise 6–48 hours after anesthesia relative to a dated preoperative sample. A qualifying rise was at least 1.5 times baseline or at least 0.3 mg/dL when the samples were at most 48 hours apart. Of 2,949 otherwise qualifying cases, 682 lacked a follow-up lab and were excluded. There were 54 rises among 2,267 eligible operations. AUROC increased from 0.623 with preoperative data to 0.688 with anesthesia duration and 0.702 with five medication indicators. The last change of +0.014 had a 95% interval of −0.023 to +0.051. Monitoring bias and confounding prevent claims about which drug caused or prevented injury.

**Heart attack.** [Methods and attribution](./gusto.md) · [Screenshot](./Heart-Study.png) · [Training](./gusto_train.py)

The [original GUSTO-I study](https://doi.org/10.1056/NEJM199309023291001) enrolled 41,021 people. The available extract contained 40,830 records, with 2,851 deaths by 30 days. The model was fitted on 32,664 records. On the 8,166 held-out records, including 571 deaths, baseline features alone gave an AUROC of 0.8189. Adding treatment assignment gave 0.8190 and a Brier score of 0.05589. This is a historical prognosis benchmark. It does not measure drug-induced heart injury.

## Anticoagulant safety reports

[Methods and data filters](./faers.md) · [Screenshot](./FDA-Study.png) · [Training](./faers_train.py) · [Aggregate results](./faers.json)

The [openFDA drug event API](https://open.fda.gov/apis/drug/event/) returned 59,244 reports with a mapped generic name mentioning apixaban, warfarin or dabigatran in 2024 and 2025. After version, date, suspect-drug and reaction checks, 26,127 remained. The three classifiers used 15,299 reports from 2024 and were tested on 10,828 from 2025. The target is the presence of a selected reaction term in an existing report. Age, sex, indicated use, drug names and co-listed medicines are report features, which may be documented after the event.

| Selected reaction | Training mentions | Test mentions | Test AUROC (95% interval) | Average precision | Reference precision |
| --- | ---: | ---: | ---: | ---: | ---: |
| Gastrointestinal bleeding | 713 | 645 | 0.725 (0.704–0.745) | 0.1801 | 0.0596 |
| Intracranial bleeding | 447 | 426 | 0.681 (0.655–0.706) | 0.0766 | 0.0393 |
| Acute kidney injury | 150 | 147 | 0.739 (0.702–0.774) | 0.0336 | 0.0136 |

A single report may mention multiple reactions. Reference precision is the proportion of eligible 2025 reports mentioning the selected terms. The system cannot observe everyone who used each medicine, reliably count unique individuals or distinguish illness from drug effects. As the [FDA explains](https://www.fda.gov/drugs/cder-conversations/understanding-cders-postmarket-safety-surveillance-programs-and-public-data), spontaneous reports alone cannot estimate incidence or determine causation. No report classifier is used to choose a medicine.

## Comparing the three AF medicines

[AF trial screenshot](./AF-Study.png) · [Source table in the app](./engine.js)

The two oral anticoagulant trials provide published rates and hazard ratios. The app uses the [apixaban label, Tables 2 and 13](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a454cd24-0c6d-46e8-b1e4-197388606175) and the [dabigatran label, Tables 2 and 9](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=80637981-d5a7-48cb-b7b2-f50807a8ab20). No participant-level ARISTOTLE or RE-LY records were used in training. The [COMBINE-AF data availability statement](https://www.jacc.org/doi/10.1016/j.jacc.2025.05.060) describes restricted individual data.

| Study and outcome | Study medicine | Warfarin in that trial | Hazard ratio (95% CI) |
| --- | ---: | ---: | ---: |
| ARISTOTLE · Stroke or systemic embolism | Apixaban 1.27 | 1.60 | 0.79 (0.66–0.95) |
| ARISTOTLE · Major bleeding | Apixaban 2.13 | 3.09 | 0.69 (0.60–0.80) |
| ARISTOTLE · Intracranial bleeding | Apixaban 0.33 | 0.82 | 0.41 (0.30–0.57) |
| ARISTOTLE · Major GI bleeding | Apixaban 0.83 | 0.93 | 0.89 (0.70–1.14) |
| RE-LY · Stroke or systemic embolism | Dabigatran 1.12 | 1.72 | 0.65 (0.52–0.81) |
| RE-LY · Major bleeding | Dabigatran 3.47 | 3.58 | 0.97 (0.84–1.12) |
| RE-LY · Intracranial bleeding | Dabigatran 0.22 | 0.77 | 0.29 (0.18–0.46) |
| RE-LY · Major GI bleeding | Dabigatran 1.59 | 1.05 | 1.51 (1.19–1.92) |

Rates are annualised events per 100 patient-years. GI means gastrointestinal. RE-LY values identify the 150 mg trial arm only. Bleeding uses each trial's safety population. The efficacy endpoint uses the randomised intention-to-treat population. The two warfarin groups differ. Comparing the first two numerical columns is valid within the named trial, while comparing apixaban against dabigatran across trials would be misleading. The app never calculates a single ranking by adding overlapping endpoints.

## Other real clinical datasets reviewed

| Candidate | Potential contribution | Access and decision |
| --- | --- | --- |
| [eICU-CRD](https://physionet.org/content/eicu-crd/2.0/) | Over 200,000 US intensive care admissions. Potential multicentre evaluation of laboratory endpoints with treatment histories | Full data require PhysioNet credentialing and an agreement. Excluded from training |
| [HiRID](https://physionet.org/content/hirid/1.1.1/) | More than 33,000 Swiss ICU admissions. High-frequency clinical measurements could support timed outcomes | Credentialing, agreement and approval of the specific study are required. Excluded from training |
| [All of Us](https://www.researchallofus.org/data-tools/workbench/) | Longitudinal records for defining an active-comparator cohort with baseline medication history | Individual-level analyses belong in the approved Researcher Workbench. Excluded from training |
| [COMBINE-AF](https://www.jacc.org/doi/10.1016/j.jacc.2025.05.060) | Randomised oral anticoagulation data directly relevant to AF | Participant records restricted. Published within-trial comparisons appear in a separate app view |

**Next study for patient-specific alternatives.** Define a single AF indication, an eligibility window before first prescription, comparable new users of each treatment, a fixed follow-up horizon and independently measured stroke and bleeding outcomes. Establish renal function, prior bleeding, interacting drugs, exposure timing, dose changes, switching and incomplete follow-up. Require comparable treatment groups and exposure denominators. Evaluate calibration and treatment benefit on a different hospital network or later time period and compare against established practice. Ask pharmacy and clinical reviewers to assess false alarms and missed harms. The current experiments cannot demonstrate fewer medication errors, improved survival in use or clinical readiness.

## Reproduction

Open **Patient-Twin-3D.html** directly in a modern browser. All graphics and inference are bundled. Source references open online. The source archive includes scripts, aggregate results and the offline interface. Original clinical rows and downloaded drug reports are excluded. Respect each source's conditions, avoid re-identification and keep local downloads out of version control.

For training, start in the extracted project root. Use Node 24, Python with NumPy 2.3.5 and pandas 3.0.1, and a network connection for the fetch steps. The following commands use a Python environment of your choice.

```sh
npm ci
python -m pip install numpy==2.3.5 pandas==3.0.1
node clinical/fetch-trial.mjs
python clinical/train_trial.py
python clinical/train_comparison.py
python clinical/vital_fetch.py
python clinical/vital_train.py
python clinical/gusto_fetch.py
python clinical/gusto_train.py
node clinical/fetch-reports.mjs
python clinical/faers_train.py
npm test
npm run build
```

The IST, GUSTO-I and VitalDB inputs have checksum checks. The openFDA query follows [search-after links](https://open.fda.gov/apis/paging/) monthly, keeps a local cache and checks each page against reported totals. Future queries can yield revised results. The original aggregate export includes monthly search strings, counts, update dates and hashes to detect changes. Rebuilding the HTML from supplied outputs needs only the npm commands. See the [main README](../README.md) for the separate synthetic network experiment, anatomical attribution and simulation assumptions.

**Suggested project description.** Built an offline 3D medication simulator with a separate real-data research module. Implemented regularised outcome models, site-held-out evaluation, randomised treatment subgroup tests and a year-held-out drug safety report classifier. Reported uncertainty and withheld unsupported individual predictions. No clinical deployment or individual treatment benefit has been established.
