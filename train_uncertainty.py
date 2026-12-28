"""Calibrate frozen synthetic forecasts. Run from this checkout with Python, NumPy and Node 24.

No clinical observations, safety thresholds or prescribing decisions enter this experiment.
No network weights are updated. --check reruns the experiment and compares all aggregates.
"""
from pathlib import Path
import argparse
import hashlib
import json
import math
import subprocess
import train_exposure as t
import numpy as np

HERE = Path(__file__).resolve().parent
OUTPUT = HERE / "uncertainty.json"
SEED = 819337
SIZE = 2000
COVERAGE = 0.90
RANK = math.ceil((SIZE + 1) * COVERAGE)
N_BOOT = 1000
METHODS = ("reference", "fitted", "neural")
CONDITIONS = ("stable", "noise", "drift")


def presets():
    # Use the actual application's constants and order rather than a copied PK table.
    cmd = "import {profiles,kidneys} from './pk.js'; console.log(JSON.stringify({profiles,kidneys}));"
    data = subprocess.check_output(["node", "--input-type=module", "-e", cmd], cwd=HERE)
    return json.loads(data)


def prior_inputs(ka, ref, current, independent_stream):
    rng = np.random.default_rng(independent_stream)
    low, high = t.RANGES["personalMultiplier"]
    modifier = rng.uniform(low, high, (SIZE, 1))
    drift = rng.uniform(low, high, (SIZE, 1))
    mean = t.amount(ka, ref * modifier, t.PRIOR_TIMES)
    innovation = rng.standard_normal(mean.shape)
    target = t.amount(ka, current * modifier, t.CURRENT_TIMES)
    shifted = t.amount(ka, current * drift, t.CURRENT_TIMES)
    columns = np.tile([ka, ref, current], (SIZE, 1))

    def raw(sigma):
        return np.column_stack((columns, np.clip(mean + innovation * sigma, 0, 1)))

    return {"stable": (raw(0.01), target),
            "noise": (raw(0.03), target),
            "drift": (raw(0.01), shifted)}


def errors(net, sample):
    raw, target = sample
    estimates = (t.design(raw)[1], t.fit_prior(raw), t.predict(net, raw))
    return np.stack([np.abs(prediction - target) for prediction in estimates])


def calibrate(err):
    # One score per profile and method. Both horizons must lie in the same pair of bands.
    scores = err.max(axis=2)
    return np.partition(scores, RANK - 1, axis=1)[:, RANK - 1]


def summarise(error, radii):
    # Rows are methods, independent profiles and forecast horizons.
    joint = error.max(axis=2) <= radii
    return {method: {
        "maePp": float(error[i].mean() * 100),
        "mae24Pp": float(error[i, :, 0].mean() * 100),
        "mae48Pp": float(error[i, :, 1].mean() * 100),
        "covered": int(joint[i].sum()),
        "n": int(joint[i].size),
        "jointCoverage": float(joint[i].mean()),
    } for i, method in enumerate(METHODS)}


def paired(all_errors):
    # Keep the same bootstrap indices for both horizons, methods and stress scenarios.
    # Each medicine x renal cell retains its original profile count.
    diff = np.stack([(all_errors[k][1] - all_errors[k][2]).mean(axis=1) * 100
                     for k in CONDITIONS], axis=1)
    return diff


def intervals(cells, stream):
    rng = np.random.default_rng(stream)
    draws = np.zeros((N_BOOT, len(CONDITIONS)))
    for cell in cells:
        for j in range(0, N_BOOT, 50):
            ids = rng.integers(0, SIZE, (50, SIZE))
            draws[j:j+50] += cell[ids].mean(axis=1) / len(cells)
    delta = np.concatenate(cells).mean(axis=0)
    limits = np.quantile(draws, [0.025, 0.975], axis=0)
    return {k: {"fittedMinusNeuralPp": float(delta[i]),
                "pairedBootstrap95Pp": limits[:, i].tolist()} for i, k in enumerate(CONDITIONS)}


