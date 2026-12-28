"""openFDA report-level classifiers for MedTwin. See faers.md for interpretation.

No individual forecasts, model coefficients or report rows are exported.
Classification target = a selected term appears somewhere in a submitted
report. Unreported adverse events and unexposed people are unobservable.
"""
import gzip
import hashlib
import json
import os
import re
from collections import Counter
from pathlib import Path
from datetime import datetime

for key in ('OPENBLAS_NUM_THREADS','MKL_NUM_THREADS','OMP_NUM_THREADS'):
    os.environ[key] = '1'
import numpy as np

ROOT = Path(__file__).resolve().parent
DIR = ROOT / "data" / "faers"
TARGET = {
    'apixaban': re.compile(r'\b(?:APIXABAN|ELIQUIS)\b'),
    'warfarin': re.compile(r'\b(?:WARFARIN|COUMADIN|JANTOVEN)\b'),
    'dabigatran': re.compile(r'\b(?:DABIGATRAN|PRADAXA)\b'),
}
CO = (
    re.compile(r'\b(?:ASPIRIN|ACETYLSALICYLIC ACID)\b'),
    re.compile(r'\b(?:IBUPROFEN|NAPROXEN|DICLOFENAC|CELECOXIB|MELOXICAM|KETOROLAC)\b'),
    re.compile(r'\b(?:CLOPIDOGREL|TICAGRELOR|PRASUGREL)\b'),
)
EVENTS = {
    'gi': ('Gastrointestinal bleeding', {
        'GASTROINTESTINAL HAEMORRHAGE','UPPER GASTROINTESTINAL HAEMORRHAGE',
        'LOWER GASTROINTESTINAL HAEMORRHAGE','GASTRIC HAEMORRHAGE',
        'INTESTINAL HAEMORRHAGE','RECTAL HAEMORRHAGE',
        'GASTRIC ULCER HAEMORRHAGE','DUODENAL ULCER HAEMORRHAGE',
        'GASTROINTESTINAL ULCER HAEMORRHAGE',
    }),
    'intracranial': ('Intracranial bleeding', {
        'INTRACRANIAL HAEMORRHAGE','CEREBRAL HAEMORRHAGE',
        'SUBARACHNOID HAEMORRHAGE','SUBDURAL HAEMATOMA','SUBDURAL HAEMORRHAGE',
        'HAEMORRHAGIC STROKE','INTRAVENTRICULAR HAEMORRHAGE',
        'INTRACEREBRAL HAEMORRHAGE',
    }),
    'aki': ('Acute kidney injury', {'ACUTE KIDNEY INJURY'}),
}
INDICATIONS = {
    'af': {'ATRIAL FIBRILLATION','ATRIAL FLUTTER','PAROXYSMAL ATRIAL FIBRILLATION'},
    'vte': {'DEEP VEIN THROMBOSIS','PULMONARY EMBOLISM','VENOUS THROMBOEMBOLISM',
            'VENOUS THROMBOSIS','VENOUS THROMBOSIS LIMB'},
}
FEATURES = [
    'age decades from 65, clipped to 0–100 years', 'age missing',
    'sex female', 'sex unknown', 'apixaban', 'dabigatran',
    'AF/flutter indication', 'VTE indication', 'indication missing or unspecified',
    'log of total drug entries, capped at 40', 'aspirin listed',
    'selected NSAID listed', 'selected other antiplatelet listed',
]
UNSPECIFIED = {'','PRODUCT USED FOR UNKNOWN INDICATION','UNKNOWN','NOT REPORTED','NOT OTHERWISE SPECIFIED'}

def string(v):
    return '' if v is None else str(v).strip()

def norm(v):
    return ' '.join(string(v).upper().split())

def valid_date(value):
    d = string(value)
    if not re.fullmatch(r'\d{8}',d):
        return ''
    try:
        datetime.strptime(d,'%Y%m%d')
    except ValueError:
        return ''
    return d

def drug_text(d):
    fields = [d.get('medicinalproduct')]
    label = d.get('openfda') or {}
    for key in ('generic_name','substance_name','brand_name'):
        values = label.get(key) or []
        fields.extend(values if isinstance(values,list) else [values])
    return norm(' '.join(string(x) for x in fields if x))

def age_years(p):
    # ICH E2B units. Do not assume years when the unit is absent.
    unit = string(p.get('patientonsetageunit'))
    factor = {'800':10,'801':1,'802':1/12,'803':7/365.25,
              '804':1/365.25,'805':1/8766}.get(unit)
    if factor is None:
        return None
    try:
        age = float(p.get('patientonsetage'))*factor
    except (ValueError,TypeError):
        return None
    return age if 0 <= age <= 120 else None

