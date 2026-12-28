# MedTwin safety review for fictional AF cases

## Intended use

[The screen](./safety.js) applies deterministic checks to an invented adult atrial fibrillation (AF) scenario, once per candidate medicine. It returns a code, display priority, 3D region, explanation, review question and source. The reference links explain the clinical context. Mapping a finding to a display priority, a model pause or an organ is a software design choice. The references do not validate that mapping. **Use for education only.** No finding or absence of a finding identifies a suitable drug, a dose, loss of efficacy, organ injury or an individual's probability of harm.

| Priority | Meaning |
| --- | --- |
| `urgent` | The case explicitly records active bleeding. Urgent assessment takes priority over a simulation. |
| `hold` | The demonstration is paused because this case exceeds the model's scope. This label never directs anyone to hold or change medication. |
| `review` | A possible overlap, flagged result, missing measurement or clinical factor needs human interpretation. A reference curve may still appear. |
| `info` | Background context, such as a completed medicine or prior stroke, that does not itself pause the demonstration. |

The screen preserves co-occurring findings in priority order, groups related drug names under the same code and does not count duplicated rows as extra evidence. Current and uncertain use are checked for possible overlap. A completed course cannot trigger an ongoing interaction by itself. A past-use entry cannot establish that a drug has cleared. Timing, dose, preparation, reaction severity, adherence and free-text notes are never interpreted automatically.

## Conditions, history and simulation boundaries

