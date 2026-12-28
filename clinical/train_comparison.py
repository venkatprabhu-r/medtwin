"""Independent IST-1 hospital-held-out benchmark for treatment effect stratification.

Run with python train_comparison.py from clinical/. Uses train_trial.dataset()
and its five-way site partition. Output includes no row-level predictions.
"""
import json
import sys
sys.dont_write_bytecode = True
from train_trial import dataset, fold_by_site, logistic, INPUTS, ROOT, HASH, SEED
import numpy as np

DRAWS = 2000
BOOT_SEED = SEED + 91
MAIN_PENALTY = 25.
INTERACTION_PENALTY = 100.


def design(z, allocation):
    t = (np.asarray(allocation) - .5).reshape(-1, 1)
    return np.column_stack([np.ones(len(z)), z, t, t*z])


def fit(x, a, y):
    center, sd = x.mean(0), np.maximum(x.std(0), 1e-6)
    d = design((x-center)/sd, a)
    m = x.shape[1]
    penalty = np.diag([0.] + m*[MAIN_PENALTY] + [0.] + m*[INTERACTION_PENALTY])
    w = np.zeros(d.shape[1])
    w[0] = np.log(y.mean()/(1-y.mean()))

    def loss(v):
        scores = d@v
        return np.sum(np.logaddexp(0, scores)-y*scores) + .5*v@penalty@v

    for _ in range(60):
        p = logistic(d@w)
        grad = d.T@(p-y) + penalty@w
        hess = (d.T*(p*(1-p)))@d + penalty
        dw = np.linalg.solve(hess, grad)
        if max(abs(dw)) < 1e-8:
            break
        step = 1.
        value = loss(w)
        while step>1.e-8 and loss(w-step*dw)>value+1.e-10:
            step *= .5
        w -= step*dw
    else:
        raise RuntimeError('Ridge logistic fit did not converge')

    def benefit(xnew):
        z = (xnew-center)/sd
        assigned = logistic(design(z, np.ones(len(z)))@w)
        avoid = logistic(design(z, np.zeros(len(z)))@w)
        return 1000*(avoid-assigned)

    return benefit


def ci(samples):
    return np.quantile(samples, [.025, .975]).tolist()


def evaluate_group(mask, alloc, y, predicted, cluster, resamples):
    """The same hospital draw is used in both arms and both strata."""
    rates = []
    result = dict(n=int(mask.sum()),sites=int(np.unique(cluster[mask]).size),
                  predicted=float(np.mean(predicted[mask])))
    nsites = resamples.shape[1]
    for k in ('avoid', 'assigned'):
        rows = mask & (alloc == int(k == 'assigned'))
        n = np.bincount(cluster[rows], minlength=nsites)
        events = np.bincount(cluster[rows], weights=y[rows], minlength=nsites)
        assert n.sum() and n.sum()==rows.sum() and events.sum()==y[rows].sum()
        denom = n[resamples].sum(axis=1)
        assert min(denom)>0
        rates.append(events[resamples].sum(axis=1)/denom)
        result[k] = dict(n=int(n.sum()), events=int(events.sum()), p=float(events.sum()/n.sum()))
    sampled = 1000*(rates[0]-rates[1])
    result['benefit'] = 1000*(result['avoid']['p']-result['assigned']['p'])
    result['ci'] = ci(sampled)
    return result, sampled


def compare(x, a, y, train, test, cluster, resamples):
    assert len(INPUTS)-2 == x.shape[1]
    assert np.array_equal(np.unique(a), [0,1])
    model = fit(x[train], a[train], y[train])
    threshold = float(np.median(model(x[train])))
    score = model(x[test])
    assert np.isfinite(score).all()
    larger = score > threshold
    hi, boot_hi = evaluate_group(larger, a[test], y[test], score, cluster, resamples)
    lo, boot_lo = evaluate_group(~larger, a[test], y[test], score, cluster, resamples)
    assert hi['n']+lo['n']==test.sum() and hi['predicted']>lo['predicted']
    return dict(threshold=threshold, larger=hi, smaller=lo,
                difference=hi['benefit']-lo['benefit'], ci=ci(boot_hi-boot_lo))


def run():
    x, outcomes, hospitals = dataset()
    folds = fold_by_site(hospitals)
    y = outcomes['dependency'].to_numpy(float)
    observed = np.isfinite(y)
    train, test = observed & (folds < 3), observed & (folds >= 3)
    assert not np.any(train & test) and not set(hospitals[train]) & set(hospitals[test])
    assert np.array_equal(np.unique(y[observed]), [0.,1.])
    assert INPUTS[-2:] == ['aspirin','heparin']
    _, cluster = np.unique(hospitals[test], return_inverse=True)
    nsites = len(np.unique(cluster))
    resamples = np.random.default_rng(BOOT_SEED).integers(nsites,size=(DRAWS,nsites))

    def count(mask):
        return dict(n=int(mask.sum()), sites=int(np.unique(hospitals[mask]).size),
                    events=int(y[mask].sum()))

    result = dict(source='https://doi.org/10.7488/ds/104',sha256=HASH,
                  endpoint='Six-month death or dependency among participants with recorded outcomes',
                  unit='Events per 1,000. Benefit = avoid minus assigned. Difference = larger minus smaller.',
                  train=count(train),test=count(test),missing=int((~observed).sum()),
                  trainFolds=[0,1,2],testFolds=[3,4],foldSeed=SEED,
                  bootstrap=DRAWS,bootstrapSeed=BOOT_SEED,baselineInputs=INPUTS[:-2],
                  mainPenalty=MAIN_PENALTY,interactionPenalty=INTERACTION_PENALTY)
    for idx,name in [(-2,'aspirin'),(-1,'heparin')]:
        result[name] = compare(x[:,:-2],x[:,idx],y,train,test,cluster,resamples)
    return result


if __name__ == '__main__':
    result = run()
    text = json.dumps(result,indent=2,allow_nan=False)
    (ROOT/'comparison.json').write_text(text+'\n',encoding='utf-8')
    print(text)
