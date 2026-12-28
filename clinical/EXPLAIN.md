# How MedTwin explains study estimates

Open **Clinical studies**, pick a study and select a fictional example. The explanation shows how its estimated outcome probability differs from a fixed reference example in the same study. Choose the reference itself to see the zero-difference case.

These comparisons explain the fitted model's arithmetic. They cannot show that a feature caused an event or that changing a treatment would improve someone's outcome. The separate editable medication record supplies no variables to these research models.

## Which cases can be compared?

| Study | Reference profile | What stays fixed |
| --- | --- | --- |
| [International Stroke Trial](./Study-Report.md) | Alert 61-year-old woman, systolic blood pressure 146 mmHg, eight-hour delay and two deficits | Same endpoint and both randomised assignments |
| [GUSTO-I](./gusto.md) | 58-year-old man, Killip class I, inferior infarction, pulse 72 bpm and systolic blood pressure 135 mmHg | Same 30-day endpoint and trial assignment |
| [VitalDB](./vital.md) | Fictional surgery A, age 45, preoperative creatinine 0.7 mg/dL and two hours of anesthesia | Same measured creatinine outcome and predictor set |

The reference is the first invented profile in each released model file. Its probability is not a cohort average, an untreated risk or a target. Holding trial assignment fixed makes the comparison about profile differences. In VitalDB the selected predictor set controls which variables enter the explanation. Medication flags appear only in the model that includes them.

## Reading a contribution

Each fitted model is a regularised logistic regression. Let `p0` denote the reference prediction and `p1` the selected prediction. The model works on the natural log odds scale.

```text
logit(p) = ln(p / (1 − p))
feature contribution = fitted coefficient × (selected input − reference input)
score = logit(p0) + sum(feature contributions)
p1 = 1 / (1 + exp(−score))
```

The intercept and all identical inputs cancel. A positive contribution raises the score and a negative one lowers it. The units are log odds. Reading them as percentage points would be incorrect. Contributions are sorted by absolute magnitude. The summed contributions recover the unrounded model score within numerical precision, even when the interface rounds values for display.

The [implementation](./explain.js) combines encoded columns belonging to the same GUSTO-I variable, including both pulse and blood pressure hinge terms. It uses the fitted logarithmic transformations for VitalDB creatinine and anesthesia duration. This direct calculation requires no separate explanation model or sampling procedure.

### Worked example

Select VitalDB, fictional surgery B and the model with medication records. The reference estimate for surgery A is 1.24%. The estimate for B is 13.35%. The change in recorded ASA class contributes approximately +0.786 log odds and the change from two to four hours of anesthesia contributes approximately +0.521. Other inputs also changed. The comparison cannot isolate the effect of a drug. These are examples for a historical surgical cohort with only 54 measured events. See the [selection and evaluation notes](./vital.md).

## Scope and checks

The stroke study withholds three endpoints where the existing validation rule failed. This module preserves the same restrictions. It also returns no explanation for population-level AF trial tables, reported-event classifiers, subgroup comparisons or new patient records. The available data do not support individualised AF treatment predictions.

Run the checks from the project root.

```sh
node --test clinical/explain.test.mjs
```

The [tests](./explain.test.mjs) verify all 36 displayed stroke combinations, six GUSTO-I combinations and six VitalDB combinations. They check that 36 withheld stroke combinations remain hidden, that assignment stays fixed within each trial comparison and that unsupported inputs produce no estimates. The checks establish computational consistency only. For evaluation metrics, calibration and training sources, see the [study report](./Study-Report.md).
