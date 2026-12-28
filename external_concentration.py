"""Audit externally supplied concentration forecasts against matched, withheld assay results.

Strict protocol for a single analyte in ng/mL. Do not use MedTwin normalized fractions.
No model fitting, patient-level output, storage, upload or treatment recommendations.
See EXTERNAL-VALIDATION.md. Run --self-test without accessing any participant data.
"""
import argparse
import csv
from datetime import datetime, timedelta, timezone
import json
import math
from pathlib import Path
import re
import numpy as np

ROOT = Path(__file__).resolve().parent
DRUGS = ("apixaban", "dabigatran", "warfarin")
COMMON = "patient_key,sample_key,medicine,dose_at,dose_mg,route,unit".split(",")
PREDICTION = COMMON + "origin_at,last_input_at,target_at,primary,primary_lo,primary_hi,comparator,comparator_lo,comparator_hi".split(",")
OUTCOME = COMMON + "sample_at,assay,endpoint,lloq_ng_ml,observed_ng_ml".split(",")
DEVELOPMENT = ["patient_key"]
RESAMPLES = 2000
SEED = 675319


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read_rows(path, columns):
    p = path.resolve(strict=True)
    require(ROOT not in p.parents and p.is_file(), "Keep inputs in separate approved storage outside this checkout.")
    with p.open(encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f, strict=True)
        require(reader.fieldnames == columns, "Unexpected field names or order. See EXTERNAL-VALIDATION.md.")
        rows = list(reader)
    require(rows and all(None not in r and all(v is not None for v in r.values()) for r in rows),
            "Expected nonempty, rectangular CSV input.")
    return rows


def key(v):
    require(re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_-]{0,63}", v), "Invalid pseudonymous key or assay code.")
    return v


def stamp(v):
    require(re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(Z|[+-]\d\d:\d\d)", v),
            "Use ISO times with seconds and an explicit offset.")
    try:
        return datetime.fromisoformat(v.replace("Z", "+00:00")).astimezone(timezone.utc)
    except (ValueError, OverflowError):
        raise ValueError("Invalid timestamp.") from None


def value(v):
    try:
        x = float(v)
    except (ValueError, TypeError):
        raise ValueError("Missing or invalid number.") from None
    require(math.isfinite(x) and x >= 0, "Expected nonnegative finite values.")
    return x


def indexed(rows, medicine):
    lookup = {}
    for r in rows:
        k = key(r["patient_key"]), key(r["sample_key"])
        require(k not in lookup, "Duplicate patient and sample pair.")
        require(r["medicine"] == medicine and r["route"] == "oral" and r["unit"] == "ng/mL",
                "Mixed or unsupported medicine, route or assay unit.")
        lookup[k] = r
    require(lookup, "Empty test cohort.")
    return lookup


def forecast(r, tag):
    values = [r[tag+s] for s in ("", "_lo", "_hi")]
    if values == ["", "", ""]:
        return None
    x, lo, hi = map(value, values)
    require(lo <= x <= hi, "Forecast and prediction band disagree.")
    return x, lo, hi


def scores(pred, measured):
    x, lo, hi = pred
    return [x-measured, abs(x-measured), float(lo <= measured <= hi), hi-lo]


