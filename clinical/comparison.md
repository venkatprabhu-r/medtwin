# Can a model identify groups with different treatment benefits?

**Result.** Neither allocation showed conclusive separation. In the independent group of held-out hospitals, the observed difference between the two predicted strata was +15.1 events per 1,000 for aspirin and +28.8 for heparin. Both 95% intervals included zero and clinically important effects in either direction. These estimates cannot justify a personalised treatment recommendation.

## Question and data

This secondary research benchmark uses the [International Stroke Trial (IST-1) corrected data](https://doi.org/10.7488/ds/104) loaded by `train_trial.dataset()`. Two comparisons are evaluated separately. One compares allocation to aspirin against avoiding trial aspirin. The other compares any heparin allocation against avoiding trial heparin, pooling the trial’s heparin regimens including the pilot coding. Each comparison averages over the other randomised allocation, which is omitted from its predictors. They do not compare aspirin directly with heparin.

The endpoint is six-month death or dependence (OCCODE 1–2 versus 3–4). Of 19,435 participants, 150 had unavailable status and were excluded. The estimand concerns assignment among participants with measured outcomes. Actual receipt, adherence and subsequent care were never model inputs. This historical acute stroke population differs from stable atrial fibrillation patients considering long-term anticoagulation.

## Fixed analysis

1. Use the parent five-way hospital partition, generated on all cases before excluding missing outcomes. Hospital balancing uses sizes and seed 183712. Fit on folds 0–2 (11,563 people, 277 hospitals, 7,191 events) and evaluate once on folds 3–4 (7,722 people, 187 hospitals, 4,934 events). The sets of hospitals do not overlap. These are held-out sites within this experiment and trial. Other project analyses use the same trial.
2. Fit one separate ridge-logistic regression per comparison. Each uses the 15 baseline features from `train_trial.py`, the relevant randomised indicator centred at 0.5 and its interactions with all 15 baseline features. Baseline features include age, sex, systolic pressure, delay, consciousness, atrial fibrillation, previous aspirin and heparin, CT findings, counts of deficits and unassessed signs, and indicators for unavailable history. Use only training-fold means and standard deviations. The objective is the summed negative log-likelihood plus one half times 25 times the squared main-feature norm and one half times 100 times the squared interaction norm. Intercept and allocation are unpenalised.
3. For each participant, score the fitted model twice, with the same baseline and the allocation indicator set to avoid and then assigned. Predicted benefit is 1,000 times the difference in model probabilities, avoid minus assigned. Each model defines its own split from the median of training predictions. Scores strictly above that threshold form the predicted-larger group. Ties enter the predicted-smaller group. No model, threshold, endpoint or grouping adjustments were made using test performance.
4. Evaluate the observed difference in event rates between randomised arms in each held-out group. The key comparison is this difference in the predicted-larger group minus the corresponding difference in the predicted-smaller group. Positive values point toward more events prevented in the predicted-larger group. These are aggregate rates. An individual's two potential outcomes are never jointly observed.
5. For each of 2,000 draws (seed 183803), sample 187 test hospitals with replacement. Include their patients with multiplicity, preserving arm and group membership. Use the same hospital draw for both arms, strata and analyses. Recalculate the participant-weighted rates and their contrasts. Intervals are 2.5th and 97.5th percentiles with the model and threshold fixed. They omit uncertainty in learning the rule and do not adjust for multiple analyses.

## Held-out findings

The thresholds were +9.26 per 1,000 for aspirin and −2.68 for heparin. A group label refers to relative predicted benefit. It does not guarantee a positive effect.

| Allocation | Predicted stratum | Assigned events / n | Avoid events / n | Mean predicted benefit per 1,000 | Observed benefit per 1,000 (95% interval) |
| --- | --- | ---: | ---: | ---: | ---: |
| Aspirin | Larger | 864 / 1,807 | 914 / 1,838 | +32.0 | +19.1 (−17.5 to +53.4) |
| Aspirin | Smaller | 1,548 / 2,005 | 1,608 / 2,072 | −9.1 | +4.0 (−19.5 to +26.4) |
| Heparin | Larger | 1,167 / 1,965 | 1,159 / 1,904 | +14.4 | +14.8 (−12.3 to +38.7) |
| Heparin | Smaller | 1,311 / 1,917 | 1,297 / 1,936 | −15.4 | −13.9 (−43.5 to +19.5) |

| Observed larger minus smaller difference | Estimate per 1,000 | 95% hospital bootstrap interval |
| --- | ---: | ---: |
| Aspirin | +15.1 | −25.7 to +55.8 |
| Heparin | +28.8 | −16.2 to +67.4 |

The same 7,722 participants contribute to both comparisons. Do not add their counts across drugs. A model that predicts prognosis accurately may still fail to identify differential treatment benefit. Missing outcomes, the use of historical regimens and the single trial limit interpretation. A further study would require an independent population and a prespecified safety and benefit analysis. These results support neither a treatment switch nor a claim that a model-guided strategy improves care.

## Reproduction

With the existing local IST CSV, NumPy and pandas installed, run `python train_comparison.py` in the `clinical` folder. The script verifies the source through the parent loader and writes only stratified aggregate findings and design metadata in `comparison.json`. Arm probabilities are proportions. The `threshold`, `predicted`, `benefit`, `difference` and `ci` fields use events per 1,000.
