# External assay evaluation protocol

[external_concentration.py](./external_concentration.py) is an optional local tool for comparing **two externally supplied, frozen concentration models** with matched assay results. Its included self-test uses wholly fictional numbers. No independent patient cohort was evaluated by this script. The [normalised single-input forecasts](./EXPOSURE.md), synthetic intervals, repeated input traces and aggregate study estimates cannot be submitted as concentrations.

This tool does not fit a model, choose a comparator or query a hospital. A valid analysis first requires an appropriate model predicting measured concentration in ng/mL, matched observation definitions, data access, institutional review and any applicable consent decisions. See [an example of external PK evaluation with recorded assay timing](https://pmc.ncbi.nlm.nih.gov/articles/PMC9967935/). Its population and protocol do not validate this app.

## Preparation

1. Define one indication, medicine, oral formulation, active analyte, assay method and harmonised concentration unit. Use separate analyses when any of these differ. The code checks the declared medicine, route, assay code and unit. It cannot verify the laboratory calibration, analyte identity, clinical context or the truth of a unit label.
2. Freeze the protocol, two models, training transformations, calibration procedure and target interval coverage before unlocking outcomes. Select a clinically justified forecast horizon, sampling tolerance and a meaningful error margin in advance. Use an independent site or time period. Track the selection process, deviations, enrolment, exclusions and any treatment between origin and outcome.
3. Pseudonymise consistently in an approved environment. Keep the identity linkage, raw records, all three CSVs and any generated reports outside the repository. Keep the inputs out of cloud-synchronised folders. The command does no networking and prints aggregate numbers only. Small groups and even aggregate results can be sensitive. Apply local disclosure rules before sharing.
4. Register one row for each planned sample, including abstentions, samples below the quantification limit and missing samples. The forecast team locks its predictions before receiving the linked measurements. An independent evaluator uses the same subject and sample keys to join files. Keep a separate full log of the baseline covariates, administration history, sample processing, missed observations and reasons for exclusions.

## CSV contract

All three files use UTF-8, comma delimiters and exactly the headers shown in this order. No extra columns. Keys and assay codes use 1 to 64 letters, digits, underscores or hyphens starting with a letter or digit. Use the same opaque participant key across all periods and files. Timestamps require seconds and an explicit offset, for example `2024-03-10T08:30:00+00:00`. Times are compared in UTC.

### Development roster

```csv
patient_key
```

Include every participant used in development, tuning, training or calibration for either method. The roster must be nonempty. Any shared participant with the evaluation data stops the run. The integrity and completeness of roster linkage require independent verification.

### Frozen predictions

```csv
patient_key,sample_key,medicine,dose_at,dose_mg,route,unit,origin_at,last_input_at,target_at,primary,primary_lo,primary_hi,comparator,comparator_lo,comparator_hi
```

### Withheld outcomes

```csv
patient_key,sample_key,medicine,dose_at,dose_mg,route,unit,sample_at,assay,endpoint,lloq_ng_ml,observed_ng_ml
```

- The composite patient and sample key identifies a single planned observation and must occur exactly once in each file. Every observation must have a forecast row, even if both methods abstain. Do not silently drop an unmatched sample.
- `medicine` is one lowercase project identifier, `apixaban`, `dabigatran` or `warfarin`. Use `oral` and `ng/mL` for the route and output unit. `dose_at` is the verified index administration time and `dose_mg` the positive amount in mg, identical in the two records. Actual treatment history and covariate handling must be reviewed upstream. These fields do not define a dosing regimen.
- `origin_at` is the simulated or prospective forecast time. `last_input_at` is the availability time of the latest feature used by either model, including the index administration. It must fall between the dose and origin, inclusive. `target_at` is exactly the prespecified horizon after the origin. These timestamps alone cannot rule out leakage. Audit feature availability and the frozen prediction manifest separately.
- Each model supplies a nonnegative point estimate and lower and upper prediction limits containing that estimate in ng/mL. Leave all three fields blank for an abstention. Both methods must target the declared nominal coverage.
- `sample_at` is the specimen time, strictly after the forecast origin and within the declared tolerance of the target. Repeated samples for a participant may not share a timestamp. `assay` is a method code consistent across the study. `lloq_ng_ml` is the assay's lower limit of quantification.
- `endpoint` takes one of three values. For `measured`, provide the observation at or above the assay limit. For `below_limit`, provide a positive limit and a blank observation. For `missing`, leave both sample time and observation blank. Do not substitute zero for a censored result.

## Run locally

Python 3.10+ with NumPy. The self-test needs no CSVs and creates no participant files.

```sh
python external_concentration.py --self-test
```

For an authorised analysis, supply all seven arguments. This example shows syntax with placeholder files and arbitrary timing values. Select actual parameters under the study protocol.

```sh
python external_concentration.py --predictions ../study/frozen.csv --outcomes ../study/assays.csv --development ../study/development.csv --medicine apixaban --horizon-hours 24 --tolerance-minutes 15 --nominal-coverage 0.9
```

## Interpret the output

The summary records the number of registered observations, quantifiable measurements, below-limit samples, missing samples and each model's abstentions. These counts can overlap. Only quantifiable measurements with predictions from both models enter the paired comparison. The program fails if none qualify. Missingness, censoring, differential monitoring and model abstentions can bias the paired subset. Plan sensitivity analyses for those mechanisms separately.

For each retained participant, the tool averages errors across that person's paired samples, then averages those participant summaries with equal weight. It reports signed bias (prediction minus measurement), mean absolute error, prediction interval coverage and mean interval width. The paired difference is primary minus comparator mean absolute error. A negative value favours the primary model.

The 95% percentile interval uses 2,000 paired bootstrap draws of participants with replacement, seed 675319. It is omitted for a single participant and unreliable for small groups. These resamples keep each participant's repeated episodes together. They do not model site clustering or training variation. Account separately for site effects and clinically prespecified subgroups in a full study. The summary does not establish real-world safety, clinical outcomes or appropriate individual treatment.