def summarise_cells(cells):
    radii = np.concatenate([np.repeat(r[:, None], SIZE, axis=1) for r, _ in cells], axis=1)
    return {k: summarise(np.concatenate([e[k] for _, e in cells], axis=1), radii)
            for k in CONDITIONS}


def compute():
    net = json.loads(t.MODEL.read_text(encoding="utf8"))
    params = presets()
    assert SEED not in (t.SEED, t.SEED + 1, t.SEED + 2)
    radius = {}
    test = {}
    aggregate = []
    summary = {}
    comparisons = {}
    stream = np.random.SeedSequence(SEED)
    for drug, p in params["profiles"].items():
        radius[drug] = {}
        test[drug] = {}
        cells = []
        for anchor, half in zip(params["kidneys"], p["half"], strict=True):
            cal_seed, test_seed = stream.spawn(2)
            constants = (p["ka"], p["ref"], half)
            cal = prior_inputs(*constants, cal_seed)["stable"]
            radii = calibrate(errors(net, cal))
            assert np.isfinite(radii).all() and (radii > 0).all()
            radius[drug][str(anchor)] = dict(zip(METHODS, radii.tolist()))
            tests = prior_inputs(*constants, test_seed)
            es = {k: errors(net, tests[k]) for k in CONDITIONS}
            test[drug][str(anchor)] = {k: summarise(es[k], radii[:, None]) for k in CONDITIONS}
            cells.append((radii, es))
        aggregate += cells
        summary[drug] = summarise_cells(cells)
        comparisons[drug] = intervals([paired(e) for _, e in cells], stream.spawn(1)[0])
    summary["all"] = summarise_cells(aggregate)
    comparisons["all"] = intervals([paired(e) for _, e in aggregate], stream.spawn(1)[0])
    model_hash = hashlib.sha256(t.MODEL.read_text("utf8").encode("utf8")).hexdigest()
    return {"design": {"seed": SEED, "calibrationPerCell": SIZE, "testPerCell": SIZE,
                       "totalCalibration": SIZE * len(aggregate), "totalTest": SIZE * len(aggregate),
                       "coverage": COVERAGE, "rank": RANK, "resamples": N_BOOT,
                       "modelSha256Lf": model_hash, "horizons": t.CURRENT_TIMES.tolist(),
                       "purpose": "Synthetic single-input model checks only. No human dose data.",
                       "parameters": params},
            "radius": radius, "byCell": test, "byDrug": summary, "paired": comparisons}


def check(saved, computed, location="root"):
    if isinstance(computed, dict):
        assert set(computed) == set(saved), location
        for key in computed:
            check(saved[key], computed[key], f"{location}.{key}")
    elif isinstance(computed, list):
        # Bootstrap endpoints are floats too. Compare each component using the
        # same tolerance as scalar outputs across BLAS and NumPy builds.
        assert isinstance(saved, list) and len(saved) == len(computed), location
        for i, (left, right) in enumerate(zip(saved, computed, strict=True)):
            check(left, right, f"{location}[{i}]")
    elif isinstance(computed, float):
        assert math.isclose(saved, computed, rel_tol=0, abs_tol=1e-9), (location, saved, computed)
    else:
        assert saved == computed, location


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    results = compute()
    if args.check:
        check(json.loads(OUTPUT.read_text(encoding="utf8")), results)
        print("Saved constants, radii, paired intervals and test metrics reproduced.")
    else:
        OUTPUT.write_text(json.dumps(results, indent=2, allow_nan=False)+"\n", encoding="utf8")
    for condition, row in results["byDrug"]["all"].items():
        print(condition, "MAE (pp) and joint coverage", {
            m: (round(x["maePp"], 4), round(x["jointCoverage"], 4))
            for m, x in row.items()
        })
    print(results["paired"]["all"])