def extract(r):
    first = valid_date(r.get('receivedate'))
    latest = valid_date(r.get('receiptdate'))
    if not first or first[:4] not in ('2024','2025') or not latest or latest < first:
        return 'invalidDates', None
    if latest[:4] != first[:4]:
        return 'laterYearUpdate', None
    p = r.get('patient') or {}
    drugs = p.get('drug') or []
    if not drugs:
        return 'noDrugEntries', None
    matched = set()
    indications = set()
    all_names = []
    for d in drugs:
        name = drug_text(d)
        all_names.append(name)
        if string(d.get('drugcharacterization')) != '1':
            continue
        found = {k for k,v in TARGET.items() if v.search(name)}
        if found:
            matched.update(found)
            indications.add(norm(d.get('drugindication')))
    if not matched:
        return 'noSuspectedTarget', None
    if len(matched) > 1:
        return 'multipleSuspectedTargets', None
    target, = matched
    reaction = {norm(v.get('reactionmeddrapt')).replace('HEMORRH','HAEMORRH')
                .replace('HEMATOMA','HAEMATOMA') for v in p.get('reaction',[])}
    reaction.discard('')
    if not reaction:
        return 'missingReaction', None
    age = age_years(p)
    sex = string(p.get('patientsex'))
    ind = {k: bool(terms & indications) for k,terms in INDICATIONS.items()}
    ind['unknown'] = not bool(indications - UNSPECIFIED)
    ind['other'] = not any(ind.values())
    co = [any(pattern.search(name) for name in all_names) for pattern in CO]
    features = [
        0.0 if age is None else (min(age,100)-65)/10, age is None,
        sex=='2', sex not in ('1','2'), target=='apixaban', target=='dabigatran',
        ind['af'], ind['vte'], ind['unknown'], np.log(min(len(drugs),40)), *co,
    ]
    labels = [bool(terms & reaction) for _,terms in EVENTS.values()]
    return 'eligible', (first[:4],target,features,labels,ind)

def read_inputs():
    # Keep only one version of each safetyreportid. Reject missing months.
    months = [f'{y}{m:02d}' for y in (2024,2025) for m in range(1,13)]
    versions, sources, flow = {}, [], Counter()
    missing = [m for m in months if not (DIR/f'open-{m}.json.gz').exists()]
    if missing:
        raise RuntimeError('Missing data months: '+', '.join(missing))
    for m in months:
        f = DIR/f'open-{m}.json.gz'
        with gzip.open(f,'rt',encoding='utf8') as gz:
            obj = json.load(gz)
        items = obj['results']
        if 'receivedate:['+m+'01 TO ' not in obj['search']:
            raise ValueError('Unexpected query in '+f.name)
        if not isinstance(items,list) or not items or len(items) != obj['total']:
            raise ValueError('Invalid or empty results in '+f.name)
        digest = hashlib.sha256(f.read_bytes()).hexdigest()
        sources.append({'month':m,'rows':len(items),'sha256':digest,'updated':obj['updated'],'query':obj['search']})
        for r in items:
            flow['raw'] += 1
            rid = string(r.get('safetyreportid'))
            if not rid:
                flow['missingId'] += 1
                continue
            if string(r.get('receivedate'))[:6] != m:
                raise ValueError('Month mismatch, '+m)
            version = string(r.get('safetyreportversion'))
            if not version.isdigit():
                flow['missingVersion'] += 1
                continue
            rk = (int(version),string(r.get('receiptdate')))
            if rid in versions:
                flow['duplicateRows'] += 1
                if rk <= versions[rid][0]:
                    continue
            versions[rid] = (rk,extract(r))
        print(m,len(items),flush=True)
    if len({v['updated'] for v in sources}) != 1:
        raise ValueError('The input files correspond to multiple openFDA snapshots.')
    manifest = DIR/'manifest.json'
    if manifest.exists():
        stored = json.loads(manifest.read_text(encoding='utf8'))
        proj = [{'month':s['month'],'total':s['rows'],'sha256':s['sha256'],
                 'updated':s['updated']} for s in sources]
        if stored!=proj:
            raise ValueError('The local manifest does not match the input files.')
    flow['unique'] = len(versions)
    groups = {'2024': [], '2025': []}
    for _,(reason,case) in versions.values():
        flow[reason] += 1
        if case is not None:
            groups[case[0]].append(case)
    flow['train'],flow['test'] = len(groups['2024']),len(groups['2025'])
    if not flow['train'] or not flow['test']:
        raise ValueError('Empty analysis cohort')
    assert flow['raw']==flow['missingId']+flow['missingVersion']+flow['duplicateRows']+flow['unique']
    return groups, flow, sources

