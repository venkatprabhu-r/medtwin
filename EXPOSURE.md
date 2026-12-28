# Repeated oral inputs and forecast uncertainty

These are two separate educational experiments. Both require a supported fictional record and honour the simulator's pause conditions. They share the current medicine and kidney preset. No entered regimen, clinical assay, free-text note or real patient record is parsed.

## A. Follow a sequence of fictional inputs

Open **Safety & report → Repeated inputs**. Choose a medicine. The reference timeline starts empty at hour -72 and ends at +48. Hour 0 marks the case review. Move the slider through the example to see how much of each previous input remains in the body. In the contribution table, later events enter the totals only when their time arrives.

1. Set the earlier kidney preset, then compare the amount before and after hour 0. The preset from hour 0 onward comes from the record.
2. Edit an hour, add or remove an event, or uncheck **Include**. The solid line counts the included events. When any event is omitted, the dashed comparison shows what the curve would look like with all listed inputs included.
3. Reset the example to restore the initial fictional times. Events are held in memory for this scenario and medicine. They never update the medication history, anatomical animation, comparison report or safety alerts.

Each event adds one normalised unit to the pending compartment. One unit represents the fraction of a hypothetical oral input eventually available to the systemic circulation. It has no dose, concentration or therapeutic interpretation. Multiple inputs can leave more than one unit in the body. Times must be distinct, in half-hour steps, with one to eight rows. These are display limits. The starting times of -32, -11 and 0 hours are arbitrary examples.

### Calculation

The simulator adds the independent responses from the [one-compartment reference model](./pk.js). For an included event at or before the chosen time, the pending fraction is `exp(-ka × t)` and the systemic fraction is `ka/(ka - ke) × (exp(-ke × t) - exp(-ka × t))`. Here `t` is the time since the event, `ka` the first-order absorption rate and `ke = ln(2)/half-life`. Earlier and current presets can differ. For an earlier event, calculate its pending and systemic amounts, G0 and B0, at the review. After the review, propagate the two states using the new removal rate.

- Pending at elapsed time t equals G0 times the pending fraction under the new preset.
- Systemic at elapsed time t equals B0 times `exp(-ke × t)`, plus G0 times the systemic fraction for a fresh input under the new preset.
- Removed equals the total included units so far minus the pending and systemic amounts. No mass is introduced by changing the preset.

A change of preset is a deliberately abrupt modelling assumption. Warfarin has a fixed half-life in this reference model. The calculation assumes linear kinetics, identical events and an empty starting state. It lacks absorption variability across events, real doses, tissue compartments, response measurements and interactions. It cannot infer adherence or recommend a regimen. The single-input uncertainty analysis below does not apply to the timeline.

## B. Compare three single-input forecasts

Open **Safety & report → Explain AI**, select a fictional earlier exposure and choose 24 or 48 hours. The estimates are normalised systemic amounts after one input. The two history-based methods use the same three earlier synthetic fractions at 4, 12 and 24 hours. With no earlier measurements this experiment abstains.

- **Reference** uses the current preset without history.
- **Fitted PK** selects a single elimination half-life multiplier from 0.70 to 1.35 in increments of 0.005. It minimises summed squared errors on the earlier episode and transfers that multiplier to the current preset.
- **Neural** uses the frozen [exposure network](./exposure-net.json). The bands surround the direct estimates. The smoothed curve in the original demonstration can differ slightly.

### Calibration and independent synthetic testing

[The calibration script](./train_uncertainty.py) uses the actual absorption constants and reference half-lives in the app. It never retrains the network. The original 24,000 training profiles and 6,000 test profiles sampled continuous parameter ranges. This additional experiment conditions on the app's nine combinations of medicine and kidney preset. The different parameter distributions can change which method appears best.

NumPy SeedSequence 819337 creates separate calibration and test streams per combination. Each contains 2,000 synthetic profiles per combination, giving 18,000 calibration and 18,000 test profiles. Warfarin repeats the same PK parameters across three presets with independently generated data. Equal weighting of the nine combinations is a design choice with no assumed population prevalence.

For each method and combination, calculate each calibration profile's larger absolute error across the two horizons. Take the 1,801st smallest value, the ceiling of (2,000 + 1) times 0.90. Add and subtract this radius from each prediction and clip to [0,1]. Joint coverage requires that both true simulated amounts fall inside their respective bands. The target is 90% across new, exchangeable profiles in the same combination. There is no guarantee for an individual history, an altered generator or a patient. See [Angelopoulos and Bates, split conformal prediction](https://arxiv.org/abs/2107.07511).

