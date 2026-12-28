"""Reproduce GUSTO-I historical risk benchmark using only verified public data."""
from pathlib import Path
import json
import math
import os

for name in ("OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS", "OMP_NUM_THREADS"):
    os.environ[name] = "1"

import numpy as np
import pandas as pd
from gusto_fetch import CSV, URL, SHA256, verify

ARMS = {"SK": "Streptokinase (pooled)", "SK+tPA": "Streptokinase + tPA", "tPA": "Accelerated tPA"}
SEED = 20031993
Y = "day30"


def encode(f):
    """Fixed, baseline-only features, plus separately identified randomized assignment."""
    x = pd.DataFrame({
        "age": f.age, "female": f.sex == "female", "pulse": f.pulse, "sysbp": f.sysbp,
        "pulseAbove80": np.maximum(f.pulse-80, 0), "sbpAbove120": np.maximum(f.sysbp-120, 0),
        "diabetes": f.dia, "hypertension": f.htn, "previousMI": f.pmi,
        "anterior": f.miloc == "Anterior", "otherLocation": f.miloc == "Other",
        "killipII": f.Killip=="II", "killipIII": f.Killip=="III", "killipIV": f.Killip=="IV",
        "combined": f.tx=="SK+tPA", "accelerated": f.tx=="tPA",
    }).astype(float)
    assert np.isfinite(x.values).all()
    return x


def probability(x, beta):
    z = beta[0] + x @ beta[1:]
    return 1/(1+np.exp(-np.clip(z, -60, 60)))


def fit(x, y):
    center, scale = x.mean(axis=0), x.std(axis=0)
    design = np.column_stack([np.ones(len(x)), (x-center)/scale])
    w = np.zeros(design.shape[1])
    w[0] = np.log(y.mean() / (1-y.mean()))
    penalty = np.eye(len(w))
    penalty[0,0] = 0
    def loss(v):
        z = design @ v
        return np.sum(np.logaddexp(0., z)-y*z)+.5*v @ penalty @ v
    for iteration in range(60):
        p = probability(design[:,1:],w)
        hessian = (design.T * (p*(1-p))) @ design + penalty
        delta = np.linalg.solve(hessian, design.T @ (y-p) - penalty @ w)
        prior_loss = loss(w)
        for _ in range(30):
            if loss(w+delta) <= prior_loss+1e-10:
                break
            delta *= .5
        else:
            raise RuntimeError("Backtracking did not converge")
        w += delta
        if np.max(np.abs(delta)) < 1e-10:
            break
    else:
        raise RuntimeError("Training did not converge")
    coef = w[1:]/scale
    return np.r_[w[0] - center @ coef, coef]


def score(y, pred):
    ranks = pd.Series(pred).rank(method="average").to_numpy()
    n1 = int(y.sum())
    auc = (ranks[y==1].sum() - n1*(n1+1)/2)/(n1*(len(y)-n1))
    return dict(auc=float(auc), brier=float(np.mean((pred-y)**2)),
                predicted=float(np.mean(pred)), observed=float(np.mean(y)))


def summarize(arm, y):
    n = len(y)
    rate = float(y.mean())
    z = 1.959963984540054
    den = 1+z*z/n
    mid = (rate+z*z/(2*n))/den
    margin = z*math.sqrt((rate*(1-rate)+z*z/(4*n))/n)/den
    return dict(id=arm, label=ARMS[arm], n=n, events=int(y.sum()), rate=rate,
                low=mid-margin, high=mid+margin)


def examples(beta):
    cases = []
    for row in [dict(age=58,sex="male",pulse=72,sysbp=135,htn=0,dia=0,pmi=0,Killip="I",miloc="Inferior"),
                dict(age=74,sex="male",pulse=94,sysbp=110,htn=1,dia=1,pmi=1,Killip="II",miloc="Anterior")]:
        x = encode(pd.DataFrame([{**row,"tx":arm} for arm in ARMS]))
        estimate = probability(x.values, beta)
        comorbidity = ("prior MI, hypertension and diabetes" if row["pmi"]
                       else "no prior MI, hypertension or diabetes")
        desc = ("Fictional male, {age} years, {miloc} MI, Killip {Killip}, pulse {pulse} bpm, "
                "systolic BP {sysbp} mmHg, ").format(**row) + comorbidity + "."
        cases.append(dict(label=str(row["age"])+" years, Killip "+row["Killip"],description=desc,
                          fictional=True,baseline=row,predictions={k:float(p) for k,p in zip(ARMS,estimate)}))
    return cases


def main():
    verify(CSV.read_bytes())
    frame = pd.read_csv(CSV)
    assert frame.shape == (40830,27) and frame[Y].sum()==2851
    assert frame.isna().sum().sum()==0
    assert set(frame.tx)==set(ARMS) and set(frame[Y])=={0,1}
    assert set(frame.sex)=={"male","female"} and set(frame.Killip)=={"I","II","III","IV"}
    assert set(frame.miloc)=={"Inferior","Anterior","Other"}
    rng = np.random.default_rng(SEED)
    test = np.zeros(len(frame),dtype=bool)
    for idx in frame.groupby(["tx",Y],sort=True).indices.values():
        test[rng.permutation(idx)[:round(len(idx)*.2)]] = True
    train = ~test
    clean = {}
    for name in ["pulse", "sysbp"]:
        missing = frame[name] <= 0
        median = float(frame.loc[train & ~missing,name].median())
        clean[name] = {"nonpositive":int(missing.sum()),"median":median}
        frame.loc[missing,name] = median
    x = encode(frame)
    y = frame[Y].to_numpy()
    beta = fit(x.values[train], y[train])
    ref = np.full(test.sum(), y[train].mean())
    armrates = frame[train].groupby("tx")[Y].mean()
    arm = frame.loc[test,"tx"].map(armrates).to_numpy()
    pred = probability(x.values[test],beta)
    clinical = fit(x.values[train,:-2], y[train])
    covariates = probability(x.values[test,:-2],clinical)
    metrics = {k:score(y[test],v) for k,v in dict(prevalence=ref,arm=arm,clinical=covariates,model=pred).items()}
    assert metrics["prevalence"]["auc"]==.5
    arms = [summarize(arm,frame.loc[frame.tx==arm,Y]) for arm in ARMS]
    assert [round(100*a['rate'],1) for a in arms]==[7.3,7.0,6.3]
    out = dict(title="GUSTO-I",endpoint="All-cause death by day 30 after acute myocardial infarction",
        source=URL,sha256=SHA256,paper="https://doi.org/10.1056/NEJM199309023291001",
        n=len(frame),events=int(y.sum()),trainN=int(train.sum()),testN=int(test.sum()),
        trainEvents=int(y[train].sum()),testEvents=int(y[test].sum()),seed=SEED,
        metrics=metrics, arms=arms,cases=examples(beta),cleaning=clean,
        model=dict(intercept=float(beta[0]),coefficients=dict(zip(x.columns,map(float,beta[1:]))),
                   link="logit",reference="SK",penalty=1.0,trainedOn="training split only"),
        warning="Historical MI prognosis in an anonymized research extract. No individualized causal effects, organ toxicity, prescribing choices or direct oral anticoagulant outcomes.")
    Path(__file__).with_name("gusto.json").write_text(json.dumps(out,indent=2,allow_nan=False)+"\n",encoding="utf8")
    print(json.dumps({k:out[k] for k in ["n","events","testN","testEvents","metrics","arms","cases"]},indent=2))


if __name__ == "__main__":
    main()
