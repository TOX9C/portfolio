"""Download the recordings used, from two CC0 libraries, at fixed commits."""
import json
import re
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

LIBRARIES = {
    'vcsl': ('sgossner/VCSL', 'c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e'),
    'vsco': ('sgossner/VSCO-2-CE', '440300901dfe9275fd84e0b7763af1f8443ae62e'),
}
WANTED = {
    'marimba': ('vcsl', r'/Marimba/.*_(soft|med)_'),
    'vibes': ('vcsl', r'Vibraphone/Soft Mallets/.*_v[12]_'),
    'chime': ('vcsl', r'Hand Chimes/'),
    'glock': ('vcsl', r'/Glockenspiel/glock_(soft|medium)'),
    'piano': ('vcsl', r'Steinway B/Sus/.*_(A#|C|D|E|F#|G#)[2345]_vl[23]_rr1'),
    'kalimba': ('vcsl', r'Kalimba, Kenya/Mbira6'),
    'bass': ('vsco', r'Solo Contrabass/Pizz/'),
    'harp': ('vsco', r'Strings/Harp/'),
    'vln': ('vsco', r'Violin Section/susVib/.*_v1'),
    'vla': ('vsco', r'Viola Section/susvib/.*_v1'),
    'vc': ('vsco', r'Cello Section/susvib/.*_v1'),
    'vlnp': ('vsco', r'Violin Section/Pizz/.*'),
    'vlap': ('vsco', r'Viola Section/pizz/.*'),
    'vcp': ('vsco', r'Cello Section/pizzT/.*'),
    'shaker': ('vcsl', r'Shaker, Small/'),
    'cajon': ('vcsl', r'/Cajon/'),
    'claves': ('vcsl', r'/Claves/Claves'),
    'wood': ('vcsl', r'/Woodblock/'),
    'claps': ('vcsl', r'/Claps/'),
    'bd': ('vcsl', r'Bass Drum 1/'),
    'frame': ('vcsl', r'Frame Drum/'),
    'slit': ('vcsl', r'Slit Drum/'),
    'ocean': ('vcsl', r'Ocean Drum/'),
    'brake': ('vcsl', r'Brake Drum/.*(Hammer|YarnM|Susp)'),
    'cym': ('vcsl', r'Suspended Cymbal 1/.*(cresc|hit_pp|hit_mp1)'),
    'balafon': ('vcsl', r'Balafon/(Soft|Hard)'),
    'fing': ('vcsl', r'Finger Cymbals/'),
}


def fetch(folder):
    root, jobs = Path(folder), []
    root.mkdir(parents=True, exist_ok=True)
    for library, (repo, commit) in LIBRARIES.items():
        listing = root / f'{library}-{commit[:8]}.json'
        if not listing.exists():
            urllib.request.urlretrieve(f'https://api.github.com/repos/{repo}/git/trees/{commit}?recursive=1', listing)
        for entry in json.loads(listing.read_text())['tree']:
            path = entry['path']
            if entry['type'] != 'blob' or not path.endswith('.wav') or 'Legacy' in path.split('/')[-2]:
                continue
            for name, (source, pattern) in WANTED.items():
                if source == library and re.search(pattern, path):
                    target = root / name / path.split('/')[-1]
                    if not target.exists() or target.stat().st_size != entry['size']:
                        jobs.append((f'https://raw.githubusercontent.com/{repo}/{commit}/{urllib.parse.quote(path)}', target))

    def get(job):
        job[1].parent.mkdir(exist_ok=True)
        urllib.request.urlretrieve(*job)

    print(len(jobs), 'recordings to download')
    with ThreadPoolExecutor(12) as pool:
        list(pool.map(get, jobs))
