"""Fetch public CC BY 4.0 VitalDB clinical and laboratory tables only."""
from pathlib import Path
import hashlib
import gzip
import urllib.request

ROOT = Path(__file__).resolve().parent
DATA = ROOT / 'data'
URL = "https://api.vitaldb.net/"
EXPECTED = {
    'cases':'d74684b4794b5095c32ca607ab5d6b1f8d04f888a607f4fd48470c8ffe885a0b',
    'labs':'c6e84fb397afe8182a7e6cc3aac6b34502d6ac0fadf1abf0ef643cc8bd50ea8b',
}


def fetch(name):
    destination = DATA / ('vital-' + name + '.csv')
    if destination.is_file():
        raw = destination.read_bytes()
    else:
        req = urllib.request.Request(URL + name, headers={'Accept-Encoding': 'gzip'})
        with urllib.request.urlopen(req, timeout=90) as response:
            raw = response.read()
        if raw.startswith(b"\x1f\x8b"):
            raw = gzip.decompress(raw)
    if not b'caseid' in raw[:200].lower():
        raise RuntimeError(name + ' is not the expected clinical CSV.')
    digest = hashlib.sha256(raw).hexdigest()
    if name in EXPECTED and digest != EXPECTED[name]:
        raise RuntimeError('VitalDB release changed. Review before training. SHA256 ' + digest)
    DATA.mkdir(parents=True, exist_ok=True)
    if not destination.exists():
        destination.write_bytes(raw)
    print(name, len(raw), digest)


if __name__ == '__main__':
    for name in ('cases', 'labs'):
        fetch(name)
