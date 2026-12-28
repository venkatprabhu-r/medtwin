# VitalDB postoperative kidney laboratory model

**Question.** At the end of anesthesia, do recorded perioperative treatments add predictive information about a subsequent measured creatinine rise? This is an internal research benchmark for adults at a single center. It cannot determine whether a medicine injured a kidney, recommend an alternative, or estimate an anticoagulant’s effects in atrial fibrillation.

## Data and permissions

[Lee et al., Scientific Data (2022)](https://www.nature.com/articles/s41597-022-01411-5) describe the VitalDB surgical cohort from Seoul National University Hospital. The [VitalDB public API](https://api.vitaldb.net/) provides the [case table](https://api.vitaldb.net/cases) and [laboratory results](https://api.vitaldb.net/labs). See the [variable dictionary and license](https://vitaldb.net/docs/?documentId=OpenDataset%2FOverview.md) and [API time definitions](https://vitaldb.net/docs/?documentId=API%2FWeb_API_OpenDataset.md). The data are available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). VitalDB requires attribution, disclosure of changes and no re-identification attempts. Here, we filtered cases, linked de-identified laboratory observations, derived outcomes and fitted regressions. The output contains aggregate statistics, model parameters and invented examples. The original records and identifiers are excluded from the deliverable.

## Selection and timing

| Step | Remaining |
| --- | ---: |
| Source surgical cases, representing 6,090 people and 928,448 lab observations | 6,388 |
| People with a single case anywhere in the source | 5,853 |
| Age ≥18, operation within anesthesia, both with positive duration and anesthesia ≤24 hours | 5,775 |
| Exclude transplantation and recorded ASA classes outside 1–4, retain unknown ASA | 5,429 |
| A dated pre-anesthesia creatinine measured within 120 hours before anesthesia end | 3,011 |
| Latest such creatinine below 4 mg/dL | 2,949 |
| At least one creatinine 6–48 hours after anesthesia end | 2,267 |
| Met the measured rise definition | 54 |

The prediction cutoff is anesthesia end. All times are in seconds relative to the local recording start. Lab name `cr` identifies serum creatinine in mg/dL. Remove nonpositive or nonfinite values, exact duplicates and conflicting measurements with the same case and timestamp. The baseline is the last valid lab strictly before anesthesia starts and no earlier than 120 hours before the cutoff. This approach avoids reliance on undated summary fields and keeps every baseline–outcome pair within seven days. The baseline ceiling and transplant exclusion narrow the research population. They do not establish that all remaining patients had normal baseline kidneys.

An event means at least one test 6–48 hours after anesthesia ended was **≥1.5 times baseline**, or **≥0.3 mg/dL above baseline with the two measured samples at most 48 hours apart**. There were 42 ratio events, 21 absolute events and 9 meeting both. These thresholds come from [KDIGO 2012, section 2.1](https://kdigo.org/wp-content/uploads/2016/10/KDIGO-2012-AKI-Guideline-English.pdf#page=22). The 6-hour lower bound is a study choice to separate immediate perioperative measurements. The model uses only comparisons to the chosen pre-anesthesia baseline. It does not evaluate all possible serial pairs, urine output, dialysis, preexisting injury or clinical adjudication. Treat the outcome as a recorded creatinine signal, never as a confirmed acute kidney injury diagnosis.

**Observation bias.** The 682 without a follow-up test in this window were excluded. Classifying these cases as negative would invent outcomes. The measured group was older on average (61.0 vs 56.1 years) and more often had diabetes (12.5% vs 7.0%). Only 907 measured cases had any qualifying pair ≤48 hours apart for the absolute criterion. The others could qualify only through the ratio criterion. Repeat tests occurred in 1,032 cases and increase the opportunity to detect events. An observed negative means neither threshold was detected in available results.

## Models and validation

The models use ridge logistic regression and the same 2,267 unique patients. Assignment to five held-out folds was stratified by outcome with seed 47319. No person appears in more than one fold. Training folds determine feature means and standard deviations. The L2 penalty is 20 on the sum-loss scale with an unpenalized intercept. Each patient contributes one held-out prediction per model. No medication threshold, score cutoff or hyperparameter was selected using the held-out metrics.

1. The baseline model uses age in years, recorded male sex, preoperative hypertension and diabetes, emergency status, ASA class 3–4, missing ASA indicator, natural log of baseline creatinine in mg/dL, and hours from baseline lab to anesthesia start. Class 1–2 is the ASA reference.
2. The duration model adds the natural log of anesthesia duration in hours. This separates elapsed procedure time from medication indicators.
3. The treatment model also includes indicators for a positive recorded intraoperative amount of propofol bolus, fentanyl, rocuronium, ephedrine and phenylephrine. A zero in these specific fields does not prove that every route or other related treatment was absent. No later postoperative measurements, discharge status, mortality, or ICU length of stay enter predictors.

| Model | AUROC | Brier score | Calibration slope |
| --- | ---: | ---: | ---: |
| Training-fold event frequency | — | 0.023253 | — |
| Baseline | 0.623 | 0.023176 | 0.841 |
| Baseline plus duration | 0.688 | 0.022958 | 1.054 |
| Baseline, duration and medication indicators | 0.702 | 0.022923 | 0.964 |

Higher AUROC and lower Brier are preferable. The full model’s approximate 95% interval for AUROC was 0.641–0.763. Medication indicators added 0.014 AUROC beyond duration (95% interval −0.023 to +0.051). The corresponding Brier difference was −0.000035 (−0.000249 to +0.000169). Both intervals include zero. The benchmark gives little evidence of an independent improvement attributable to the medication features. These paired percentile intervals use 1,000 patient bootstrap samples with out-of-fold predictions fixed. They omit refitting and site-to-site uncertainty.

Calibration intercept and slope are estimated jointly by regressing the outcome on the logit of held-out probabilities. The full model had mean predicted frequency 2.386% and observed frequency 2.382%. In the lowest fifth, 1 event occurred among 454 people against a mean prediction of 0.83%. The highest fifth had 22 events among 453 against 5.47%. The small event count limits calibration precision. The Brier score is strongly influenced by the low event frequency.

**Clinical limits.** Treatment selection, complications and monitoring are related. An intraoperative drug indicator can reflect underlying instability, case complexity or practice patterns. Only 33 people in the analytic sample lacked recorded rocuronium. Effects for sparse categories are particularly uncertain. Toggling a medicine in this model cannot establish the causal benefit or harm of starting, stopping or substituting it. Example A and B are invented surgical scenarios with multiple simultaneous differences. Their values illustrate model computation only. This model has no temporal or external validation.

## Reproduction

From this folder with Python 3.10+, NumPy and pandas installed, run the following commands.

```sh
python vital_fetch.py
python vital_train.py
```

The downloader saves two decompressed CSV files under `data/` and verifies their SHA-256 checksums. The training script rechecks both and writes `vital.json`. Calculations were checked with NumPy 2.3.5 and pandas 3.0.1. Model coefficients in the output are refitted on the full eligible sample and transformed back to the stated predictor units. For each model calculate `logit = intercept + sum(coefficient × predictor)` and `probability = 1 / (1 + exp(−logit))`. The example field `hoursFromBaseline` is elapsed time from the earlier lab to anesthesia start. Validation scores always refer to held-out fold predictions.
