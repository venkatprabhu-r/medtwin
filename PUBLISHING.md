# MedTwin · Release checks

The [public repository](https://github.com/venkatprabhu-r/medtwin) contains the offline demonstration, model parameters, reproducible software checks and research materials. No participant records or completed assessments are needed to run it.

## Reproduce a release

1. Extract a clean checkout on a machine with Node 24. Use `npm ci` for the pinned build dependencies. Run `npm test` and `npm run benchmark`. Investigate any mismatches before updating fixtures or aggregate results. The [validation notes](./validation/README.md) describe each measure.
2. Run `npm run build`. Check the generated [standalone app](./Patient-Twin-3D.html) in a fresh browser offline. Load the fictional case, compare all three drugs, open a linked organ and inspect an explanation. Download a fictional report outside the repository and check the reference values. Try active bleeding and confirm the pause on all three scenarios.
3. Review the exact files in `git status --short` and `git diff --cached --stat`. Keep raw study data, responses, clinician identities, local settings, authentication material and export folders private. The only shared response sheet is the blank template. Both sample reports use fictional data or aggregate results.
4. Keep the embedded source notices and the data attribution in the [README](./README.md) and [study report](./clinical/Study-Report.md). Include additional attributions for any new inputs. Recheck the terms for each dataset before running new experiments or releasing derivatives.
5. Publish a reviewed commit to the intended remote. GitHub Pages uses the root of `main`. [index.html](./index.html) opens the locally bundled simulator. After publishing, verify that a signed-out visitor can load the app and that the deployed HTML matches the reviewed file.

## Research boundaries

Use invented cases only. Preserve the warnings, separate clinical models, evidence links and uncertainty in any demo. Changes to code, case definitions or reference labels may change the benchmark. Keep each version identifiable and rerun the checks before citing values. Independent pharmacist assessment requires separate recruitment, adjudication and study oversight. See the [proposed pilot](./validation/CROSSOVER.md).