def audit(predictions, outcomes, roster, medicine, horizon, tolerance, nominal):
    require(medicine in DRUGS and math.isfinite(horizon) and horizon > 0 and
            math.isfinite(tolerance) and 0 <= tolerance < horizon*60 and 0 < nominal < 1,
            "Check medicine, horizon, sampling window and nominal coverage.")
    training = {key(x["patient_key"]) for x in roster}
    require(training, "Supply a complete nonempty development and calibration roster.")
    predictions = indexed(predictions, medicine)
    outcomes = indexed(outcomes, medicine)
    require(predictions.keys() == outcomes.keys(), "Predictions and outcomes must have identical patient and sample pairs.")
    test_ids = {k[0] for k in outcomes}
    require(test_ids.isdisjoint(training), "Development and evaluation rosters overlap.")
    require(len({key(o["assay"]) for o in outcomes.values()}) == 1, "Run a separate analysis for each assay.")
    counts = dict(total_records=len(predictions),test_participants=len(test_ids),measured=0,
                  below_limit=0,missing=0,primary_abstentions=0,comparator_abstentions=0,paired_records=0)
    by_subject = {}
    visits = set()
    for k, r in predictions.items():
        o = outcomes[k]
        dose_at = stamp(r["dose_at"])
        dose = value(r["dose_mg"])
        require(dose_at == stamp(o["dose_at"]) and dose > 0 and dose == value(o["dose_mg"]),
                "Dose or administration timestamp does not match.")
        origin, cutoff, target = (stamp(r[field]) for field in ("origin_at", "last_input_at", "target_at"))
        require(dose_at <= cutoff <= origin < target, "Predictor timing mismatch or future information.")
        require(abs((target-origin).total_seconds()-horizon*3600) < 1e-6, "Forecast horizon mismatch.")
        primary, comparator = forecast(r,"primary"), forecast(r,"comparator")
        counts["primary_abstentions"] += int(primary is None)
        counts["comparator_abstentions"] += int(comparator is None)
        endpoint = o["endpoint"]
        require(endpoint in ("measured","below_limit","missing"), "Unexpected assay endpoint status.")
        counts[endpoint] += 1
        if endpoint == "missing":
            require(o["sample_at"] == o["observed_ng_ml"] == "", "Missing samples require blank time and concentration.")
            continue
        sampled = stamp(o["sample_at"])
        require(sampled > origin and abs((sampled-target).total_seconds()) <= tolerance*60,
                "Assay lies outside the forecast window.")
        require((k[0], sampled) not in visits, "A sampling time was counted twice for a participant.")
        visits.add((k[0], sampled))
        lloq = value(o["lloq_ng_ml"])
        if endpoint == "below_limit":
            require(o["observed_ng_ml"] == "" and lloq > 0, "Do not impute censored concentrations.")
            continue
        measured = value(o["observed_ng_ml"])
        require(measured >= lloq, "Recorded measurement below the stated quantification limit.")
        if primary is None or comparator is None:
            continue
        counts["paired_records"] += 1
        by_subject.setdefault(k[0], []).append([scores(primary, measured), scores(comparator, measured)])

    require(by_subject, "No paired, quantifiable measurements. Audit selection and abstentions.")
    counts["paired_participants"] = len(by_subject)
    counts["participants_without_pairs"] = len(test_ids)-len(by_subject)
    # Equal weight to each participant after averaging their paired episodes.
    m = np.array([np.mean(by_subject[k],axis=0) for k in sorted(by_subject)])
    require(np.isfinite(m).all(), "Numerical overflow in the exposure file.")
    diff = m[:,0,1]-m[:,1,1]
    ci = None
    if len(diff) >= 2:
        rng = np.random.default_rng(SEED)
        samples = [rng.choice(diff, len(diff), replace=True).mean() for _ in range(RESAMPLES)]
        ci = np.quantile(samples, [0.025,0.975]).tolist()
    labels = ("bias_ng_ml","mae_ng_ml","interval_coverage","mean_width_ng_ml")
    return {"scope":"Paired quantifiable external assays only. Each participant has equal weight.",
            "medicine":medicine,"nominal_coverage":nominal, "forecast_horizon_hours":horizon,
            "allowed_time_difference_minutes":tolerance, "counts": counts,
            "primary": dict(zip(labels,m[:,0].mean(axis=0).tolist())),
            "comparator": dict(zip(labels,m[:,1].mean(axis=0).tolist())),
            "primary_minus_comparator_mae_ng_ml":float(diff.mean()),
            "patient_bootstrap_95_percentile_ng_ml":ci,
            "bootstrap_draws":RESAMPLES if ci else 0}


