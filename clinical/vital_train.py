"""Train an aggregate-only VitalDB postoperative creatinine-rise research model.

Read vital.md for population, limitations, setting, end points, and credits.
No row-level information or identifiers are saved in the model artefact.
"""
from pathlib import Path
import hashlib
import json
import os

for key in ('OMP_NUM_THREADS','OPENBLAS_NUM_THREADS','MKL_NUM_THREADS'):
    os.environ[key]='1'

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent
DATA = ROOT / 'data'
HOUR = 3600
SEED = 47319
FOLDS = 5
PENALTY = 20.0
B = 1000

BASE = ['age_years','male','hypertension','diabetes','emergency','asa_3_or_4',
        'asa_missing','log_creatinine','hours_from_baseline']
CONTEXT = BASE + ['log_anesthesia_hours']
DRUGS = {'propofol_bolus':'ppf','fentanyl':'ftn','rocuronium':'rocu',
         'ephedrine':'eph','phenylephrine':'phe'}
TREATED = CONTEXT + list(DRUGS)
SETS = {'baseline':BASE,'duration':CONTEXT,'treatment':TREATED}
SOURCE = {
    'cases':'d74684b4794b5095c32ca607ab5d6b1f8d04f888a607f4fd48470c8ffe885a0b',
    'labs':'c6e84fb397afe8182a7e6cc3aac6b34502d6ac0fadf1abf0ef643cc8bd50ea8b',
}


def load(name):
    path = DATA / ('vital-' + name + '.csv')
    if hashlib.sha256(path.read_bytes()).hexdigest()!=SOURCE[name]:
        raise RuntimeError('Review changed source before fitting '+name)
    return pd.read_csv(path)


def cohort():
    c,lab = load('cases'),load('labs')
    assert c.caseid.is_unique and c.subjectid.notna().all()
    flow = dict(source_cases=len(c),source_people=c.subjectid.nunique(),lab_rows=len(lab))
    c=c.loc[~c.subjectid.duplicated(keep=False)].copy()
    flow['single_surgery']=len(c)
    c=c.loc[(c.age>=18)&(c.anestart<=c.opstart)&(c.opstart<c.opend)&
            (c.opend<=c.aneend)&(c.aneend-c.anestart<=24*HOUR)]
    flow['adult_valid_time']=len(c)
    c=c.loc[(c.optype!='Transplantation')&(c.asa.isna() | c.asa.between(1,4))]
    flow['non_transplant']=len(c)
    # One value per time stamp. Omit ambiguous simultaneous results.
    cr=lab.loc[(lab.name=='cr') & (lab.result>0) & np.isfinite(lab.result),
               ['caseid','dt','result']].drop_duplicates()
    flow['conflicting_creatinine_rows_removed']=int(cr.duplicated(['caseid','dt'],keep=False).sum())
    cr=cr.loc[~cr.duplicated(['caseid','dt'],keep=False)]
    cr=cr.merge(c[['caseid','anestart','aneend']],on='caseid',validate='many_to_one')
    prior=cr.loc[(cr.dt<cr.anestart)&(cr.dt>=cr.aneend-120*HOUR)]
    prior=prior.sort_values('dt').drop_duplicates('caseid',keep='last')
    flow['recent_baseline']=len(prior)
    prior=prior.loc[prior.result<4,['caseid','dt','result']].rename(
        columns={'dt':'prior_time','result':'prior_cr'})
    eligible=c.merge(prior,on='caseid',validate='one_to_one')
    flow['baseline_under_4']=len(eligible)
    post=cr.loc[(cr.dt-cr.aneend).between(6*HOUR,48*HOUR)]
    post=post.merge(prior,on='caseid',validate='many_to_one')
    lag=post.dt-post.prior_time
    assert lag.between(0,168*HOUR).all()
    # Compare only to the chosen pre-anesthesia measurement.
    post['ratio']=post.result>=1.5*post.prior_cr-1e-9
    post['short_pair']=lag<=48*HOUR
    post['absolute']=post.short_pair & (post.result-post.prior_cr>=.3-1e-9)
    post['rise']=post.absolute | post.ratio
    labels=post.groupby('caseid').agg(rise=('rise','max'),short_pair=('short_pair','max'),
             ratio=('ratio','max'),absolute=('absolute','max'),n_labs=('dt','size'))
    measured=eligible.merge(labels,on='caseid',validate='one_to_one').sort_values('caseid')
    unobs=eligible.loc[~eligible.caseid.isin(labels.index)]
    def selection(frame):
        return dict(n=len(frame),meanAge=float(frame.age.mean()),emergency=float(frame.emop.mean()),
                    diabetes=float(frame.preop_dm.mean()),meanBaselineCr=float(frame.prior_cr.mean()))
    flow.update(eligible=len(measured),missing_followup=len(unobs),
                events=int(measured.rise.sum()),ratio_events=int(measured.ratio.sum()),
                absolute_events=int(measured.absolute.sum()),pair_within_48h=int(measured.short_pair.sum()),
                repeated_followup=int((measured.n_labs>1).sum()))
    selection_audit={'measured':selection(measured),'no_followup':selection(unobs)}
    m=measured.reset_index(drop=True)
    assert m.subjectid.is_unique and len(m)+len(unobs)==len(eligible)
    assert set(m.sex)=={'F','M'}
    x=pd.DataFrame(dict(age_years=m.age,male=m.sex.eq('M'),hypertension=m.preop_htn,
                 diabetes=m.preop_dm,emergency=m.emop,asa_3_or_4=m.asa.between(3,4),
                 asa_missing=m.asa.isna(),log_creatinine=np.log(m.prior_cr),
                 hours_from_baseline=(m.anestart-m.prior_time)/HOUR,
                 log_anesthesia_hours=np.log((m.aneend-m.anestart)/HOUR)))
    for feature,col in DRUGS.items():
        source=m['intraop_'+col]
        assert source.notna().all() and (source>=0).all()
        x[feature]=source.gt(0)
    x=x.astype(float)
    assert list(x)==TREATED and np.isfinite(x.to_numpy()).all()
    return x, m.rise.to_numpy(int), m.subjectid.to_numpy(), flow, selection_audit


