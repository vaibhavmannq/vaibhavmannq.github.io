"""Scanned surfaces for the world (s44, world audit item 2; D70: the AAA bar). CC0 texture sets from Poly Haven
(https://polyhaven.com, CC0: free to use, no attribution needed), packed for the browser:

  public/world/surfaces/<name>_a.webp   albedo, sRGB
  public/world/surfaces/<name>_n.webp   RGBA: R,G the tangent-space normal's x,y (OpenGL), B roughness, A ambient occlusion

Downloads go to .superpowers/w100/s44/tex/dl (local, not in git). Run: python tools/world/prep_surfaces.py [size]
(size default 2048).
"""
import os
import sys
import urllib.request
import json
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
DL = os.path.join(ROOT, '.superpowers', 'w100', 's44', 'tex', 'dl')
OUT = os.path.join(ROOT, 'public', 'world', 'surfaces')

# our name: Poly Haven id
SETS = {
    'rock': 'lichen_rock',  # sea rock: dark, lichen, pits
    'strata': 'cliff_side',  # layered cliff faces (greyed in the shader to our stone)
    'moss': 'rocky_terrain_02',  # moss over rock: tops and north faces
    'sand': 'coast_sand_01',  # beach sand with grit
    'shingle': 'river_small_rocks',  # the tide line's stones
    'turf': 'sparse_grass',  # ground under the grass
    'soil': 'forrest_ground_01',  # bare soil, paths
}


UA = {'User-Agent': 'world-tools/1.0'}


def get(url: str):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA))


def fetch(pid: str, kind: str) -> str:
    os.makedirs(DL, exist_ok=True)
    path = os.path.join(DL, f'{pid}_{kind}_2k.jpg')
    if os.path.exists(path):
        return path
    files = json.load(get(f'https://api.polyhaven.com/files/{pid}'))
    url = files[kind]['2k']['jpg']['url']
    with open(path, 'wb') as f:
        f.write(get(url).read())
    return path


def main() -> None:
    size = int(sys.argv[1]) if len(sys.argv) > 1 else 2048
    os.makedirs(OUT, exist_ok=True)
    for name, pid in SETS.items():
        diff = Image.open(fetch(pid, 'Diffuse')).convert('RGB').resize((size, size), Image.LANCZOS)
        diff.save(os.path.join(OUT, f'{name}_a.webp'), quality=88, method=6)
        nor = Image.open(fetch(pid, 'nor_gl')).convert('RGB').resize((size, size), Image.LANCZOS)
        arm = Image.open(fetch(pid, 'arm')).convert('RGB').resize((size, size), Image.LANCZOS)
        r, g, _ = nor.split()
        ao, rough, _ = arm.split()
        Image.merge('RGBA', (r, g, rough, ao)).save(os.path.join(OUT, f'{name}_n.webp'), lossless=False, quality=92,
                                                    method=6, exact=True)
        print(name, pid, os.path.getsize(os.path.join(OUT, f'{name}_a.webp')) // 1024, 'kB +',
              os.path.getsize(os.path.join(OUT, f'{name}_n.webp')) // 1024, 'kB')


if __name__ == '__main__':
    main()