def self_test():
    ts = datetime(2019,1,1,8,tzinfo=timezone.utc)
    p, o = [], []
    roster = [{"patient_key":"DEVELOPMENT"}]
    for i, subject in enumerate(["A","A","B","C","D","E"]):
        origin = ts+timedelta(days=i)
        target = (origin+timedelta(hours=24)).isoformat()
        common = dict(patient_key=subject, sample_key=str(i), medicine="apixaban",
                      dose_mg="1", dose_at=origin.isoformat(), route="oral", unit="ng/mL")
        p.append(dict(common,origin_at=origin.isoformat(),last_input_at=origin.isoformat(),target_at=target,
                      primary="20",primary_lo="18",primary_hi="22",comparator="10",comparator_lo="2",comparator_hi="25"))
        o.append(dict(common,sample_at=target,assay="FAKE",endpoint="measured",lloq_ng_ml="1",
                      observed_ng_ml="12" if i==2 else "20"))
    p[3].update(primary="",primary_lo="",primary_hi="")
    o[4].update(endpoint="below_limit",observed_ng_ml="")
    o[5].update(endpoint="missing",sample_at="",observed_ng_ml="")

    def run():
        return audit(p,o,roster,"apixaban",24,5,.9)
    result = run()
    require(result["primary"]["mae_ng_ml"]==4 and result["comparator"]["mae_ng_ml"]==6 and
            result["primary"]["interval_coverage"]==.5 and result["counts"]["paired_records"]==3 and
            result["counts"]["paired_participants"]==2 and result["counts"]["participants_without_pairs"]==3 and
            result["primary_minus_comparator_mae_ng_ml"]==-2 and
            result["patient_bootstrap_95_percentile_ng_ml"]==[-10.,6.], "Synthetic scoring test failed.")
    trials = [
        (roster[0],"patient_key","A"),(o[1],"sample_key","0"),(o[0],"unit","fraction"),
        (o[0],"medicine","dabigatran"),(o[0],"dose_mg","2"),(o[0],"sample_at",o[1]["sample_at"]),
        (p[0],"last_input_at",o[0]["sample_at"]),(p[0],"primary_lo","21"),(p[0],"primary","NaN"),
        (o[4],"observed_ng_ml","0"),(o[0],"observed_ng_ml","0"),(o[0],"assay","DIFFERENT"),
        (o[0],"sample_key","extra"),(p[0],"target_at",o[1]["sample_at"]),(p[3],"primary","3")]
    for row, col, bad in trials:
        before = row[col]
        row[col] = bad
        try:
            run()
        except ValueError:
            pass
        else:
            raise AssertionError("A deliberately invalid input was accepted.")
        finally:
            row[col] = before
    print("Synthetic participant weighting, intervals, attrition and 15 rejection checks passed.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test",action="store_true")
    for name in ("predictions","outcomes","development"):
        parser.add_argument("--"+name, type=Path)
    parser.add_argument("--medicine",choices=DRUGS)
    parser.add_argument("--horizon-hours", type=float)
    parser.add_argument("--tolerance-minutes",type=float)
    parser.add_argument("--nominal-coverage",type=float)
    args = parser.parse_args()
    if args.self_test:
        self_test()
        return
    if any(v is None for v in vars(args).values()):
        parser.error("Specify all analysis arguments or use --self-test.")
    try:
        result = audit(read_rows(args.predictions,PREDICTION), read_rows(args.outcomes,OUTCOME),
                       read_rows(args.development,DEVELOPMENT), args.medicine, args.horizon_hours,
                       args.tolerance_minutes, args.nominal_coverage)
        print(json.dumps(result,indent=2,allow_nan=False))
    except (OSError, UnicodeError, csv.Error) as e:
        parser.error("Could not read one or more UTF-8 CSV files.")
    except ValueError as e:
        parser.error(str(e))


if __name__ == "__main__":
    main()
