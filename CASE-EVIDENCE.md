# MedTwin case review rules

**Research prototype for invented adult cases.** Enter fictional data only. A paused simulation means the case exceeds a software boundary. It never instructs someone to withhold or interrupt treatment. An available simulation does not establish safety, eligibility, dose or therapeutic benefit. A clinician would need a full assessment, local guidance, recent verified results and a complete medication reconciliation.

The [case review module](./case-rules.js) produces shared review prompts, one set of notes per drug and an optional renal reference setting for [the educational PK model](./pk.js). It is deterministic. No individual probability, medicine ranking or clinical trial model is inferred from the case. The same anatomical illustration is used across cases.

## Inputs and renal calculation

Use adult age in completed years, sex as represented in the historical equation, current weight in kg and height in cm. BMI is weight divided by height in metres squared. Select **one** kidney input.

- **Creatinine clearance (CrCl)** in mL/min selects the reference curve directly. Verify the value and method separately. A surface-area-indexed eGFR in mL/min/1.73 m² is not interchangeable with CrCl. See the [MHRA safety update on estimating kidney function](https://www.gov.uk/drug-safety-update/prescribing-medicines-in-renal-impairment-using-the-appropriate-estimate-of-renal-function-to-avoid-the-risk-of-adverse-drug-reactions).
- **Stable serum creatinine** in mg/dL enables an approximate Cockcroft–Gault calculation. The original equation describes adults and uses a sex adjustment. See [Cockcroft and Gault, 1976](https://pubmed.ncbi.nlm.nih.gov/1244564/) and [FDA equation reference, Appendix 3](https://www.accessdata.fda.gov/drugsatfda_docs/nda/2013/203595Orig1s000MedR.pdf#page=119).

```text
Estimated CrCl (mL/min) = (140 − age) × weight in kg × factor / (72 × serum creatinine in mg/dL)
factor = 1 for the male coefficient or 0.85 for the female coefficient
```

The estimate uses entered body weight. Muscle mass, hydration and diet can affect serum creatinine. A single result cannot establish steady state. The app suppresses the estimator above 120 kg or BMI 40 because it cannot choose an adjusted weight method. It also withholds the renal preset for dialysis, acute or unstable kidney function and pregnancy. See [NHS Specialist Pharmacy Service on kidney function](https://www.sps.nhs.uk/articles/calculating-kidney-function/) and [DOAC monitoring](https://www.sps.nhs.uk/monitorings/doacs-direct-oral-anticoagulants-monitoring/).

### How the animation changes

| Entered or calculated CrCl (mL/min) | Reference preset (mL/min) |
| --- | ---: |
| 30 to below 50 | 40 |
| 50 to below 80 | 65 |
| 80 through 120 | 100 |
| Missing, conflicting, below 30 or above 120 | Paused |

The case engine uses the unrounded clearance. The cutoffs and exact boundary handling are software choices for selecting one of three available illustrations. They draw on the renal groups in [Pradaxa §12.3, Table 8](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=80637981-d5a7-48cb-b7b2-f50807a8ab20) and the apixaban exposure study by [Chang et al.](https://pubmed.ncbi.nlm.nih.gov/26358690/). Warfarin uses an unchanged reference curve across these presets. These simplifications can create abrupt changes near a boundary and cannot estimate exposure at an exact patient value. They have no role in selecting doses.

## Case review and comparison

The comparison is limited to a hypothetical adult atrial fibrillation (AF) indication. The [ACC summary of the AF guideline](https://www.acc.org/latest-in-cardiology/ten-points-to-remember/2023/11/27/19/46/2023-acc-guideline-for-af-gl-af) describes why valve disease changes the treatment context. Mechanical valves and moderate or severe mitral stenosis pause the whole comparison. Other exclusions include active bleeding, advanced liver disease, pregnancy and an unconfirmed AF indication. Active bleeding takes priority in the review. See the bleeding warnings in [Eliquis §5.2](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a454cd24-0c6d-46e8-b1e4-197388606175) and [Pradaxa §5.2](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=80637981-d5a7-48cb-b7b2-f50807a8ab20).

- Each target-drug allergy pauses its own simulation. An unassessed allergy pauses all three. This conservative screen cannot determine reaction severity, formulation tolerance or cross-reactivity.
- Current and uncertain use are screened for possible overlap. A current or uncertain target anticoagulant pauses all trials because the app has no model for switching, duplicate exposure or interruption. The same pause applies to an unidentified active or possible medicine. Past-only entries are retained for review. A past label cannot establish a safe washout interval or exclude residual effects.
- Aspirin, clopidogrel, ibuprofen and naproxen prompt a shared bleeding review. Ulcer history prompts a gastrointestinal review. Chronic kidney disease prompts verification of renal trends. Prior stroke or TIA, hypertension and diabetes prompt review of clinical risk factors. No net-benefit or bleeding score is calculated. Additional conditions require manual assessment.
- Only structured identities and medication status drive these checks. Timing, strength, dose, duration and text comments are not parsed for interactions. Review other anticoagulants, supplements, foods and medicines independently. An absent alert has no predictive meaning.

| Medicine | Prompts and model exclusions | Source |
| --- | --- | --- |
| Apixaban | Any of age ≥80, weight ≤60 kg or serum creatinine ≥1.5 mg/dL prompts a joint review of all three factors. A single criterion does not imply a dose change. CrCl alone cannot supply the serum creatinine criterion. Systemic ketoconazole or rifampin pauses the curve because altered exposure is unmodelled. | [Eliquis §§2, 4, 5 and 7](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a454cd24-0c6d-46e8-b1e4-197388606175) |
| Dabigatran | Review renal dependence and P-glycoprotein interactions. Amiodarone prompts a review. The app cannot model systemic ketoconazole or rifampin and pauses the curve for either. The label distinguishes indications and levels of renal impairment. | [Pradaxa §§2, 4, 5, 7 and 12](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=80637981-d5a7-48cb-b7b2-f50807a8ab20) |
| Warfarin | Review INR monitoring, increased dietary vitamin K and potential enzyme interactions with amiodarone, rifampin, systemic ketoconazole or omeprazole. Drug names in the label's enzyme interaction table trigger a qualitative prompt. The size and clinical relevance of an interaction are unknown for each case. | [Warfarin sodium §§4, 5 and 7, including Tables 2 and 3](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=51e98fb6-ba76-497e-95d8-fe895ef0b7ed) |

## Laboratory boundaries

INR, haemoglobin, platelets, ALT, AST and bilirubin are review context. The interface highlights unavailable panels and prompts review of actual values, sampling time, local ranges and trends. Only the selected renal input changes the reference curve. Serum creatinine can also trigger the apixaban prompt. INR availability affects warfarin monitoring text. A laboratory value can be severely abnormal and still pass the input checks. The [supplementary checks](./SAFETY-EVIDENCE.md) flag selected results only when a matching reference limit or target is provided. These arithmetic comparisons do not assess urgency, diagnose disease or verify that a supplied limit is appropriate. See [NHS DOAC monitoring](https://www.sps.nhs.uk/monitorings/doacs-direct-oral-anticoagulants-monitoring/) and [warfarin monitoring](https://www.sps.nhs.uk/monitorings/warfarin-monitoring/).

**Software bounds.** Age 18–120, weight 20–300 kg and height 100–250 cm. Unavailable labs are represented by null. The accepted numerical ranges below constrain input formatting and have no clinical interpretation.

| Laboratory field | Software input range |
| --- | --- |
| Serum creatinine | 0.01–50 mg/dL |
| CrCl | 0–500 mL/min |
| INR | 0.01–100 |
| Haemoglobin | 0.1–30 g/dL |
| Platelets | 0–5,000 × 10⁹/L |
| ALT and AST | 0–100,000 U/L |
| Total bilirubin | 0–200 mg/dL |

## Reproduce the checks

Run `node --test case-rules.test.mjs` from the project folder. The tests cover equation examples, boundary behaviour, missing information, status and allergy handling, interacting medicines and the difference between display context and PK input. These software tests provide no clinical validation.
