# GUSTO-I historical acute myocardial infarction benchmark

## Scope and source

The model estimates all-cause death within 30 days after acute myocardial infarction (MI) in a historical trial setting. This is a prognosis exercise for the heart scenario. The endpoint does not identify organ injury, drug toxicity or cause of death. Do not use it to choose a treatment, assess contemporary care, model oral anticoagulants or predict outcomes in atrial fibrillation.

The [GUSTO investigators’ 1993 randomized trial](https://doi.org/10.1056/NEJM199309023291001) enrolled 41,021 people. The [anonymized predtools version](https://resplab.github.io/predtools/reference/gusto.html) describes 40,830 rows. We used the [libuplift CSV extract](https://github.com/jszymon/uplift_sklearn_data/releases/download/GUSTO/GUSTO.csv.gz), which has 27 columns. The [libuplift loader](https://libuplift.readthedocs.io/en/latest/_modules/libuplift/datasets/Gusto.html) supplies its SHA-256 and describes field changes. The 191-person difference from the original enrollment cannot be attributed to a particular exclusion from this extract alone. The analysis uses every available row. It is not a full intention-to-treat reconstruction.

The [predtools package](https://cran.r-project.org/web/packages/predtools/index.html) lists GPL-2 or GPL-3. The specific CSV release does not establish a separate redistribution license here. The clinical records stay in the local ignored data folder. The distributable results contain only fitted weights, aggregate statistics and two invented case descriptions with their model outputs. Credit the GUSTO Investigators, Duke Clinical Research Institute, predtools and libuplift.

## Treatment and endpoint audit

The primary trial had four arms. The extract pools streptokinase with either subcutaneous or intravenous heparin under SK. The other two strategies combine streptokinase and tissue plasminogen activator (SK+tPA), or use accelerated tPA, each with intravenous heparin. The three strategy labels come from the released tx field. The binary variable day30 indicates death within 30 days.

| Released strategy | Deaths / records | Observed rate | 95% Wilson interval |
| --- | ---: | ---: | ---: |
| Streptokinase (pooled) | 1,475 / 20,162 | 7.32% | 6.96–7.68% |
| Streptokinase + tPA | 723 / 10,320 | 7.01% | 6.53–7.51% |
| Accelerated tPA | 653 / 10,348 | 6.31% | 5.86–6.80% |

These full-extract proportions are consistent with the [published rates](https://pubmed.ncbi.nlm.nih.gov/8204123/) of 7.2% and 7.4% for the two streptokinase arms, 7.0% for the combination and 6.3% for accelerated tPA. Wilson intervals describe each observed proportion separately. They do not quantify a treatment difference or uncertainty in a patient prediction. The extract does not support weighing competing harms such as intracranial bleeding against mortality.

## Training and internal evaluation

We allocated approximately 20% of each strategy × outcome stratum to the test partition using NumPy generator seed 20031993. Assuming one trial participant per row, the training partition contains 32,664 observations and 2,280 deaths. The held-out partition contains 8,166 observations and 571 deaths. No site, temporal or external holdout was performed. The extract has no participant ID for a separate duplicate-person check. Upstream preprocessing cannot be fully audited.

The inputs are age, sex, entry heart rate, systolic pressure, diabetes, hypertension, previous MI, infarct location, Killip class and treatment assignment. Four nonpositive pulse values and six nonpositive systolic pressures were treated as missing and replaced by training-only positive medians of 74 and 130 respectively. Fixed linear hinges model pulse above 80 and systolic pressure above 120. The predictor list excludes time to relief (ttr), clinical outcomes, geographic labels and redundant flags. It uses no variables requiring information after treatment.

A logistic model uses training-only standardization and a fixed L2 penalty of 1 on standardized coefficients, with the intercept unpenalized. The saved coefficients have been converted to raw input units. Reference categories include male, inferior MI, Killip I and pooled streptokinase. Each assignment has a constant shift on the log-odds scale. No treatment-by-patient interaction is fitted. Changes in predicted probability between strategies do not establish individual causal benefit.

| Held-out predictor | AUROC | Brier score |
| --- | ---: | ---: |
| Training prevalence | 0.5000 | 0.06503 |
| Training rate per assigned arm | 0.5157 | 0.06502 |
| Clinical inputs alone | 0.8189 | 0.05599 |
| Clinical inputs plus assigned arm | 0.8190 | 0.05589 |

The clinical inputs account for almost all discrimination. The full model’s mean predicted probability was 6.78% against 6.99% observed in the held-out set. This internal comparison provides no evidence of clinical deployment readiness or reliable individualized treatment selection. The two fictional examples in gusto.json use the training-partition model only.

## Reproduction

Run these commands from the clinical folder using Python with NumPy and pandas. The fetcher retrieves a public archive and checks the loader’s digest. The training script verifies that digest again and asserts that rounded grouped death rates match the published pattern. A previously verified local archive can be reused without a new download.

```sh
python gusto_fetch.py
python gusto_train.py
```

The generated gusto.json stores probabilities on the 0–1 scale. Its arm rates use all available rows. Its evaluation metrics use only held-out rows. The case predictions are illustrative model outputs for fictional profiles, with no real records copied into the file.
