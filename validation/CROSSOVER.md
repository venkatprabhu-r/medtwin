# Pilot protocol · Conventional and MedTwin-assisted review

**Planned methods only.** The generator assigns 100 invented cases to ten placeholder slots. No pharmacist has participated. It measures neither clinical accuracy nor benefit. The ten-slot layout is a logistical example with no power calculation.

## Generate the schedule

From the project root with Node 24, use these commands. PowerShell writes a master CSV and one blank slot sheet outside the project. Other slot IDs run through S10. Omit the final integer to use the same default seed, 701271.

```powershell
node --test validation/allocate.test.mjs
node validation/allocate.mjs all 701271 | Set-Content -Encoding utf8 ../master.csv
node validation/allocate.mjs S01 701271 | Set-Content -Encoding utf8 ../slot-01.csv
```

Select and lock one seed, software version and case set before collecting responses. Retain the master separately. The script uses a seeded shuffle within medicine and period. S01, S03, S05, S07 and S09 begin with conventional review. The remaining five begin with assistance. Each slot crosses over after ten cases to ten different cases. Each period includes three or four of each medicine.

Every case appears once per arm under different slots. Using offsets 1–9 and a second offset of 2 around a ring of ten slots covers all ordered pairs of distinct slots. Fifty cases appear in different periods across arms and fifty in the same period. The generated 200 rows are assigned tasks, not observations.

## Conduct

1. Obtain study oversight and approvals as applicable, confirm the design and choose eligible pharmacists. First establish an independent, adjudicated reference using the [separate review procedure](./README.md). Lock the reference without showing software predictions. Use different pharmacists for this comparison, randomly assigning one to each slot. Keep identity records separate from task sheets.
2. Use the same orientation and practice material outside the test set. Give one assigned case at a time from [the fictional packet](./reviewer.html), masking the other case on its page. Keep software specifications, the answer key, other slots and performance summaries hidden. Give no correctness feedback. Fix a break between periods and record deviations separately.
3. For **control**, use the same conventional resources and answer vocabulary without MedTwin. For **assisted**, add the fixed offline app. Enter the identical fictional inputs and evaluate only the assigned medicine. Preserve supplied lab interpretation flags and missing values. Confirm in advance that the input workflow represents each field. Record mismatches as deviations, never silently impute values.
4. Start timing when the case is revealed. Stop when the final concern list is submitted. Include app entry and lookup time in both-arm workflow comparisons. Exclude subsequent usability scoring. Enter positive elapsed seconds, the final pharmacist codes separated by `|` or `NONE`, and `YES` or `NO` for any additional concern. Rate workflow ease from 1 (very difficult) through 5 (very easy). Leave incomplete tasks blank and log the reason separately. No names or free-text patient information belong in these sheets.

## Prespecified analysis

The primary endpoint is the assisted-minus-control difference in mean **case-level recall** among cases with at least one adjudicated in-scope concern. For each arm, divide the number of reference concerns the reviewer identified by the number present within each case. Pair the two scores by case before averaging. Report missing pairs, discuss exclusions and examine sensitivity to missing responses. Explicitly report zero-positive cases in false-alert analyses.

Secondary outcomes include false alerts per case, missed adjudicated urgent concerns, additional concerns outside the vocabulary, paired review time and the distribution of ease ratings. Retain reviewer decisions, not app alerts, as the outcome. The individual reference scoring tool in this folder expects a different sheet layout and cannot analyse these crossover responses.

Each pharmacist contributes multiple reviews and each case appears twice. Account for both clusters in any inferential model, with period, sequence, medicine and prior experience considered in advance. Report descriptive paired differences, order effects and a first-period sensitivity analysis. Ten slots provide little precision for reviewer-level variation. Carryover, learning, fatigue, visible treatment assignment, transcription overhead, checklist cues and hand-designed cases limit interpretation. A prospective study with an adequately justified sample size, fresh external cases and independent reviewers would be needed to evaluate clinical utility.
