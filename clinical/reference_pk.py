"""Retrospective early-scaled reference PK comparison. No dosing or individual model output."""
import argparse
import csv
import hashlib
import io
import json
import math
import statistics as stats
from pathlib import Path
from urllib.request import urlopen

BASE = Path(__file__).resolve().parent
OSP = 'https://raw.githubusercontent.com/Open-Systems-Pharmacology/Database-for-observed-data/b171d65ad97ad9eb5e60cdc1a48d550b3c3f9947/ObsDataPK_OSP.xlsx'
API = 'https://raw.githubusercontent.com/matthiaskoenig/apixaban-model/e88cafd8408f603653bddf1ca7c088acaa3a176b/simulations/Frost2013/datasets/Frost2013_apixaban_'
HASHES = {
    'Database-for-observed-data-ObsDataPK_OSP.xlsx':'e77e3c99c059f97ea45785508f7b0cbb52382306b8257737c9cd1ac83d83e86b',
    'apixaban_D10.tsv':'fdd9a36660dbddd5119c45c9941b28af54d1438a079e092dabee068c409daa8e',
    'apixaban_D2_5.tsv':'a9517cb93510326206b202de4bfa7d213d01647d59759b9efbe92b76d82eaa4b',
    'apixaban_D5.tsv':'f0d9efe99ca9f9ad3c65497ddbe0b76341043c745e38357e74dea9ea7e6ed90b',
    'apixaban_fasted.tsv':'b82720d7620a2241c9b06f78746d69cac316fb778779472047604f296d827644'
}
PARAMETERS = {'apixaban': (0.813468,12), 'dabigatran': (4.485669,13)}

def file_bytes(name, folder, download):
    f=folder/name
    if not f.exists() and download:
        url=OSP if name.endswith('.xlsx') else API+name.split('_',1)[1]
        with urlopen(url,timeout=60) as r:
            data=r.read()
        if hashlib.sha256(data).hexdigest()!=HASHES[name]:
            raise ValueError('Unexpected source file')
        folder.mkdir(exist_ok=True,parents=True)
        f.write_bytes(data)
    b=f.read_bytes()
    if hashlib.sha256(b).hexdigest()!=HASHES[name]:
        raise ValueError('Source digest mismatch')
    return b

def profiles(folder,download):
    import openpyxl
    book=openpyxl.load_workbook(io.BytesIO(file_bytes(next(iter(HASHES)),folder,download)),read_only=True,data_only=True)
    control=range(16219,16228)
    data={i:[] for i in [*control,16269]}
    for row in book['PK-Profiles'].values:
        key=row[0]
        if key not in data:
            continue
        assert row[4:6]==('Dabigatran','Plasma') and row[7]=='h'
        assert row[9] in ('\u00b5g/L','ng/mL')  # 1 microgram/litre = 1 ng/mL
        if key in control:
            assert row[1]=='Delavenne 2013' and 'control' in row[3] and row[10]=='individual'
        else:
            assert row[1]=='Bouhajib 2019' and row[10]=='Arith. mean'
        data[key].append((float(row[6]),float(row[8])))
    book.close()
    apix=[]
    for key in ['D2_5','D5','D10','fasted']:
        b=file_bytes('apixaban_'+key+'.tsv',folder,download)
        rows=list(csv.DictReader(io.StringIO(b.decode('utf-8-sig')),delimiter='\t'))
        assert all(r['mean_unit']=='mole/meter^3' and r['time_unit']=='hr' and r['substance']=='apixaban' and r['tissue']=='plasma' and r['calculation_type']=='sample mean' for r in rows)
        apix.append([(float(r['time']),float(r['mean'])*459500) for r in rows])
    return [('Delavenne 2013','dabigatran','individual traces',[data[i] for i in control]),
            ('Bouhajib 2019','dabigatran','group mean',[data[16269]]),
            ('Frost 2013','apixaban','group means',apix)]

def curve(drug,t):
    ka,half=PARAMETERS[drug]
    ke=math.log(2)/half
    return ka/(ka-ke)*(math.exp(-ke*t)-math.exp(-ka*t))

def forecast(drug,early,times):
    if not early or any(t<=0 or t>4 or v<0 for t,v in early) or any(t<=4 or t>48 for t in times):
        raise ValueError('Use only positive hours through hour 4 for calibration and later times through 48 for assessment')
    values=[curve(drug,t) for t,v in early]
    scale=sum(v*b for (_,v),b in zip(early,values))/sum(b*b for b in values)
    return [scale*curve(drug,t) for t in times]

def compare(drug,rows):
    assert all(math.isfinite(t) and math.isfinite(v) and v>=0 for t,v in rows)
    early=sorted((t,v) for t,v in rows if 0<t<=4)
    late=sorted((t,v) for t,v in rows if 4<t<=48)
    assert len(early)>=3 and early[-1][0]==4 and len(late)>=3
    predicted=forecast(drug,early,[t for t,v in late])
    errors=[pred-v for pred,(_,v) in zip(predicted,late)]
    decay=stats.mean(abs(early[-1][1]*2**(-(t-4)/PARAMETERS[drug][1])-v) for t,v in late)
    return dict(samples=len(late),decay=decay,over=sum(e>0 for e in errors),mae=stats.mean(map(abs,errors)),bias=stats.mean(errors),
                lastValue=stats.mean(abs(early[-1][1]-v) for _,v in late))

def aggregate(folder,download):
    output=[]
    for source,drug,level,series in profiles(folder,download):
        metrics=[compare(drug,points) for points in series]
        output.append(dict(source=source,drug=drug,level=level,profiles=len(metrics),
                     samples=sum(m['samples'] for m in metrics),over=sum(m['over'] for m in metrics),
                     **{k:round(stats.mean(m[k] for m in metrics),4) for k in ('mae','bias','lastValue','decay')}))
    return {'purpose':'Exploratory early-scaled shape check on published profiles. Not a clinical validation.',
            'units':'ng/mL','cutoffHours':4,'lastHours':48,'references':PARAMETERS,'results':output}

if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--data',type=Path,default=BASE/'data'/'reference-pk')
    cli.add_argument('--download',action='store_true')
    cli.add_argument('--write',action='store_true')
    opts=cli.parse_args()
    result=json.dumps(aggregate(opts.data,opts.download),indent=2)+'\n'
    out=BASE/'reference-pk.json'
    if opts.write:
        out.write_text(result,encoding='utf8')
    elif json.loads(result)!=json.loads(out.read_text('utf8')):
        raise ValueError('Aggregate output differs from release')
    print(result)
