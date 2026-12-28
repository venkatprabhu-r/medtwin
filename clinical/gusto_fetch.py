"""Fetch the public GUSTO-I teaching extract into ignored data/, verifying its published digest."""
import hashlib
from pathlib import Path
from urllib.request import urlopen

CSV = Path(__file__).resolve().parent / "data" / "GUSTO.csv.gz"
URL = "https://github.com/jszymon/uplift_sklearn_data/releases/download/GUSTO/GUSTO.csv.gz"
# https://libuplift.readthedocs.io/en/latest/_modules/libuplift/datasets/Gusto.html
SHA256 = "0f9ce4c74769ccc110bebe6a1f8beaee255c4b49811d8fea2e6eac0397da8bd9"


def verify(data):
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise ValueError("GUSTO-I extract differs from published checksum.")


def fetch():
    if CSV.exists():
        verify(CSV.read_bytes())
        return
    with urlopen(URL, timeout=50) as resp:
        data = resp.read(16000000)
    verify(data)
    CSV.parent.mkdir(exist_ok=True)
    CSV.write_bytes(data)


if __name__ == "__main__":
    fetch()
    print("Verified GUSTO-I extract.", CSV.stat().st_size, "bytes")
