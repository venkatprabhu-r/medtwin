"""Exploratory, historical 24-hour landmark check. No participant rows are exported."""
from pathlib import Path
from urllib.request import urlopen
import argparse
import hashlib
import json
import math
import statistics as stats

HERE = Path(__file__).resolve().parent
DATA = 'https://raw.githubusercontent.com/nlmixr2/nlmixr2data/f2cfb01ade88d4d30e66f56b19efce2a2c6e26bd/data/warfarin.rda'
HASH = '331274f96ee87506c4360c7642f1d625735b6ebd14e5e1b2df5fece355438a51'
KA, HALF = 1.505501, 40

def ratio(t):
    # Taking the ratio cancels the unknown amplitude. No concentrations after
    # the 24 h landmark are used as inputs.
    if t not in (36,48):
        raise ValueError("Expected the 36 h or 48 h follow-up")
    k=math.log(2)/HALF
    def f(h):
        return math.exp(-k*h)-math.exp(-KA*h)
    return f(t)/f(24)

def evaluate(path):
    import pyreadr
    if hashlib.sha256(path.read_bytes()).hexdigest()!=HASH:
        raise ValueError('Unexpected input version')
    frame=pyreadr.read_r(str(path))['warfarin']
    if frame.shape!=(515,9):
        raise ValueError('Unexpected archive layout')
    doses=frame[(frame.dvid=='cp')&(frame.evid==1)]
    if not (len(doses)==doses.id.nunique()==32 and (doses.amt>0).all() and (doses.time==0).all()):
        raise ValueError("Expected one positive dose event at baseline for each ID")
    obs=frame[(frame.dvid=='cp')&(frame.evid==0)&frame.time.isin([24,36,48])]
    by_time=obs.pivot(index='id',columns='time',values='dv')
    if set(by_time.index)!=set(doses.id) or by_time.shape!=(32,3) or not all(math.isfinite(v) and v>0 for v in obs.dv):
        raise ValueError('Incomplete or implausible landmark data')
    errors=[]
    last=[]
    for early,v36,v48 in by_time[[24,36,48]].itertuples(index=False,name=None):
        for h,observed in ((36,v36),(48,v48)):
            errors.append(early*ratio(h)-observed)
            last.append(early-observed)
    return dict(source='nlmixr2data warfarin',profiles=len(by_time),samples=len(errors),units='mg/L',
                landmarkHours=24,horizons=[36,48],ka=KA,referenceHalfLifeHours=HALF,
                mae=round(stats.mean(map(abs,errors)),4),bias=round(stats.mean(errors),4),
                lastValue=round(stats.mean(map(abs,last)),4),over=sum(e>0 for e in errors))

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--data',type=Path,default=HERE/'data'/'warfarin.rda')
    parser.add_argument('--download',action='store_true')
    parser.add_argument('--write',action='store_true')
    args=parser.parse_args()
    if args.download and not args.data.exists():
        raw=urlopen(DATA,timeout=45).read()
        if hashlib.sha256(raw).hexdigest()!=HASH:
            raise ValueError('Unexpected file digest')
        args.data.parent.mkdir(parents=True,exist_ok=True)
        args.data.write_bytes(raw)
    result=evaluate(args.data)
    output=HERE/'warfarin-landmark.json'
    if args.write:
        output.write_bytes((json.dumps(result,indent=2)+'\n').encode('utf8'))
    else:
        assert json.loads(output.read_text('utf8'))==result
    print(result)