def logistic(z):
    return 1/(1+np.exp(-np.clip(z,-35,35)))


def fit(x,y):
    """Fixed penalty on standardized features. No fitting to held-out data."""
    a=x.to_numpy()
    center=a.mean(axis=0)
    scale=a.std(axis=0)
    scale[scale==0]=1
    a=np.column_stack([np.ones(len(a)),(a-center)/scale])
    theta=np.zeros(a.shape[1])
    theta[0]=np.log(y.mean()/(1-y.mean()))
    ridge=PENALTY*np.eye(a.shape[1])
    ridge[0,0]=0.
    for _ in range(60):
        p=logistic(a@theta)
        grad=a.T@(p-y)+ridge@theta
        hess=a.T@((p*(1-p))[:,None]*a)+ridge
        delta=np.linalg.solve(hess,grad)
        theta-=delta
        if max(abs(delta))<1e-8:break
    else:
        raise RuntimeError('fit did not converge')
    beta=theta[1:]/scale
    return {'intercept':float(theta[0]-center@beta),'coefficients':dict(zip(x.columns,beta.tolist()))}


def predict(model,x):
    fields=list(model['coefficients'])
    return logistic(model['intercept']+x[fields].to_numpy()@np.array(list(model['coefficients'].values())))


def auc(y,p):
    yes=p[y==1]
    no=np.sort(p[y==0])
    return float((np.searchsorted(no,yes,'left')+np.searchsorted(no,yes,'right')).mean()/(2*len(no)))


def scores(y,p):
    q=np.clip(p,1e-10,1-1e-10)
    z=np.column_stack([np.ones(len(y)),np.log(q/(1-q))])
    b=np.array([0.,1.])
    for _ in range(30):
        mu=logistic(z@b)
        step=np.linalg.solve(z.T@((mu*(1-mu))[:,None]*z),z.T@(mu-y))
        b-=step
        if max(abs(step))<1e-9:break
    bins=[]
    for i in np.array_split(np.argsort(p,kind='stable'),5):
        bins.append(dict(n=len(i),events=int(y[i].sum()),predicted=float(p[i].mean()),
                         observed=float(y[i].mean())))
    return dict(auroc=auc(y,p),brier=float(((p-y)**2).mean()),predicted=float(p.mean()),
                observed=float(y.mean()),calibrationIntercept=float(b[0]),
                calibrationSlope=float(b[1]),calibrationQuintiles=bins)


