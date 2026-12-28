"""Rebuild the fictional, single-exposure forecasting model with only NumPy.

Run 'python train_exposure.py' to train, or add '--check' to verify the saved
model and browser parity with Node 22.12+ or 24. The network has two tanh
layers and a linear residual head. It learns the correction to a known PK
curve from a distinct, simulated earlier episode of the same compound.

The known simulator, measurement noise, stable subject modifier and parameter
ranges are teaching assumptions. These data contain no observed patients,
outcomes, adverse events, therapeutic ranges or treatment labels.
"""
import argparse
import json
import os
from pathlib import Path
import subprocess

# Keep tiny matrix products single threaded for speed and reproducibility.
for env in ["OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"]:
    os.environ[env] = "1"
import numpy as np

DIR = Path(__file__).resolve().parent
MODEL = DIR / "exposure-net.json"
SEED = 731048
N_TRAIN, N_TEST = 24_000, 6_000
EPOCHS, BATCH = 120, 256
WIDTHS = [6, 24, 16, 2]
RANGES = {
    "ka": [0.5, 5.0],
    "refHalf": [10, 44],
    "currentMultiplier": [1, 1.65],
    "personalMultiplier": [0.7, 1.35],
}
PRIOR_TIMES = np.array([4, 12, 24], dtype=float)
CURRENT_TIMES = np.array([24, 48], dtype=float)
NOISE_SD = 0.01


def amount(ka, half, times):
    """Central amount as a fraction of one unit eventually absorbed."""
    ke = np.log(2.0) / half
    return ka / (ka - ke) * (np.exp(-ke * times) - np.exp(-ka * times))


def simulate(n, seed):
    """One row per independent virtual subject. Never split a subject."""
    rng = np.random.default_rng(seed)
    ka, ref, ratio, personal = [
        rng.uniform(*bounds, (n, 1)) for bounds in RANGES.values()
    ]
    current = ref * ratio
    observed = amount(ka, ref * personal, PRIOR_TIMES)
    observed = np.clip(observed + rng.normal(0, NOISE_SD, observed.shape), 0, 1)
    # Only the simulator sees the unobserved, stable personal multiplier.
    target = amount(ka, current * personal, CURRENT_TIMES)
    return np.column_stack((ka, ref, current, observed)), target


def design(raw):
    ka, ref, current = np.split(raw[:, :3], 3, axis=1)
    residual = raw[:, 3:] - amount(ka, ref, PRIOR_TIMES)
    features = np.column_stack((1.0 / ka, np.log(ref), current / ref, residual))
    baseline = amount(ka, current, CURRENT_TIMES)
    return features, baseline


def fit_prior(raw):
    """Fair comparator with identical inputs. Fit a single personal factor
    by least squares on the earlier measurements, on a 0.005-spaced grid."""
    ka, ref, current = np.split(raw[:, :3], 3, axis=1)
    best = np.full((len(raw), 1), np.inf)
    personal = np.ones_like(ref)
    for p in np.linspace(*RANGES["personalMultiplier"], 131):
        diff = amount(ka, ref * p, PRIOR_TIMES) - raw[:, 3:]
        err = np.sum(diff**2, axis=1, keepdims=True)
        personal = np.where(err < best, p, personal)
        best = np.minimum(best, err)
    return amount(ka, current * personal, CURRENT_TIMES)


def train(raw, target):
    """Adam with mini-batch shuffling and fixed training budget. All
    normalization and optimization use the training partition exclusively."""
    x, baseline = design(raw)
    y = target - baseline
    xm, xs, ym, ys = x.mean(0), x.std(0), y.mean(0), y.std(0)
    x, y = (x - xm) / xs, (y - ym) / ys
    rng = np.random.default_rng(SEED + 2)
    params = []
    for in_size, out_size in zip(WIDTHS, WIDTHS[1:]):
        scale = np.sqrt(6.0 / (in_size + out_size))
        params.extend([rng.uniform(-scale, scale, (in_size, out_size)), np.zeros(out_size)])
    m = [np.zeros_like(p) for p in params]
    v = [np.zeros_like(p) for p in params]
    step = 0
    for epoch in range(EPOCHS):
        ids = rng.permutation(len(x))
        rate = 0.00015 + 0.00285 * (1 + np.cos(np.pi * epoch / EPOCHS)) / 2
        for i in range(0, len(x), BATCH):
            j = ids[i : i + BATCH]
            xb, yb = x[j], y[j]
            w1, b1, w2, b2, w3, b3 = params
            h1 = np.tanh(xb @ w1 + b1)
            h2 = np.tanh(h1 @ w2 + b2)
            d3 = (h2 @ w3 + b3 - yb) / len(j)
            d2 = (d3 @ w3.T) * (1 - h2**2)
            d1 = (d2 @ w2.T) * (1 - h1**2)
            grads = [xb.T @ d1, d1.sum(0), h1.T @ d2, d2.sum(0), h2.T @ d3, d3.sum(0)]
            step += 1
            step_size = rate * np.sqrt(1 - 0.999**step) / (1 - 0.9**step)
            for k, grad in enumerate(grads):
                m[k] = 0.9 * m[k] + 0.1 * grad
                v[k] = 0.999 * v[k] + 0.001 * grad**2
                params[k] -= step_size * m[k] / (np.sqrt(v[k]) + 1e-8)
    return {
        "xMean": xm.tolist(), "xStd": xs.tolist(),
        "yMean": ym.tolist(), "yStd": ys.tolist(),
        "layers": [
            {"w": w.tolist(), "b": b.tolist()} for w, b in zip(params[::2], params[1::2])
        ],
    }