def hist(cases):
    suspected = Counter(v[1] for v in cases)
    ind = {key:sum(v[4][key] for v in cases) for key in ('af','vte','unknown','other')}
    missing = {'age':sum(v[2][1] for v in cases),'sex':sum(v[2][3] for v in cases)}
    return {k:suspected[k] for k in TARGET},ind,missing

def arrays(cases):
    X = np.asarray([v[2] for v in cases], dtype=float)
    y = np.asarray([v[3] for v in cases], dtype=float)
    assert X.shape[1] == len(FEATURES)
    return np.column_stack((np.ones(len(cases)),X)),y

def logit_predict(train,y,test):
    """Ridge logistic regression with fixed L2=1, no intercept penalty."""
    penalty = np.eye(train.shape[1])
    penalty[0,0] = 0
    b = np.zeros(train.shape[1])
    b[0] = np.log(y.mean()/(1-y.mean()))
    def loss(v):
        x = train @ v
        return (np.logaddexp(0,x)-y*x).sum() + 0.5*v@penalty@v
    def sigmoid(s):
        return 1/(1+np.exp(-np.clip(s,-35,35)))
    for it in range(80):
        p = sigmoid(train@b)
        grad = train.T@(p-y)+penalty@b
        hessian = train.T@((p*(1-p))[:,None]*train)+penalty
        delta = np.linalg.solve(hessian,grad)
        if np.max(np.abs(delta))<1e-9:
            break
        before = loss(b)
        step = 1.0
        while step>1e-8 and loss(b-step*delta)>before+1e-10:
            step *= 0.5
        b -= step*delta
    else:
        raise RuntimeError('Ridge logistic fit did not converge')
    return sigmoid(test@b)

def scores(y,p):
    """Count ties as half wins for ROC and group tied AP thresholds."""
    order = np.argsort(-p,kind='stable')
    end = np.flatnonzero(np.r_[np.diff(p[order])!=0,True])
    tp = np.cumsum(y[order])[end]
    fp = end+1-tp
    more_p = np.diff(np.r_[0,tp])
    auc = np.sum(more_p*(fp[-1]-fp+0.5*np.diff(np.r_[0,fp])))/(tp[-1]*fp[-1])
    ap = np.sum(more_p*tp/(end+1))/tp[-1]
    return {'auc':float(auc),'ap':float(ap),'brier':float(np.mean((y-p)**2))}

def bootstrap(y,p,baseline,seed):
    """Conditional 95% intervals for AUROC and paired Brier difference.
    Fixed coefficients, ordinary report resampling, 1000 bootstrap replicates.
    """
    order = np.argsort(-p,kind='stable')
    end = np.flatnonzero(np.r_[np.diff(p[order])!=0,True])
    group = np.cumsum(np.r_[0,np.diff(p[order])!=0])
    y = y[order]
    db = (y-p[order])**2 - (y-baseline)**2
    rng = np.random.default_rng(seed)
    out=[]
    cat = group*2 + y.astype(int)
    for _ in range(1000):
        draw = rng.integers(0,len(y),size=len(y))
        counts = np.bincount(cat[draw],minlength=2*len(end)).reshape(-1,2)
        neg,pos = counts[:,0],counts[:,1]
        if min(pos.sum(),neg.sum()) == 0:
            continue
        nbelow = neg.sum() - np.cumsum(neg)
        auc = pos@(nbelow + 0.5*neg)/(pos.sum()*neg.sum())
        out.append((auc,db[draw].mean()))
    interval = np.quantile(out,[.025,.975],axis=0)
    return {'aucCI':interval[:,0].tolist(),'deltaBrierCI':interval[:,1].tolist()}

