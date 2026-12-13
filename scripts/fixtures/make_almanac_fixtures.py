"""Make reference almanac values for the unit tests (CEL-20).

Independent reference: PyEphem (libastro: VSOP87 planets, ELP 2000-82 Moon).
Install with `pip install ephem`. Run from the repository root:
    python scripts/fixtures/make_almanac_fixtures.py > src/core/celestial/fixtures/almanac-reference.json
Star positions and proper motions are the same catalog values that the app
uses (src/core/celestial/stars.ts). So the star test checks the reduction
from the catalog to the apparent place of date.
"""
import json
import math
import re
import sys
from pathlib import Path

import ephem

stars_ts = Path('src/core/celestial/stars.ts').read_text()
rows = re.findall(r'\[(\d+), "([^"]+)", (\d+), ([-\d.]+), ([-\d.]+), ([-\d.]+), ([-\d.]+), ([-\d.]+)\]', stars_ts)


def make_star(r):
    s = ephem.FixedBody()
    s._ra = math.radians(float(r[3]) * 15)
    s._dec = math.radians(float(r[4]))
    s._epoch = ephem.J2000
    # PyEphem wants proper motion in milliarcseconds per year, RA already times cos(dec).
    s._pmra = float(r[5])
    s._pmdec = float(r[6])
    return s


stars = {r[1]: make_star(r) for r in rows}
bodies = {
    'sun': ephem.Sun,
    'moon': ephem.Moon,
    'venus': ephem.Venus,
    'mars': ephem.Mars,
    'jupiter': ephem.Jupiter,
    'saturn': ephem.Saturn,
}

dates = [
    (2000, 1, 1, 12, 0), (2004, 6, 21, 3, 30), (2009, 11, 5, 18, 45), (2013, 3, 20, 7, 15),
    (2016, 8, 1, 22, 0), (2019, 12, 31, 23, 59), (2021, 7, 4, 16, 20), (2024, 2, 29, 0, 0),
    (2026, 12, 13, 21, 0), (2030, 5, 17, 9, 10), (2037, 10, 1, 13, 33), (2045, 1, 15, 5, 5),
]
star_names = ['Sirius', 'Polaris', 'Arcturus', 'Vega', 'Canopus', 'Rigil Kent.', 'Acrux', 'Kochab', 'Fomalhaut', 'Betelgeuse']

out = []
for y, mo, d, h, mi in dates:
    date = ephem.Date(f'{y}/{mo}/{d} {h}:{mi}:00')
    greenwich = ephem.Observer()
    greenwich.lon = '0'
    greenwich.lat = '0'
    greenwich.elevation = 0
    greenwich.date = date
    greenwich.pressure = 0
    gast = math.degrees(greenwich.sidereal_time())
    iso = f'{y:04d}-{mo:02d}-{d:02d}T{h:02d}:{mi:02d}:00Z'
    items = [(k, v()) for k, v in bodies.items()] + [(f'star:{n}', stars[n]) for n in star_names]
    for name, b in items:
        b.compute(date, epoch=date)
        gha = (gast - math.degrees(b.g_ra)) % 360
        out.append({'date': iso, 'body': name, 'gha': round(gha, 6), 'dec': round(math.degrees(b.g_dec), 6)})
json.dump({'source': f'PyEphem {ephem.__version__}', 'values': out}, sys.stdout, indent=1)
