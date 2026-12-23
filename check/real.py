"""Turns the published speed-against-accuracy data into a small table for real.mjs.

Seventeen people judged words, sometimes told to be accurate and sometimes told to be fast
(Wagenmakers, Ratcliff, Gomez and McKoon, 2008; shared in the rtdists package).
Being hurried is a real pressure, and with about 950 answers of each kind the true cost for each person is known.

  pip install rdata pandas && python check/real.py > /tmp/real.csv && node check/real.mjs /tmp/real.csv
"""
import sys, tempfile, urllib.request
import rdata

URL = "https://raw.githubusercontent.com/rtdists/rtdists/master/data/speed_acc.RData"
with tempfile.NamedTemporaryFile(suffix=".RData") as f:
    f.write(urllib.request.urlopen(URL).read()); f.flush()
    d = rdata.read_rda(f.name)["speed_acc"]
d = d[~d["censor"].astype(bool)]
right = (d["stim_cat"].astype(str) == "word") == (d["response"].astype(str) == "word")
hard = d["frequency"].astype(str).str.replace("nw_", "")
print("person,hurried,right,sec,kind")
for p, c, r, t, k in zip(d["id"], d["condition"], right, d["rt"], hard):
    print(f"{p},{int(c == 'speed')},{int(r)},{t:.3f},{k}")
