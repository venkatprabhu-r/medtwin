# MedTwin · 3D medication review for fictional patients

MedTwin is an offline educational prototype for exploring medication histories, kidney function and three oral anticoagulants in adult atrial fibrillation scenarios. It combines an interactive anatomical atlas, a 48-hour pharmacokinetic (PK) demonstration and a separate clinical research module.

**[Launch the 3D lab](https://venkatprabhu-r.github.io/medtwin/)** · [Download for offline use](https://github.com/venkatprabhu-r/medtwin/archive/refs/heads/main.zip) · [Research draft](./output/pdf/MedTwin-Study.pdf) · [Example report](./output/pdf/Example-Review.pdf)

![A fictional case linked to the 3D view](./Safety-3D.png)

## New in version 2

| Try it | What it shows |
| --- | --- |
| **New patient → Load example → Apply to twin → Safety & report → Visits** | Save a dated record. Edit the patient, return to Visits and save a second date. Compare medicines, laboratory trends and alert changes. Visits are kept in this tab only. |
| **Repeated inputs** | Follow up to eight fictional events from -72 to +48 hours. Inspect carryover, a missed event and the effect of changing the earlier kidney preset. The inputs are unitless. |
| **Explain AI** | Compare the neural forecast with fitted PK and view [synthetic uncertainty and stress tests](./EXPOSURE.md). In a new 18,000-profile test across the nine app configurations, fitted PK had slightly lower mean absolute error (0.5565 vs 0.5637 percentage points). Higher noise and unrelated histories impaired interval coverage. |
| **Software checks** | Inspect results from 244 fictional test cases and a separate [comparison with published plasma measurements](./clinical/REFERENCE-PK.md). The early-scaled apixaban and dabigatran curves overpredicted on average. Warfarin used a separate 24-hour baseline in 32 historical profiles and underpredicted on average. No patient-level neural validation or treatment ranking is claimed. |
| **Study views** | Try [text review](https://venkatprabhu-r.github.io/medtwin/?arm=text) or [the same review with 3D anatomy](https://venkatprabhu-r.github.io/medtwin/?arm=3d). Use a fictional case, enter the supplied details, select Apply & compare and choose the assigned drug. |

[3D study view](./Pilot-3d.png) · [Visits](./Follow-up.png) · [Repeated inputs](./Repeated-inputs.png) · [Prediction intervals](./Intervals.png) · [External evaluation protocol](./EXTERNAL-VALIDATION.md)

## Review, explain and evaluate

- **Safety & report → Case alerts** links [selected medication, condition, diet and lab checks](./SAFETY-EVIDENCE.md) to their sources. Open an organ link to inspect that region in 3D. Download a printable HTML comparison for a fictional case. The comparison always uses reference PK. It can differ from the original demo with simulated history enabled.
- **Explain AI** lets you choose a simulated prior exposure and inspect how each of four inputs changed a 24 or 48 h forecast. In **Clinical studies**, supported examples have a separate [explanation of the fitted estimate](./clinical/EXPLAIN.md).
- **Software checks** includes the [original benchmark and supplementary challenge](./validation/README.md). All 100 original and 144 multi-medicine alert sets matched the specification. A browser replay verified 769 actionable alerts through the actual form. No independent pharmacist results have been collected. The [three-arm feasibility protocol](./validation/CROSSOVER.md) uses 300 unfilled tasks for rehearsal. Give reference reviewers only the [free-response packet](./validation/reviewer.html) until responses are locked. Keep the [coding guide](./validation/vocabulary.html) separate.
- The [manuscript draft](./research/Manuscript.md) describes the methods, limitations and proposed study. The exposure experiment uses synthetic data. Real-data studies run separately.

[Safety review](./Safety-Review.png) · [Exposure explanation](./Exposure-AI.png) · [Study explanation](./Study-Explanation.png) · [Benchmark](./Software-Checks.png) · [Kidney view](./Patient-3D.png)

## Run the lab

On GitHub, choose **Code → Download ZIP** and extract it. The GitHub file preview shows source code. [Open Patient-Twin-3D.html](./Patient-Twin-3D.html) directly in a desktop browser. All calculations and graphics work offline. WebGL 2 gives you the interactive 3D version with 118 selectable structures or groups. A browser without WebGL 2 shows 39 fixed views. External references need an internet connection.

**Use invented cases only.** This software has no clinical validation. It does not diagnose disease, prescribe, choose doses, advise switches or rank treatments. The same generic male 3D atlas is used for every profile. It illustrates pathways and cannot show actual injury in an individual.

## Try an editable case

1. Select **New patient → Load example**. The example is a fictional 72-year-old woman. Review demographics, current conditions, prior stroke or ulcer history and allergies. Alternatively, start blank or choose **Edit demo** to copy the original teaching case. Edit demo supplies assumed body measurements of 74 kg and 174 cm.
2. Under **Medicines**, use **Add medicine** for each current, completed or uncertain exposure. You can enter the dose, schedule, last use and observed response. Choose a structured medicine for screening. The notes are displayed verbatim as text and never used to infer doses or timing.
3. Under **Lab results**, enter stable serum creatinine in mg/dL or a known creatinine clearance in mL/min. The example gives a Cockcroft–Gault estimate of 44.2 mL/min, mapped to the 40 mL/min teaching curve. The 65 and 100 mL/min presets cover the other supported bands. See the [calculation and review rules](./CASE-EVIDENCE.md). INR, haemoglobin, platelets, ALT, AST and bilirubin are recorded for human review. Supply limits or targets for numeric flags, or record an explicitly supplied low, high or outside-range interpretation. Never infer a missing target. The report distinguishes both sources. The application compares exact cutoffs and displays adjacent curves near renal boundaries. A missing flag cannot establish normality.
4. Confirm the fictional history if complete. **Apply & compare** opens apixaban, dabigatran and warfarin side by side. Each supported option has its own curve, precautions and source label. **Explore** selects it in 3D. Select **Give to twin**, then **Organs** or **Review**. **Trial summary** relates the case to each anatomical view.
5. For a reproducible comparison, mark the current ibuprofen course as completed and check the changed overlap prompt. Mark an apixaban allergy to pause just that scenario. Mark active bleeding to pause all three. A pause is a software limitation, never an instruction to stop a medicine.
6. **Edit patient** revises the record. **Clear case** restores the original demo. Reloading also resets the case. Case entries stay in memory. The app has no accounts or analytics. When using the hosted version, GitHub serves the static files. Do not enter identifiable information. Intentional CSV downloads contain simulated fractions, the medicine, the renal reference preset and selected scenario flags. Keep exports and private screenshots out of Git.

[Patient form](./Patient-Entry.png) · [Medication history](./Medication-History.png) · [Laboratory results](./Lab-Results.png) · [Three-way comparison](./Patient-Comparison.png)

## Separate models and evidence

**Editable case.** Data entry activates selected review rules and the kidney-based reference model. Medication lists cannot supply the earlier exposure measurements expected by the synthetic neural network. The main editable case uses reference PK. A separate experiment accepts synthetic observations only when you select an example exposure. The 24 and 48 h fractions are proportions of the available input. They do not indicate which drug is more effective or safer. The comparison never applies stroke trial outcomes or FDA report classifiers to an entered record.

**Clinical research.** Select **Clinical studies** at the top of the lab to explore the real-data experiments. Use **Methods** for each dataset, evaluation and source. Choose **Simulation** to return to the fictional medication timeline.

[Read the clinical study report](./clinical/Study-Report.md) · [Stroke](./clinical/Stroke-Study.png) · [Kidney](./clinical/Kidney-Study.png) · [Heart attack](./clinical/Heart-Study.png) · [Treatment comparison](./clinical/Benefit-Study.png) · [AF trials](./clinical/AF-Study.png)

**The original demo** uses one fictional case and three independent single-exposure experiments. The neural network estimates a simulated amount in the body. It cannot identify the best treatment, predict individual organ injury or benefit, estimate absolute blood levels or calculate a dose. The decision support is a limited set of evidence-linked rules. There is no clinical validation or patient data import.

## Five-minute original demo

1. Start with Arun Menon, a fictional 68-year-old man with nonvalvular atrial fibrillation (AF), a healed gastric ulcer, prior omeprazole, overlapping over-the-counter ibuprofen and increased leafy greens. For the stable case, assume a clinician has already confirmed eligibility for anticoagulation. Choose a medicine. Each choice creates a separate hypothetical exposure with its own previous measurements. No drug is carried between trials.
2. Select **Give to twin**. Watch the gold pathway, the 48-hour timeline and the share of available input pending absorption, in the body and removed. Use the stage buttons, time slider or curve to revisit a point. The Action inset switches from moving blood cells to a schematic of a drug approaching its target. Click the inset to switch between views.
3. Select **Organs** and inspect a row, or select a structure on the body. Drag to rotate, scroll or pinch to zoom and Shift-drag to pan. Use **Back to journey** to return. The layer picker offers lungs and airways, vascular, skeletal, muscular, digestive, urinary and nervous systems.
4. Try dabigatran with the slower elimination history. Set the timeline to 24 h. Compare creatinine clearance of 100 and 40 mL/min. The systemic fraction changes. Select **No prior measurements** to see only the reference curve. Changing ibuprofen or ulcer history affects the review flags without inventing a PK change.
5. Select warfarin. Change the leafy greens setting and review the liver note. Compare the medicines in **Compare**. Try active gastrointestinal bleeding. The trial and alternative discussion are suspended. Reset the fictional case to restore the defaults.
6. Open **Trial summary** to review the 24-hour organ table, alternatives and the 48-hour result. Select a structure to inspect it at 24 hours. **Export 48 h CSV** creates 193 rows at 15-minute spacing including hour zero, full precision fractions, the history-free reference, and neural values at 24 and 48 h.

## What is modelled

| Component | Output and scope |
| --- | --- |
| Pharmacokinetics (PK) | One-compartment model with first-order input and removal. One unit denotes the amount eventually available to the systemic circulation. It excludes the unabsorbed portion of an oral dose. |
| Neural forecast | Simulated systemic fractions at 24 and 48 hours from three previous measurements of the same drug and known PK parameters. No prior observations means no AI forecast. |
| Organ views | Stomach bleeding review, intestinal absorption, liver handling and vitamin K, systemic amount and clotting mechanism, renal exposure context, urinary route, heart indication and brain prevention goal. Other structures are anatomical context. |
| Medication comparison | Explicit prompts for a clinician to review based on AF guidelines, prescribing information and observational evidence. No predicted probability, relative efficacy score or automatic prescription. |

### Equation and parameter choices

For hours `t`, let `ka` be the absorption rate per hour, `H` the model half-life in hours and `ke = ln(2) / H`. The amount pending absorption is `G = exp(-ka*t)`. The systemic fraction is `B = ka/(ka-ke) × (exp(-ke*t) − exp(-ka*t))`. The fraction removed is `1 − G − B`. Transfer rates are `ka × G` and `ke × B`. A smoothed curve uses the half-life that minimises squared differences from the two neural estimates within 0.70–1.35 times the current scenario half-life. The AI points and fitted line can differ slightly. These percentages do not measure inhibition, blood test values or risk.

The three columns of each sequence correspond to creatinine clearance (CrCl) presets 100, 65 and 40 mL/min. The PK engine uses these three fixed references. The editable case maps the entered or calculated value to a reference as documented in [CASE-EVIDENCE.md](./CASE-EVIDENCE.md). Absorption constants are chosen to reproduce a reference peak around 3.5 h, 1 h or 3 h respectively. They are assumptions based on label peak times.

| Drug | ka per h | Reference H per kidney setting, hours | Published relative AUC vs normal kidney function |
| --- | ---: | --- | --- |
| Apixaban | 0.813468 | 12 / 13.92 / 15.48 | 1 / 1.16 / 1.29 |
| Dabigatran | 4.485669 | 13 / 15 / 18 | 1 / 1.50 / 3.20 |
| Warfarin | 1.505501 | 40 / 40 / 40 | No estimate |

- Apixaban uses an approximate 12-hour reference. Multiplying it by the within-drug AUC ratio is a fixed-volume teaching assumption. The resulting half-lives are model assumptions. See [pharmacokinetic review, renal impairment](https://pmc.ncbi.nlm.nih.gov/articles/PMC6769096/) and [Chang et al.](https://pubmed.ncbi.nlm.nih.gov/26358690/).
- Dabigatran uses fasted timing and the renal-group summaries in [Pradaxa §12.3, Table 8](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=80637981-d5a7-48cb-b7b2-f50807a8ab20). The three presets represent the corresponding groups. See [Stangier et al.](https://pubmed.ncbi.nlm.nih.gov/20214409/).
- Warfarin uses mean effective half-life. The model deliberately omits renal scaling. Its anticoagulant response can peak after the chart ends. Dietary vitamin K affects the INR review. No INR prediction is derived from this curve. See [warfarin §§5.9, 8.6 and 12](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=51e98fb6-ba76-497e-95d8-fe895ef0b7ed).
- AUC means the area under a concentration–time curve. The study ratios refer to population comparisons within each medicine. They are displayed separately from the normalised amount trajectory. That trajectory does not reproduce the published AUC and peak concentration changes together. Ratios from different drugs cannot establish a safety or efficacy ranking.

### Synthetic machine learning experiment

The original single-input experiment below uses a continuous parameter distribution. The [expanded tests](./EXPOSURE.md) address the nine combinations used by the interface. Differences in case mix can change which method has the lowest error.

The residual neural network uses six inputs, hidden layers of 24 and 16 tanh units, and two outputs. It learns a correction to the reference curve using prior simulated systemic fractions at 4, 12 and 24 hours. The synthetic generator assumes that a latent elimination tendency persists between independent episodes of the same drug. It adds measurement noise to the prior episode. The UI uses fixed example profiles for repeatability. Coexisting medicines and diet enter the evidence rules. They are excluded from the network because the generator lacks clinical interaction labels.

Training used 24,000 independent virtual profiles. A separate 6,000 from the same generator were held out. Lower mean absolute error is better. Units are percentage points of normalised systemic amount.

| Estimator | 24 h | 48 h | Combined |
| --- | ---: | ---: | ---: |
| PK without history | 4.686 | 5.335 | 5.011 |
| PK fitted to prior observations | 0.560 | 0.664 | 0.612 |
| Neural estimate | 0.555 | 0.656 | 0.605 |

The history-fitted PK and neural methods performed similarly under the simulation assumptions. These figures evaluate the two neural outputs before fitting the smooth display curve. They cannot establish clinical accuracy, reduced medication errors or superiority over a fitted PK model in people. The exposure network was trained and evaluated entirely on simulated data. The separate Clinical studies models use the datasets in the study report.

### Visual and clinical limits

The model is a generic adult atlas. The animation gives equal screen time to camera chapters covering 0–0.5, 0.5–1, 1–8 and 8–48 hours. Those boundaries are presentation choices. Underlying absorption and removal overlap. Particle strength reflects pending input, absorption rate, systemic share relative to peak or total removal rate depending on the chapter. Gold symbols and moving particles are schematic. The target view has no molecular structure, affinity or occupancy calculation. The main 3D journey shows a single input. The separate repeated-input timeline uses linear superposition. The body does not simulate perfusion, tissue partitioning, a prescribed regimen, genetically determined effects, injury or clot formation.

Current ibuprofen and ulcer history trigger bleeding review. Dietary changes inform the warfarin discussion. Active GI bleeding requires urgent assessment. Mechanical valves, advanced liver disease and unknown renal function are outside the comparison. These exclusions are limits of the prototype and do not imply that every drug is contraindicated for every excluded situation.

The comparison references the [2023 ACC/AHA AF guideline summary](https://www.acc.org/latest-in-cardiology/ten-points-to-remember/2023/11/27/19/46/2023-acc-guideline-for-af-gl-af) and [Lau et al., 2022](https://pubmed.ncbi.nlm.nih.gov/36315950/). The GI bleeding comparison is observational, subject to confounding and cannot determine which medication is safest for a particular patient. A clinically predictive extension would need appropriately licensed dose and concentration histories, independently assessed organ outcomes, external calibration and clinician review.

## Development and sharing

The [editor](./case-editor.js) collects a structured draft. The [patient module](./patient.js) converts it into a scenario, [review rules](./case-rules.js) determine which examples the model supports, and the [record view](./case-view.js) renders the comparison. Automated tests cover missing inputs, clearance boundaries, treatment-specific exclusions, timing, escaping of notes, and the connection to PK and 3D organ prompts.

See [publishing instructions](./PUBLISHING.md) to share a clean local copy. Retain the source notices, attribution and licences. Training inputs must be obtained separately in accordance with their own terms.

## Build, reproduce and test

Use Node.js 22.12+ or 24 and npm in the extracted folder. Running the standalone HTML requires no installation.

```sh
npm ci
npm run benchmark
npm run build
npm test
npx playwright install chromium
npm run test:browser
```

For the real-data models, see [reproduction instructions](./clinical/Study-Report.md#reproduction). Their fitted parameters and aggregate results are included. The HTML and automated JavaScript tests work without downloading private or public patient records.

To reproduce the simulated exposure experiment, use Python 3.10+ and NumPy. The first two commands below let you check the stored model. The last one retrains and replaces the saved weights. Rebuild the HTML afterwards to embed changes.

```sh
python -m pip install "numpy>=1.26,<3"
python train_exposure.py --check
python train_exposure.py
```

- **train_exposure.py**, **exposure-net.json** and **exposure-net.js** provide the training code, learned weights and offline inference. The check compares NumPy and JavaScript predictions for all 6,000 saved-design test inputs.
- **pk.js** contains the equations, history scenarios, safety gates and comparison prompts. **pk.test.mjs** tests all 36 medicine × kidney × history configurations, including no history, and verifies excluded cases, mass balance, time mapping and the AI inputs. **pk-ui.js** builds the curve, review, summary and CSV.
- **app.js**, **style.css**, **template.html** and **build.mjs** control state, screens and offline packaging. **evidence.json** provides medication text and links.
- **scene.js** renders the meshes, route and PK-linked highlighting. **micro.js** and **target.js** provide two schematic 3D insets.
- **lung-segments.json** contains the 20 selected lung segments. To repeat the optional extraction, save [the original GLB](https://cdn.humanatlas.io/digital-objects/ref-organ/lung-male/v1.4/assets/3d-vh-m-lung.glb) as lung-hra.glb and run `node extract-lung.mjs`. The original metadata is in lung-source.json.
- **views.json** provides the fixed WebP fallback views, which lack live 3D highlighting. The data, chart, clinical review and organ summary still update. Rebuild this asset separately if changing anatomy.
- [Opening screen](./MedTwin-Preview.png), [drug target](./Medication-Action.png) and [kidney clearance](./Kidney-Review.png) show the interface.

## Sources and attribution

The medication summaries link to the US prescribing information for [Eliquis](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a454cd24-0c6d-46e8-b1e4-197388606175), [warfarin sodium](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=51e98fb6-ba76-497e-95d8-fe895ef0b7ed), [Pradaxa](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=80637981-d5a7-48cb-b7b2-f50807a8ab20) and [ibuprofen](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=cd3060a5-3b90-42e4-89cd-3b620859045f).

The male model comes from [BodyParts3D © The Database Center for Life Science](https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/), adapted by [open-anatomy-3d](https://github.com/MervinR07/open-anatomy-3d) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). MedTwin selects structures, smooths coarser surfaces and adds new materials, motion and labels.

The additional lung surfaces are from Kristen Browne and Heidi Schlehlein (2024), [3D Reference Organ for Lung, Male v1.4](https://doi.org/10.48539/HBM532.KLZD.394), [HuBMAP Human Reference Atlas](https://humanatlas.io/3d-reference-library), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). These are based on the National Library of Medicine Visible Human Male. The lung segments were selected, quantized, approximately fitted to the torso, recoloured and animated. Alignment of the two data sources is illustrative.

The open-anatomy-3d code, Three.js and Meshoptimizer decoder are MIT licensed. Keep the embedded attribution and licence notices with the HTML when sharing it.
