# openFDA · Classifying submitted safety reports

**Research question.** Among selected FDA safety reports that name apixaban, dabigatran or warfarin as a suspected medicine, how well can the structured report fields distinguish reports that mention gastrointestinal bleeding, intracranial bleeding or acute kidney injury?

**Scope.** These are retrospective report-content classifiers. The unit is one submitted safety report. A mention is a term recorded by a reporter, without adjudication of causality or timing. A missing term means only that it was absent from the selected reaction list. The database gives no count of treated people who never had a report. No patient-level estimates, drug ranking or treatment choices are derived from this study.

## Source and reuse

The source is the US Food and Drug Administration’s [openFDA drug adverse event endpoint](https://open.fda.gov/apis/drug/event/), drawing on FAERS, now AEMS. The source update recorded by the API was **2026-10-28**. This project uses a filtered public extract. It does not combine these reports with clinical trial or hospital records. See [FDA's postmarket safety explanations](https://www.fda.gov/drugs/cder-conversations/understanding-cders-postmarket-safety-surveillance-programs-and-public-data), [FDA dashboard notes on the versions of cases](https://fis.fda.gov/extensions/fpdwidgets/2e01da82-13fe-40e0-8c38-4da505737e36.html) and the [openFDA license and terms](https://open.fda.gov/license/). Check the source terms for permitted reuse and any third-party terminology restrictions. This project distributes no source report records, proprietary vocabulary files or personal identifiers. FDA has not evaluated or endorsed these models.

**Retrieval.** The script queries each month of 2024–2025 with this pattern, using the actual first and last day of each month.

```text
receivedate:[YYYYMM01 TO YYYYMMDD] AND patient.drug.openfda.generic_name:(APIXABAN OR WARFARIN OR DABIGATRAN)
```

`fetch-reports.mjs` follows the API pagination links, checks monthly totals and retains only the required fields. The supplementary harmonised name search can miss reports with absent or inconsistent product mappings. This is a sample defined by an API query. Current API values can change as FDA updates or deletes reports. Inactive or superseded reports absent from this view cannot be recovered here. The quarterly ASCII deletion files and their identifiers are outside this API pipeline.

## Selection and flow

The query uses the original received date. We remove missing report identifiers and unparseable versions. For repeated safety report IDs, we retain the largest numeric version, breaking ties with the most recent receipt date and then the first record encountered. Each report ID can appear in one period only. Multiple reporters or different IDs for the same clinical event can still coexist.

To keep later updates out of an earlier calendar year, we exclude a retained report when its latest receipt date falls after its original year. This can favour short follow-up and exclude long or complex histories, especially for submissions late in a year. The analysis uses a later API snapshot split by original year and cannot reconstruct what was available on each past date.

| Selection step | Reports |
| --- | ---: |
| Retrieved from 24 monthly queries | 59,244 |
| Excluded for missing ID or version | 0 |
| Superseded or repeated report rows | 0 |
| Unique report IDs | 59,244 |
| Excluded for invalid dates | 0 |
| Excluded for update in a later calendar year | 4,706 |
| Excluded for absent drug entries or no suspected target | 28,267 |
| Excluded for more than one distinct suspected target | 144 |
| Excluded for missing reaction terms | 0 |
| Eligible reports | 26,127 |
| 2024 training reports | 15,299 |
| 2025 test reports | 10,828 |

For each suspect entry with `drugcharacterization=1`, we match the reported product, harmonised generic name, brand name and substance name using case-insensitive whole words. Groups are apixaban or Eliquis, dabigatran or Pradaxa, and warfarin or Coumadin or Jantoven. Exactly one of these three distinct target drugs must be a suspect. Repeated entries for the same target qualify. Other medicines may be listed as suspect, interacting or concomitant. The API suspect designation does not establish primary suspicion or a causal relationship.

| Selected report characteristics | 2024 | 2025 |
| --- | ---: | ---: |
| Apixaban as suspected target | 13,724 | 9,583 |
| Warfarin as suspected target | 911 | 727 |
| Dabigatran as suspected target | 664 | 518 |
| Atrial fibrillation or flutter | 2,819 | 2,465 |
| Venous thromboembolism | 895 | 814 |
| Indication missing or unknown | 9,723 | 5,769 |
| Other specified indication | 1,892 | 1,800 |
| Age missing or unusable | 2,231 | 2,299 |
| Sex unreported or unknown | 1,335 | 1,749 |

Indications come only from suspected target entries. Broad groups are exact terms for atrial fibrillation/flutter, venous thromboembolism, other or unknown. The first two groups may overlap. The case mix includes multiple indications, including reports with no stated indication. No claim about atrial fibrillation treatment follows from these results.

## Endpoints and model

There are three separate binary labels. One report can have multiple labels. Each requires an exact reaction preferred-term match after uppercasing, normalising whitespace and harmonising the US spellings of haemorrhage and haematoma. The hand-selected term lists in `faers.json` and `faers_train.py` are intentionally narrow.

- **Gastrointestinal bleeding** covers explicit bleeding in the gastrointestinal tract and selected ulcer bleeding terms. Symptoms alone are excluded.
- **Intracranial bleeding** covers selected intracranial, cerebral, subarachnoid, subdural and intraventricular bleeding terms and haemorrhagic stroke.
- **Acute kidney injury** requires the exact reaction term. Laboratory values, baseline kidney function and clinical AKI adjudication are unavailable.

Each classifier is a logistic regression with a fixed L2 penalty of 1 on the summed loss scale and an unpenalised intercept. Features include recorded onset age, missing age, recorded sex and missing sex, suspected target, its indication group, log total drug entries capped at 40 entries and co-listed aspirin, selected NSAIDs or selected other antiplatelet medicines. Age uses E2B units, is centred at 65 years, clipped at 100 years and divided by ten. Unknown ages map to the centre and have a separate missing flag. The two drug indicators use warfarin as the reference. No reaction text, seriousness or outcome fields enter the predictors. Drug lists and indications can reflect documentation after an event, so these features are unsuitable as a pre-treatment chart.

The 2024 reports fit each model. The 2025 reports evaluate the fixed model. We compare a constant predictor set to 2024 prevalence, a logistic model containing only the named suspect and the full classifier. We withhold estimates if either class has fewer than 30 training reports or 10 test reports. Performance does not establish clinical validity.

## Temporal evaluation

| Reaction mention | 2024 positive | 2025 positive | Suspect-only AUROC | Full AUROC [95% interval] | Full AP | Reference AP |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Gastrointestinal bleeding | 713 | 645 | 0.579 | 0.725 [0.704, 0.745] | 0.180 | 0.060 |
| Intracranial bleeding | 447 | 426 | 0.526 | 0.681 [0.655, 0.706] | 0.077 | 0.039 |
| Acute kidney injury | 150 | 147 | 0.558 | 0.739 [0.702, 0.774] | 0.034 | 0.014 |

| Reaction mention | Constant Brier | Suspect-only Brier | Full Brier | Full − constant [95% interval] |
| --- | ---: | ---: | ---: | ---: |
| Gastrointestinal bleeding | 0.056188 | 0.055403 | 0.053068 | -0.003120 [-0.003872, -0.002362] |
| Intracranial bleeding | 0.037897 | 0.037953 | 0.037302 | -0.000595 [-0.000900, -0.000300] |
| Acute kidney injury | 0.013406 | 0.013383 | 0.013348 | -0.000057 [-0.000184, 0.000054] |

AUROC measures ranking of reports mentioning an endpoint versus other reports. A constant score has AUROC 0.5. AP is average precision. For tied constant predictions, AP equals the share of positive reports in the test set. Brier is mean squared error for these report labels. Lower values are better. Intervals use 1,000 ordinary bootstrap samples of test reports with paired comparisons and fixed training fits. They omit model refitting, reporting bias and any residual dependence between reports.

The full model ranked report mentions better than chance across all three endpoints. Brier scores improved over the constant predictor for the bleeding endpoints. For acute kidney injury the interval on the Brier difference includes zero, and AP was only 0.034. An AUROC of 0.739 for that endpoint alone overstates the practical strength of the result.

The case mix also shifted over time. Apixaban accounted for 89.7% of training and 88.5% of test reports. The indication was missing or unknown in 63.6% of training and 53.3% of test reports. Such variation in documentation can itself help predict which reactions are recorded. Results on the pooled sample offer little assurance about either smaller drug group.

**Limits for MedTwin.** Spontaneous reporting is affected by missing or incomplete histories, duplicate and stimulated reporting, regulatory changes, exposure prevalence and unequal reporting practices across products. No untreated or event-free exposure denominator is available. These results cannot estimate incidence, organ injury probability for a patient, dose response, medication effectiveness or an optimal alternative. They are presented separately from the virtual patient's PK and clinical review.

## Reproduction

Install Node.js 22+ and Python 3.10+ with NumPy. Run these commands from the clinical directory.

```sh
node fetch-reports.mjs
python faers_train.py
```

The first command requires internet access and creates filtered monthly files under `data/faers/`. Keep the raw cache local and outside any shared archive. The second command reads all 24 months and writes reproducible aggregate results, source counts, exact query strings and monthly compressed file SHA-256 digests to `faers.json`. No identifiable report fields or row-level predictions are saved in this output. A refreshed API snapshot may yield different counts or metrics.
