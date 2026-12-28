"""Public IST-1 v2. Pre-assignment features + intention-to-treat allocations.
Reproduce with node fetch-trial.mjs and python train_trial.py inside clinical/.
No clinical deployment. No row-level data or site identifiers in the outputs.
"""
from pathlib import Path
from hashlib import sha256
import os, json, math
for k in ['OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS']:
    os.environ[k]='1'
import numpy as np
import pandas as pd

ROOT=Path(__file__).resolve().parent
HASH='a350aed2329bbcde23c05caaa96b9275b44b017adecc2fd02231d590454695d5'
SEED=183712
INPUTS=['age','male','systolic','delay','drowsy','unconscious','af','afUnavailable',
        'priorAspirin','priorHeparin','priorHepUnavailable','ct','infarct','deficits','unassessed',
        'aspirin','heparin']
OUTCOMES={
 'brain':('Cerebral bleeding','H14','brain'),
 'other':('Major extracranial bleeding','TRAN14','blood'),
 'stroke':('Recurrent stroke¹','ISC14 or NK14','brain'),
 'lung':('Pulmonary embolism','PE14','lung_r'),
 'death':('All-cause death','ID14 where SET14D=1','anatomy'),
 'dependency':('Death or dependency','OCCODE 1–2 versus 3–4','anatomy')}
# Predetermined finite demonstration inputs. Unobserved items have the values
# explicitly shown here, never values selected from a particular record.
CASES=[
 {'name':'Alert · 61 years','description':'Woman, systolic BP 146 mmHg, 8 h delay, alert, two deficits. CT without visible infarct. No AF or recent aspirin or heparin.',
  'x':[61,0,146,8,0,0,0,0,0,0,0,1,0,2,0]},
 {'name':'Atrial fibrillation · 73 years','description':'Man, systolic BP 164 mmHg, 14 h delay, alert, three deficits. AF and prior aspirin. No prior heparin. Infarct visible on CT.',
  'x':[73,1,164,14,0,0,1,0,1,0,0,1,1,3,0]},
 {'name':'Drowsy · 82 years','description':'Woman, systolic BP 176 mmHg, 18 h delay, drowsy, four deficits and two unassessed. AF, no prior aspirin or heparin. Infarct visible on CT.',
  'x':[82,0,176,18,1,0,1,0,0,0,0,1,1,4,2]}
]
def logistic(z):
    return 1/(1+np.exp(-np.clip(z,-38,38)))

def fit(x,y):
    # Same predeclared ridge penalty for each endpoint. Do not penalise intercept.
    mean=x.mean(0)
    sd=np.maximum(x.std(0),1e-6)
    Z=np.column_stack([np.ones(len(y)),(x-mean)/sd])
    pen=np.diag([0.]+[25.]*(Z.shape[1]-1))
    b=np.zeros(Z.shape[1])
    b[0]=np.log(y.mean()/(1-y.mean()))
    for _ in range(60):
        p=logistic(Z@b)
        grad=Z.T@(p-y)+pen@b
        info=(Z.T*(p*(1-p)))@Z+pen
        delta=np.linalg.solve(info,grad)
        # Damped Newton update for rare indicator strata.
        def loss(w):
            z=Z@w
            return np.sum(np.logaddexp(0,z)-y*z)+0.5*w@pen@w
        if np.max(np.abs(delta))<1e-9: break
        scale=1.
        initial=loss(b)
        while scale>1e-9 and loss(b-scale*delta)>initial+1e-10:
            scale*=.5
        b-=scale*delta
    assert np.max(np.abs(delta))<1e-6
    # Return raw-scale coefficients, equivalent to the standardized fit.
    co=b[1:]/sd
    return np.r_[b[0]-mean@co,co]
def predict(b,x):
    return logistic(x@b[1:]+b[0])
def scores(y,p):
    order=np.argsort(-p,kind='stable')
    v=y[order]; unique=np.r_[p[order][:-1]!=p[order][1:],True]
    tp=np.cumsum(v)[unique]; count=np.arange(1,len(v)+1)[unique]
    fp=count-tp
    recall=np.r_[0.,tp/tp[-1]]
    unit=np.r_[0.,fp/fp[-1]]
    auc=(np.diff(unit)*(recall[1:]+recall[:-1])/2).sum()
    ap=(np.diff(recall)*tp/count).sum()
    eps=1e-10
    return {'auc':float(auc),'ap':float(ap),'brier':float(np.mean((p-y)**2)),
            'logLoss':float(-np.mean(y*np.log(np.maximum(eps,p))+(1-y)*np.log(np.maximum(eps,1-p)))),
            'mean':float(p.mean()), 'oe':float(y.sum()/p.sum())}
def fold_by_site(site):
    # Greedy hospital size balancing using no outcomes.
    values,n=np.unique(site,return_counts=True)
    perm=np.random.default_rng(SEED).permutation(len(n))
    groups=np.zeros(len(n),int)
    sizes=np.zeros(5,int)
    for j in perm[np.argsort(-n[perm],kind='stable')]:
        best=int(sizes.argmin())
        sizes[best]+=n[j]
        groups[j]=best
    return groups[np.searchsorted(values,site)]
def uncertainty(y,p,arm,site):
    # Resample hospital clusters, preserving pairing of the OOF predictions.
    _,idx=np.unique(site,return_inverse=True)
    n=np.bincount(idx)
    total=np.bincount(idx,weights=(arm-y)**2-(p-y)**2)
    draw=np.random.default_rng(SEED+1).integers(len(n),size=(2000,len(n)))
    return np.quantile(total[draw].sum(1)/n[draw].sum(1),[.025,.975]).tolist()