def evaluate(x,y,subject):
    rng=np.random.default_rng(SEED)
    fold=np.full(len(y),-1)
    for value in (0,1):
        ind=rng.permutation(np.flatnonzero(y==value))
        fold[ind]=np.arange(len(ind))%FOLDS
    assert (fold>=0).all()
    preds={k:np.full(len(y),np.nan) for k in SETS}
    null=np.full(len(y),np.nan)
    split=[]
    for f in range(FOLDS):
        test=fold==f
        train=~test
        assert not set(subject[train]).intersection(subject[test])
        null[test]=y[train].mean()
        split.append({'n':int(test.sum()),'events':int(y[test].sum())})
        for k,features in SETS.items():
            model=fit(x.loc[train,features],y[train])
            preds[k][test]=predict(model,x.loc[test,features])
    assert all(np.isfinite(a).all() for a in preds.values())
    stats={k:scores(y,p) for k,p in preds.items()}
    stats['prevalenceOnly']={'brier':float(np.mean((y-null)**2))}
    # Paired resampling across unique patients with held-out probabilities fixed.
    diff={k:[] for k in ('treatmentMinusBaseline','treatmentMinusDuration')}
    sampled={k:[] for k in SETS}
    for _ in range(B):
        ii=rng.integers(len(y),size=len(y))
        yy=y[ii]
        if not yy.any() or yy.all():continue
        for k,p in preds.items():
            sampled[k].append([auc(yy,p[ii]),float(((yy-p[ii])**2).mean())])
    for k in SETS:
        a,b=np.quantile(sampled[k],[.025,.975],axis=0).T
        stats[k].update(auroc95=a.tolist(),brier95=b.tolist())
    for name,other in zip(diff,['baseline','duration']):
        delta=np.asarray(sampled['treatment'])-np.asarray(sampled[other])
        a,b=np.quantile(delta,[.025,.975],axis=0).T
        diff[name]=dict(auroc=stats['treatment']['auroc']-stats[other]['auroc'],
                        brier=stats['treatment']['brier']-stats[other]['brier'],
                        auroc95=a.tolist(),brier95=b.tolist())
    return stats,diff,split


def examples(models):
    # Hand-authored profiles. Values are not drawn from rows in the dataset.
    cases=[
       dict(label='Fictional surgery A',age=45,male=0,hypertension=0,diabetes=0,emergency=0,
            asa=1,creatinine=.7,hoursFromBaseline=24,anesthesiaHours=2,
            drugs=['propofol_bolus','rocuronium']),
       dict(label='Fictional surgery B',age=72,male=1,hypertension=1,diabetes=1,emergency=1,
            asa=3,creatinine=1.2,hoursFromBaseline=18,anesthesiaHours=4,
            drugs=['rocuronium','ephedrine','phenylephrine'])]
    for c in cases:
        x=dict(age_years=c['age'],male=c['male'],hypertension=c['hypertension'],
               diabetes=c['diabetes'],emergency=c['emergency'],asa_3_or_4=int(c['asa']>=3),
               asa_missing=0,log_creatinine=np.log(c['creatinine']),
               hours_from_baseline=c['hoursFromBaseline'],log_anesthesia_hours=np.log(c['anesthesiaHours']))
        x.update({k:int(k in c['drugs']) for k in DRUGS})
        c['probabilities']={k:float(predict(model,pd.DataFrame([x]))[0]) for k,model in models.items()}
    return cases


def run():
    x,y,subjects,flow,audit=cohort()
    stats,diff,folds=evaluate(x,y,subjects)
    models={k:fit(x[cols],y) for k,cols in SETS.items()}
    return dict(source='VitalDB',url='https://api.vitaldb.net/',license='CC BY 4.0',
      attribution='VitalDB, Seoul National University Hospital, Lee et al. (2022). Filtered and modelled.',
      sourceSHA256=SOURCE,licenseUrl='https://creativecommons.org/licenses/by/4.0/',
      endpoint='Measured creatinine rise 6 to 48 hours after anesthesia ends',
      definition='At least 1.5 times dated pre-anesthesia creatinine, or +0.3 mg/dL with samples at most 48 h apart.',
      population='Adults with one recorded non-transplant surgery, baseline creatinine below 4 mg/dL and paired measurements.',
      limitations='Single center. Selective testing and confounding by indication. No diagnosis, drug attribution or treatment ranking.',
      flow=flow,selection=audit,exposures={k:int(x[k].sum()) for k in DRUGS},
      validation=dict(folds=folds,seed=SEED,bootstrap=B,ridge=PENALTY,subjectOverlap=0),
      performance=stats,differences=diff,models=models,examples=examples(models))


if __name__=='__main__':
    result=run()
    dest=ROOT/'vital.json'
    dest.write_text(json.dumps(result,indent=2,allow_nan=False)+'\n',encoding='utf-8')
    print(result['flow'],result['selection'],result['exposures'])
    for k in SETS:
        print(k,{a:b for a,b in result['performance'][k].items() if a!='calibrationQuintiles'})
    print(result['differences'],result['examples'])
