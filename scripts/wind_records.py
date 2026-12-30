"""Builds lib/records.ts: the wind and sky at Toronto Pearson every 2 hours from 2014 to 2023.

Source: Environment and Climate Change Canada, hourly climate data for station 6158731 (Toronto Intl A),
from api.weather.gc.ca (Open Government Licence - Canada). Run: python scripts/wind_records.py
A file of earlier answers may be given to work without the network.
"""
import json, sys, urllib.request
from pathlib import Path

YEARS = range(2014, 2024)
URL = ('https://api.weather.gc.ca/collections/climate-hourly/items?f=json&limit=9000&skipGeometry=true'
       '&properties=LOCAL_MONTH,LOCAL_DAY,LOCAL_HOUR,WIND_DIRECTION,WIND_SPEED,WEATHER_ENG_DESC&CLIMATE_IDENTIFIER=6158731&LOCAL_YEAR=')
kept = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else {}

def year(y):
    if f'hourly{y}' in kept: return kept[f'hourly{y}']
    with urllib.request.urlopen(URL + str(y), timeout=120) as r: return [f['properties'] for f in json.load(r)['features']]

def sky(text):
    if any(w in text for w in ('Snow', 'Ice Pellets')) and not text.startswith(('Blowing', 'Drifting')): return 2
    return 1 if any(w in text for w in ('Rain', 'Drizzle')) else 0

out, wind, wet = [], (0, 0), 0
for y in YEARS:
    at = {(r['LOCAL_MONTH'], r['LOCAL_DAY'], r['LOCAL_HOUR']): r for r in year(y)}
    leap = y % 4 == 0
    for m, days in enumerate((31, 29 if leap else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31), 1):
        for d in range(1, days + 1):
            for h in range(24):
                r = at.get((m, d, h), {})
                # the sky is noted every third hour, and a few hours are missing: the last known value stands
                if r.get('WEATHER_ENG_DESC') not in (None, 'NA'): wet = sky(r['WEATHER_ENG_DESC'])
                if r.get('WIND_SPEED') is not None: wind = (r.get('WIND_DIRECTION') or 0, r['WIND_SPEED'])
                if h % 2: continue
                # direction in tens of degrees (0 is calm), speed in steps of 2 km/h, sky: two characters of 90
                n = (min(44, round(wind[1] / 2)) * 37 + wind[0]) * 3 + wet
                out.append(chr(35 + n // 90) + chr(35 + n % 90))
text = ''.join(out).replace('\\', '\u007e')
assert '~' not in ''.join(out)
Path(__file__).parent.parent.joinpath('lib/records.ts').write_text(
    '// Made by scripts/wind_records.py from the hourly records of Environment and Climate Change Canada for Pearson, 2014 to 2023. Do not edit.\n'
    f"export const RECORDS = '{text.replace(chr(39), '}')}'\n", encoding='utf8', newline='\n')
print(len(out), 'periods')