def wilson(events,n):
    p=events/n; z=1.959963985
    mid=(p+z*z/(2*n))/(1+z*z/n)
    radius=z*math.sqrt(p*(1-p)/n+z*z/(4*n*n))/(1+z*z/n)
    return [mid-radius,mid+radius]
def count(y):
    n=len(y);events=int(y.sum())
    return dict(n=n,events=events,p=events/n,ci=wilson(events,n))
def contrast(y,allocation):
    a=count(y[allocation==1]);b=count(y[allocation==0]);d=a['p']-b['p']
    lo=d-math.hypot(a['p']-a['ci'][0],b['ci'][1]-b['p'])
    hi=d+math.hypot(a['ci'][1]-a['p'],b['p']-b['ci'][0])
    return dict(assigned=a,other=b,delta=d,ci=[lo,hi])
def evaluate(x,y,site,fold):
    predictions={k:np.full(len(y),np.nan) for k in ['prevalence','assignment','historyOnly','full']}
    for f in range(5):
        test=fold==f
        assert not set(site[test])&set(site[~test])
        predictions['prevalence'][test]=y[~test].mean()
        for key,design in [('assignment',x[:,-2:]),('historyOnly',x[:,:-2]),('full',x)]:
            predictions[key][test]=predict(fit(design[~test],y[~test]),design[test])
    assert all(np.isfinite(p).all() for p in predictions.values())
    metrics={k:scores(y,p) for k,p in predictions.items()}
    full=predictions['full']
    bins=[]
    for ix in np.array_split(np.argsort(full),5):
        bins.append(dict(n=len(ix),predicted=float(full[ix].mean()),observed=float(y[ix].mean())))
    ci=uncertainty(y,full,predictions['assignment'],site)
    # Suppress case projections when additional predictive value is unclear.
    return dict(metrics=metrics,hit=bool(ci[0]>0),gainCI=ci,calibration=bins,
                weights=fit(x,y).tolist(),all=count(y),aspirin=contrast(y,x[:,-2]),
                heparin=contrast(y,x[:,-1]),arms=[count(y[(x[:,-2]==a)&(x[:,-1]==h)])
                            for a,h in [(0,0),(1,0),(0,1),(1,1)]])
def dataset():
    file=ROOT/'data/IST_corrected.csv'
    if sha256(file.read_bytes()).hexdigest()!=HASH: raise ValueError('Unexpected IST release')
    d=pd.read_csv(file,encoding='latin1',low_memory=False)
    assert d.shape==(19435,112) and d.HOSPNUM.nunique()==466
    def yn(k):return d[k].eq('Y')
    defs=d[['RDEF'+str(i) for i in range(1,9)]]
    assert set(d.RXHEP)==set('NMLH') and set(d.RXASP)==set('NY')
    # Prior aspirin and atrial fibrillation are unavailable on the same 984 pilot rows.
    assert d.RATRIAL.isna().equals(d.RASP3.isna())
    x=np.column_stack([d.AGE,d.SEX.eq('M'),d.RSBP,d.RDELAY,d.RCONSC.eq('D'),d.RCONSC.eq('U'),
       yn('RATRIAL'),d.RATRIAL.isna(),yn('RASP3'),yn('RHEP24'),d.RHEP24.isna(),yn('RCT'),
       yn('RVISINF'),defs.eq('Y').sum(axis=1),defs.eq('C').sum(axis=1),yn('RXASP'),d.RXHEP.isin(['H','M','L'])]).astype(float)
    assert x.shape==(19435,len(INPUTS)) and np.isfinite(x).all()
    for col in ['H14','ISC14','NK14','PE14','TRAN14','ID14']: assert set(d[col])=={0,1}
    y=dict(brain=d.H14,other=d.TRAN14,stroke=d.ISC14|d.NK14,lung=d.PE14,
           death=d.ID14.where(d.SET14D==1),dependency=d.OCCODE.isin([1,2]).astype(float).where(d.OCCODE.isin([1,2,3,4])))
    return x,y,d.HOSPNUM.to_numpy()
def run():
    x,Y,site=dataset()
    fold=fold_by_site(site)
    study=dict(source='https://doi.org/10.7488/ds/104',sha256=HASH,n=len(x),sites=len(set(site)),features=INPUTS,cases=CASES,
               folds=[dict(n=int((fold==i).sum()),sites=len(set(site[fold==i]))) for i in range(5)],outcomes={})
    for k,(title,field,organ) in OUTCOMES.items():
        y=Y[k].to_numpy(float)
        valid=np.isfinite(y)
        result=evaluate(x[valid],y[valid],site[valid],fold[valid])
        result.update(name=title,field=field,organ=organ,time='6 months' if k=='dependency' else '14 days')
        study['outcomes'][k]=result
        print(k,result['all']['events'],result['all']['n'],round(result['metrics']['full']['auc'],3),
              round(result['metrics']['full']['ap'],4),result['hit'],np.round(result['gainCI'],7),
              'aspirin RD/1k',np.round(1000*np.array([result['aspirin']['delta'],*result['aspirin']['ci']]),2))
    dest=ROOT/'trial.json'
    dest.write_text(json.dumps(study,indent=2,ensure_ascii=False,allow_nan=False)+'\n',encoding='utf-8')
if __name__=='__main__':run()