- **Bleeding and allergies.** `ACTIVE_BLEED` requires a recorded active bleeding condition. A flagged laboratory value alone never assigns it. `ALLERGY` applies to the candidate named on the allergy list. `ALLERGY_UNKNOWN` applies to an unmapped allergy. The application cannot determine whether a reaction meets label criteria for serious hypersensitivity. See the contraindications and warnings in [Eliquis](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a454cd24-0c6d-46e8-b1e4-197388606175), [Pradaxa](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=80637981-d5a7-48cb-b7b2-f50807a8ab20) and [warfarin sodium](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=51e98fb6-ba76-497e-95d8-fe895ef0b7ed).
- **Indication.** `NO_AF` applies when AF is absent. `VALVE` applies to a mechanical valve or moderate to severe mitral stenosis. These cases require a different assessment. An out-of-scope warfarin demonstration in valve disease must never be interpreted as a contraindication. See the [ACC AF guideline summary](https://www.acc.org/latest-in-cardiology/ten-points-to-remember/2023/11/27/19/46/2023-acc-guideline-for-af-gl-af).
- **Special populations.** `PREGNANCY` and `LIVER_DISEASE` exclude pregnancy and advanced liver disease from all three curves. Pregnancy and hepatic recommendations vary by agent. The model cannot represent maternal and fetal exposure, impaired clotting or advanced hepatic impairment. See the individual labels above and [NHS SPS monitoring](https://www.sps.nhs.uk/monitorings/doacs-direct-oral-anticoagulants-monitoring/).
- **History quality.** `UNRECONCILED` reflects an unconfirmed case history. `UNKNOWN_DRUG` and `ANTICOAGULANT_OVERLAP` pause the model for possible use of an unlisted medicine or any of the three target medicines. The model cannot calculate medication switches or overlapping treatment. `UNCERTAIN_USE` calls for timing review. `CASE_BOUNDARY` covers residual input or model failures. These are deliberately conservative implementation limits.
- **Prior ulcer.** `ULCER` asks the reviewer to distinguish previous ulcer history from active disease or bleeding. An observational study separated active and inactive ulcers using endoscopy. A checkbox cannot reproduce that classification. [Wang et al., 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8732988/)
- **Context only.** `CEREBRAL_HISTORY`, `AF_CONTEXT`, `OTHER_CONDITION`, `SCR_CONTEXT` and `PAST_USE` cover prior stroke or TIA, hypertension or diabetes, unstructured conditions, unavailable serum creatinine for apixaban and completed medicine entries. These do not generate a risk score.

## Medication and dietary checks

| Codes | Structured trigger and rationale | Primary source |
| --- | --- | --- |
| `NSAID`, `ANTIPLATELET` | Ibuprofen or naproxen, and separately aspirin or clopidogrel, prompt review for additive bleeding risk. Duration and indication may change the interpretation. | [Eliquis §7.3](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a454cd24-0c6d-46e8-b1e4-197388606175), [Pradaxa §5.2](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=80637981-d5a7-48cb-b7b2-f50807a8ab20), [warfarin §7.3](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=51e98fb6-ba76-497e-95d8-fe895ef0b7ed) |
| `DOAC_INDUCER`, `DOAC_INHIBITOR` | Rifampin, carbamazepine, phenytoin and St John’s wort are covered as potential inducers that can decrease exposure to apixaban and dabigatran. Systemic ketoconazole can increase exposure. The relevant pathways are P-gp for both medicines and CYP3A4 for apixaban. The unadjusted curve is withheld. | [Eliquis §§7.1–7.2](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a454cd24-0c6d-46e8-b1e4-197388606175) and [Pradaxa §§5.5, 7.1](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=80637981-d5a7-48cb-b7b2-f50807a8ab20) |
| `DABIGATRAN_PGP` | Amiodarone prompts review of P-gp and kidney function. This is a context check. The AF label distinguishes amiodarone from other P-gp inhibitors. | [Pradaxa §7.1](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=80637981-d5a7-48cb-b7b2-f50807a8ab20) |
| `APIXABAN_CRITERIA` | Any one of age ≥80 years, weight ≤60 kg or serum creatinine ≥1.5 mg/dL prompts review of the complete set. The AF label evaluates the combination. A single criterion does not establish a dose change. | [Eliquis §2.1](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a454cd24-0c6d-46e8-b1e4-197388606175) |
| `WARFARIN_CYP` | Amiodarone, rifampin, carbamazepine, phenytoin, systemic ketoconazole and omeprazole are included from the CYP table. St John’s wort is included from the label’s botanical products section. No direction or magnitude is estimated from a name alone. | [Warfarin §7.2, Table 2](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=51e98fb6-ba76-497e-95d8-fe895ef0b7ed) |
| `VITAMIN_K` | An increase in dietary vitamin K may lower warfarin's INR response. Review intake consistency and INR history. The screen does not quantify diet or predict an INR. | [Warfarin §§5.9, 7.5](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=51e98fb6-ba76-497e-95d8-fe895ef0b7ed) |

## Kidney and laboratory checks

`RENAL_MISSING` identifies absent renal input. `RENAL_UNSTABLE` applies to unstable renal function or dialysis. `RENAL_RANGE` excludes a known clearance outside 30–120 mL/min. `RENAL_REVIEW` identifies recorded chronic kidney disease or a modelled CrCl from 30 to below 80 mL/min. These boundaries belong to the teaching presets and have no dosing interpretation. Serum creatinine should be stable for the estimator. See [the calculation and input bounds](./CASE-EVIDENCE.md) and [NHS SPS kidney guidance](https://www.sps.nhs.uk/articles/calculating-kidney-function/).

`CBC_MISSING` identifies missing haemoglobin or platelet count. `LFT_MISSING` identifies any omitted ALT, AST or total bilirubin. These panels are small subsets of a full evaluation. `INR_MISSING` is specific to warfarin. The available tests and review workflow draw on [NHS SPS DOAC monitoring](https://www.sps.nhs.uk/monitorings/doacs-direct-oral-anticoagulants-monitoring/) and [warfarin monitoring](https://www.sps.nhs.uk/monitorings/warfarin-monitoring/).

`LOW_HGB` and `LOW_PLATELETS` use lower limits, `LIVER_FLAG` uses upper limits and `INR_FLAG` compares INR with entered lower or upper limits for the warfarin scenario only. The screen accepts explicit case flags or strict comparisons against entered bounds in the same units. Equality does not cross a bound. Unavailable results cannot be numerically compared. A flagged result requires verification of units, recency, reference limits and trend. A low value cannot establish the cause. The labels and guidance do not supply universal numeric thresholds for this software.

**A severely abnormal number can produce no review alert when no relevant limits or flags are supplied.** This research interface does not perform emergency triage or comprehensive abnormality detection. The anatomical region is an educational cue. For instance the stomach illustrates a gastrointestinal review point and cannot localise bleeding.

## Software checks

The version 2 inducer list uses the [US apixaban label, section 7.2](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a454cd24-0c6d-46e8-b1e4-197388606175) and [UK dabigatran product information, section 4.5](https://www.medicines.org.uk/emc/product/4703/smpc). These sources differ by jurisdiction. The US dabigatran label names rifampin as its example. An unlisted medicine remains a reason for manual review.

| Status of one of these four inducers | Apixaban or dabigatran | Warfarin |
| --- | --- | --- |
| Current or timing uncertain | DOAC_INDUCER, demonstration paused | WARFARIN_CYP, review |
| Completed only | History note, no automatic washout inference | History note, no automatic washout inference |

Run `node --test safety.test.mjs` from the project root. These tests exercise priority order, source fields, co-occurrence, grouping, medication timing, lab limits and consistency with the existing simulation pauses. Agreement with designed examples demonstrates implementation behaviour only. Prospective clinical validation and independent pharmacist assessment remain separate requirements.