### Stress tests

Stable tests transfer the same hidden personal multiplier between the previous and current episodes and add independent Gaussian noise with a standard deviation of one percentage point to each previous observation. Higher noise triples that deviation while preserving the noise draws, subjects and outcomes. The unrelated-history control redraws the current multiplier independently, retaining the original noisy observations. Both tests reuse the held-out profiles. Neither recalibrates the intervals.

Mean absolute errors are expressed in percentage points of systemic amount, equally weighted over 24 and 48 hours. Coverage is the proportion of synthetic profiles with both time points covered.

| Test | Reference error | Fitted PK error | Neural error | Reference coverage | Fitted PK coverage | Neural coverage |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stable history | 4.8614 | 0.5565 | 0.5637 | 90.53% | 89.57% | 89.76% |
| Higher noise | 4.8614 | 1.5835 | 1.6055 | 90.53% | 44.62% | 43.12% |
| Unrelated history | 4.8645 | 6.5354 | 6.4983 | 90.56% | 11.09% | 11.28% |

Stable-history results by medicine, each averaged across the three reference presets, show how little separates the history-based methods. The last column gives the 95% bootstrap interval for fitted PK error minus neural error. A positive difference favours the network.

| Medicine | Reference error | Fitted PK error | Neural error | Paired interval, percentage points |
| --- | ---: | ---: | ---: | ---: |
| Apixaban | 4.6895 | 0.4516 | 0.4666 | -0.0182 to -0.0119 |
| Dabigatran | 4.8183 | 0.4556 | 0.4664 | -0.0142 to -0.0074 |
| Warfarin | 5.0766 | 0.7622 | 0.7580 | -0.0014 to +0.0092 |
| All three | 4.8614 | 0.5565 | 0.5637 | -0.0095 to -0.0047 |

Bootstrap resampling uses 1,000 draws of entire profiles within each medicine and preset, retaining both times and methods together. Percentile intervals treat the generator and fitted weights as fixed. The [saved results](./uncertainty.json) include all nine combinations and both horizons.

**Interpretation.** In the stable experiment, the simpler fitted model has slightly lower pooled error. When the personal multiplier does not persist, using no history gives the lowest error. History-based bands lose much of their coverage under both stress conditions. These are assumptions to test independently before relying on any transfer of historical observations. There is no demonstrated clinical advantage for the neural model.

## Reproduce the experiment

Use Node.js 24, Python 3.10 or later and NumPy. Run the commands at the repository root. The first three commands verify the saved weights, calibration, test results and integration. The fourth regenerates the synthetic calibration file. Rebuild the standalone HTML after intentional changes.

```sh
python train_exposure.py --check
python train_uncertainty.py --check
node --test exposure-research.test.mjs
python train_uncertainty.py
npm run build
```

## Requirements for measured external validation

The [separate profile comparison](./clinical/REFERENCE-PK.md) uses published concentrations to check scaled reference curves. It does not validate the synthetic neural forecast. A future study requires authorised data access, an appropriate study protocol and a calibrated model whose output matches the assay quantity and units. A normalised amount cannot be compared directly with ng/mL. The UI's fixed example measurements are synthetic. For an example of evaluation against observed concentrations with corresponding recorded administration and sampling times, see [this external PK study](https://pmc.ncbi.nlm.nih.gov/articles/PMC9967935/). Its population and indication differ from this simulator's teaching scenarios.

1. Choose one medicine, formulation, indication, population and target analyte. Prespecify prediction time, horizon, independent sites or time periods, acceptable error margin and handling of missing or censored observations.
2. Use pseudonymous patient and episode identifiers, measured dose units, exact administration and sampling times with time zones, route, verified adherence history, relevant covariates and contemporaneous kidney measurements. Record assay method, measured analyte, units, detection limits and timing uncertainty.
3. Freeze each model, its interval construction and its comparator before testing. Keep every observation from a patient on the same side of development and external testing. Use only pre-forecast information for model inputs. Record abstentions.
4. Compare predictions in the same units against eligible measured outcomes. Report bias, absolute error, interval coverage and width, subgroup performance and uncertainty clustered by patient. Distinguish monitoring selection from generalisability to all exposed people.
5. Keep the source data and row-level predictions in approved local storage outside the repository. Exposure accuracy alone cannot establish clinical utility or predict tissue injury.

The [local assay evaluation protocol](./EXTERNAL-VALIDATION.md) and [paired scoring tool](./external_concentration.py) implement data checks for a future study with independently supplied predictions and measured concentrations. The included self-test uses only invented data.
