# Comparing the teaching curves with published plasma profiles

## Question

If the reference curve is scaled to early plasma samples, how far are its later values from observations in other published experiments? This is an exploratory check of the **shape** of two teaching curves. Scaling uses actual early concentrations and is unavailable in the general simulator. No user-entered profile receives a plasma forecast.

## Data and selection

- For dabigatran, the data source is the [Open Systems Pharmacology published data archive](https://github.com/Open-Systems-Pharmacology/Database-for-observed-data/tree/b171d65ad97ad9eb5e60cdc1a48d550b3c3f9947). We used all nine digitised control traces tagged individual in the profile sheet for [Delavenne et al.](https://pubmed.ncbi.nlm.nih.gov/23210726/), IDs 16219-16227, from the single-exposure period without clarithromycin. The study recruited ten volunteers. The workbook contains nine such profiles, so this does not represent all ten. Its study metadata use a generic aggregate classification. The profile rows and plotted subject labels distinguish these individual traces. A separate check used the arithmetic mean unconjugated plasma profile in [Bouhajib et al.](https://pubmed.ncbi.nlm.nih.gov/31652461/), ID 16269. Micrograms per litre and ng/mL are numerically equal.
- For apixaban, the [curated apixaban repository](https://github.com/matthiaskoenig/apixaban-model/tree/e88cafd8408f603653bddf1ca7c088acaa3a176b/simulations/Frost2013/datasets) supplies digitised sample means from [Frost et al.](https://pubmed.ncbi.nlm.nih.gov/22759198/). We selected the D2_5, D5, D10 and fasted series. These four curves describe groups. Conversion from mol/m³ to ng/mL uses a factor of 459,500 from the [apixaban molecular weight](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a454cd24-0c6d-46e8-b1e4-197388606175).
- This convenience selection was exploratory and used single oral exposures. Observations were inspected before writing the analysis. No blinded external model evaluation or independent replication is claimed.

## Analysis

Use each drug's existing 100 mL/min teaching reference. This fixed baseline is a modelling choice, not a measured clearance for any subject. For each trace, estimate one amplitude by ordinary least squares through the origin using only observations from after hour zero through hour 4. The coefficient is the sum of reference fraction times measured concentration divided by the sum of squared reference fractions. Multiply future reference fractions by this coefficient. One comparator repeats the four-hour measurement. A second adds elimination only by multiplying that measurement by 2 raised to the negative elapsed time divided by the drug’s reference half-life. This stronger baseline was added after inspecting the results.

Evaluate observations strictly after hour 4 through hour 48, excluding later follow-up. Calculate mean absolute error and mean signed error (prediction minus observation) per trace and then average traces equally within each source. There are no pooled individuals across sources.

| Published source | Curves | Later points | PK error | Last-value error | Decay error | PK bias |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Delavenne, dabigatran | 9 individual traces | 36 | 35.15 | 69.88 | 34.98 | +35.15 |
| Bouhajib, dabigatran | 1 group mean | 6 | 12.69 | 53.66 | 25.10 | +9.06 |
| Frost, apixaban | 4 group means | 28 | 26.33 | 80.39 | 26.67 | +26.33 |

All error columns are in ng/mL. The last observed points were at 23.5, 24 and 48 hours respectively. The reference curve overpredicted 36/36, 4/6 and 28/28 later observations. The simpler decay curve did slightly better in the nine Delavenne traces. Carrying the early value forward is a weak baseline for an elimination curve. Although the scaled PK curve had lower errors than this baseline, the positive bias in every source shows systematic overprediction on average. Digitisation, absorption delays, between-person differences, group averaging and the one-compartment assumptions can all affect this result. The design cannot establish why the error occurred. No clinical error threshold was chosen.

The neural model predicts a simulated systemic fraction and is excluded. No absolute concentration can be inferred from that fraction alone. The observations do not isolate renal effects, adverse organ outcomes or treatment benefit. For a future independently specified comparison, see [external evaluation requirements](../EXTERNAL-VALIDATION.md).

## Warfarin uses a separate 24-hour landmark

The [nlmixr2data documentation](https://nlmixr2.github.io/nlmixr2data/reference/warfarin.html) describes a historical dataset with 32 IDs, time in hours and concentration in mg/L. The [pinned archive](https://github.com/nlmixr2/nlmixr2data/blob/f2cfb01ade88d4d30e66f56b19efce2a2c6e26bd/data/warfarin.rda) contains 515 rows despite the documentation reporting 519. We use the published file as-is. No missing rows were reconstructed. The exposure record shows one positive baseline administration per ID. Only concentration observations (cp, evid 0) were included. Activity measurements were excluded.

There is no common four-hour measurement. After inspecting availability, we used the 24 h sample to scale the existing reference curve and evaluated hours 36 and 48. All 32 IDs had a single positive measurement at each of those three times. Each later prediction is the measured value at hour 24 times the reference fraction at the later time divided by the reference fraction at hour 24. No fitting used the later measurements.

The [64 later comparisons](./warfarin-landmark.json) gave mean absolute error 0.6491 mg/L and mean signed error -0.3371 mg/L. Repeating the hour-24 value gave mean absolute error 1.9547 mg/L. This is a late-phase decay check. At these times the input term is negligible. The result cannot establish absorption, a patient-specific elimination rate, INR response, clinical benefit or prescribed dose. Keep these units and time windows separate from the two earlier comparisons.

To reproduce, install `pyreadr==0.5.9` and `pandas` and run `python clinical/warfarin_profile.py --download`. The retrieved R archive stays in the ignored data folder. The script verifies its digest, structure and aggregate results.

## Reproduce

From the repository root with Python 3.10 or later, install `openpyxl` and run `python clinical/reference_pk.py --download`. The script checks source file digests, parses the original data locally in the ignored clinical data folder and compares the new aggregates to [the release](./reference-pk.json). Omit `--download` to repeat from the cache. Only `--write` replaces the saved aggregates. The original studies and curation projects retain their respective rights. No source workbooks, profile rows or patient-level predictions are included.