def predict(net, raw):
    x, baseline = design(raw)
    x = (x - net["xMean"]) / net["xStd"]
    for i, layer in enumerate(net["layers"]):
        x = x @ layer["w"] + layer["b"]
        if i < len(net["layers"]) - 1:
            x = np.tanh(x)
    out = np.clip(baseline + x * net["yStd"] + net["yMean"], 0, 1)
    # Both forecast times occur after the peak in this synthetic domain.
    out[:, 1] = np.minimum(out[:, 1], out[:, 0])
    return out


def score(raw, target, predicted):
    _, baseline = design(raw)
    metrics = {"trainN": N_TRAIN, "testN": N_TEST}
    for name, y in [("mae", predicted), ("baselineMae", baseline), ("fittedMae", fit_prior(raw))]:
        errors = np.abs(y - target)
        metrics[name] = float(errors.mean())
        metrics[name + "24"], metrics[name + "48"] = map(float, errors.mean(0))
    return metrics


def verify(model, test, target, use_node):
    pred = predict(model, test)
    assert np.isfinite(pred).all() and np.all(pred[:, 0] >= pred[:, 1])
    metrics = score(test, target, pred)
    for key, value in metrics.items():
        np.testing.assert_allclose(model["metrics"][key], value, rtol=1e-10, atol=1e-12)
    print(json.dumps(metrics, indent=2))
    if use_node:
        script = """
import { forecast } from './exposure-net.js';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const test = JSON.parse(readFileSync(0,'utf8'));
for (const bad of [null, [], [1,2,3], [NaN,.7,.2], [.3,.4]]) {
    assert.equal(forecast(1,12,12,bad),null);
}
assert.equal(forecast(.49,12,12,[.8,.6,.4]),null);
assert.equal(forecast(1,12,20,[.8,.6,.4]),null);
assert.equal(forecast(1,12,19.8,[.8,.6,.4]).length,2);
assert.equal(forecast(5,44,44,[.9,.8,.7]).length,2);
process.stdout.write(JSON.stringify(test.map(([ka,r,c,...prior])=>forecast(ka,r,c,prior))));
"""
        res = subprocess.run(
            ["node", "--input-type=module", "-e", script], cwd=DIR,
            input=json.dumps(test.tolist()), text=True, capture_output=True, check=True,
        )
        js = np.asarray(json.loads(res.stdout))
        np.testing.assert_allclose(pred, js, rtol=0, atol=1e-12)
        print("JS parity on", len(js), "subjects. Max absolute difference", np.max(np.abs(pred - js)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true",
                        help="Verify stored weights, test metrics and Node.js parity without fitting")
    args = parser.parse_args()
    if not args.check:
        train_x, train_y = simulate(N_TRAIN, SEED)
        net = train(train_x, train_y)
        test, target = simulate(N_TEST, SEED + 1)
        model = {
            "version": 1, "purpose": "Synthetic single-exposure PK forecasting exercise only",
            "design": {
                "ranges": RANGES, "kaUnits": "per hour", "timeUnits": "hours",
                "sampling": "Independent uniform draws over the listed ranges, one subject per draw",
                "priorTimes": PRIOR_TIMES.tolist(), "targetTimes": CURRENT_TIMES.tolist(),
                "priorNoise": "Independent additive Gaussian error, then clip observations to [0,1]",
                "priorNoiseSD": NOISE_SD,
                "priorHalf": "refHalf * personalMultiplier",
                "currentHalfInput": "refHalf * currentMultiplier",
                "currentHalfTruth": "currentHalfInput * personalMultiplier",
                "equation": "ke=ln(2)/half, y(t)=ka/(ka-ke)*(exp(-ke*t)-exp(-ka*t))",
                "unit": "fraction of a unit systemic input remaining in the central compartment",
                "features": ["1/ka", "ln(refHalf)", "currentHalfInput/refHalf",
                             "prior4 - PK_ref4", "prior12 - PK_ref12", "prior24 - PK_ref24"],
                "model": "Two tanh hidden layers, linear correction to current population PK at 24 and 48 hours",
                "postprocessing": "Clamp to [0,1], limit 48-hour estimate to the 24-hour estimate",
                "widths": WIDTHS, "trainSeed": SEED, "testSeed": SEED + 1, "optimizerSeed": SEED + 2,
                "epochs": EPOCHS, "batchSize": BATCH, "optimizer": "Adam",
                "metrics": "Mean absolute error in fraction units, equally weighted across subjects and time points",
                "baselineMae": "PK with currentHalfInput, no prior measurements, personal multiplier of 1",
                "fittedMae": "PK with personal multiplier fitted to the prior by least squares over 131 grid points",
                "limitations": [
                    "No real patients, clinical measurements or clinical validation.",
                    "A subject's hidden multiplier is assumed constant across two independent single exposures.",
                    "The prior is from a simulated reference context using the same compound and absorption rate.",
                    "No repeated-dose accumulation, tissue distribution, organ outcomes, effect thresholds or treatment selection.",
                    "Performance only measures interpolation within the same synthetic generator.",
                ],
            },
            "metrics": score(test, target, predict(net, test)),
            **net,
        }
        MODEL.write_text(json.dumps(model, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    model = json.loads(MODEL.read_text(encoding="utf-8"))
    test, target = simulate(N_TEST, SEED + 1)
    verify(model, test, target, args.check)


if __name__ == "__main__":
    main()