def check_methods():
    # Tiny artificial fixtures for data handling, ties and discrimination.
    y = np.array([1.,1.,0.,0.])
    assert scores(y,y) == {'auc':1.,'ap':1.,'brier':0.}
    assert scores(y,np.full(4,.5)) == {'auc':.5,'ap':.5,'brier':.25}
    ties = scores(y,np.array([.9,.9,.9,.2]))
    assert ties['auc']==.75 and abs(ties['ap']-2/3)<1e-12
    assert age_years({'patientonsetage':240,'patientonsetageunit':802})==20
    assert age_years({'patientonsetage':'55'}) is None
    sample = {'receivedate':'20240201','receiptdate':'20240301',
              'patient':{'drug':[{'drugcharacterization':'1','medicinalproduct':'PRADAXA',
                                  'drugindication':'ATRIAL FIBRILLATION'},
                                 {'drugcharacterization':'2','medicinalproduct':'ELIQUIS'}],
                         'reaction':[{'reactionmeddrapt':'Gastrointestinal hemorrhage'},
                                     {'reactionmeddrapt':'Acute kidney injury'}]}}
    reason,case = extract(sample)
    assert reason=='eligible' and case[1]=='dabigatran' and case[4]['af']
    assert case[3]==[True,False,True]
    assert extract(dict(sample,receiptdate='20250101'))[0]=='laterYearUpdate'
    sample['patient']['drug'][1]['drugcharacterization']=1
    assert extract(sample)[0]=='multipleSuspectedTargets'
    sample['patient']['drug'][0]['medicinalproduct']='APIXABAN'
    assert extract(sample)[0]=='eligible'
    sample['patient']['reaction']=[]
    assert extract(sample)[0]=='missingReaction'

def run():
    check_methods()
    groups,flow,sources = read_inputs()
    assert flow['eligible']==flow['train']+flow['test']
    assert flow['unique']==sum(flow[k] for k in ('invalidDates','laterYearUpdate',
      'noDrugEntries','noSuspectedTarget','multipleSuspectedTargets','missingReaction','eligible'))
    train,train_y = arrays(groups['2024'])
    test,test_y = arrays(groups['2025'])
    results = []
    for j,(key,(label,terms)) in enumerate(EVENTS.items()):
        y,z = train_y[:,j],test_y[:,j]
        row = {'id':key,'label':label,'trainN':len(y),'trainPos':int(y.sum()),
               'testN':len(z),'testPos':int(z.sum()),'terms':sorted(terms)}
        if min(y.sum(),len(y)-y.sum())<30 or min(z.sum(),len(z)-z.sum())<10:
            row.update({k:None for k in ('auc','ap','brier','baseAp','baseBrier','baseAuc','drugAuc','drugBrier')})
            row['status'] = 'withheld for low counts'
        else:
            baseline = scores(z,np.repeat(y.mean(),len(z)))
            drug_only = scores(z,logit_predict(train[:,[0,5,6]],y,test[:,[0,5,6]]))
            pred = logit_predict(train,y,test)
            score = scores(z,pred)
            row.update(bootstrap(z,pred,y.mean(),87132+j))
            row.update(score,baseAp=baseline['ap'],baseAuc=baseline['auc'],baseBrier=baseline['brier'],
                       drugAuc=drug_only['auc'],drugBrier=drug_only['brier'],
                       deltaBrier=score['brier']-baseline['brier'],status='evaluated')
        results.append(row)
        print(label,{k:row[k] for k in ['trainPos','testPos','auc','ap','baseAp','brier','baseBrier','drugAuc']})
    def zeroes():
        return {k:0 for k in ('raw','missingId','missingVersion','duplicateRows','unique','invalidDates',
          'laterYearUpdate','noDrugEntries','noSuspectedTarget','multipleSuspectedTargets','missingReaction',
          'eligible','train','test')}
    counts,indications,missing = {},{},{}
    for group,items in groups.items():
        counts[group],indications[group],missing[group]=hist(items)
    report = {
        'name':'FDA adverse event report classification',
        'source':'https://open.fda.gov/apis/drug/event/',
        'limits':'https://www.fda.gov/drugs/cder-conversations/understanding-cders-postmarket-safety-surveillance-programs-and-public-data',
        'unit':'Submitted safety report, not a unique patient or prescription',
        'task':'Classify whether a submitted report mentions the selected reaction terms.',
        'flow':zeroes()|dict(flow),'mentions':counts,'indications':indications,
        'missing':missing,'outcomes':results,'sources':sources,'features':FEATURES,
        'notes':[
            'Trained on 2024 reports and evaluated in 2025 reports. Follow-ups recorded in a later year are excluded.',
            'The reports name exactly one of the three target active drugs as suspect. Other suspect drugs may be present.',
            'These labels reflect reaction text in submitted reports. Unreported events and people without reports are absent.',
            'No incidence, causality, individual outcome or comparative safety can be inferred. Outputs have no role in treatment selection.',
        ],
    }
    print(report['flow'],counts,indications,missing)
    (ROOT/'faers.json').write_text(json.dumps(report,indent=2,allow_nan=False)+'\n',encoding='utf8')
if __name__=='__main__':
    run()
