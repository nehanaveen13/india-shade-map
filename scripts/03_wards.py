"""Roll street shade up to wards.

Reads data/clean/<city>_pieces.csv.gz (one row per ~120 m street piece, written by
02_street_shade.py) and data/<city>_wards.geojson, and writes docs/data/<city>_wards.json:
the ward shapes with, for each ward, its shade for every month and hour, its rank,
and its shadiest and barest named streets.

    python scripts/03_wards.py bengaluru
"""
import csv
import gzip
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import shapely

ROOT = Path(__file__).resolve().parents[1]
MIN_STREET_M = 300      # a named street needs this much length inside a ward to be listed
MIN_WARD_KM = 5         # wards with fewer street km than this are not ranked
SKIP = re.compile(r"underpass|flyover|bridge|tunnel", re.I)   # nobody expects trees over these


def read_pieces(path):
    with gzip.open(path, "rt", newline="") as f:
        rows = list(csv.DictReader(f))
    lng = np.array([float(r["lng"]) for r in rows])
    lat = np.array([float(r["lat"]) for r in rows])
    metres = np.array([float(r["metres"]) for r in rows])
    tree = np.array([float(r["tree"]) for r in rows])
    shade = np.array([[int(r["shade"][i:i + 2], 16) for i in range(0, 72, 2)] for r in rows], float)
    return lng, lat, metres, tree, shade, [r["name"] for r in rows]


def ward_scores(wards, lng, lat, metres, tree, shade, names):
    """Length-weighted shade for each ward. Returns one dict per ward, in the order given."""
    shapes = [shapely.geometry.shape(w["geometry"]) for w in wards]
    index = shapely.STRtree(shapes)
    pts = shapely.points(lng, lat)
    pi, wi = index.query(pts, predicate="within")
    home = np.full(len(lng), -1)
    home[pi] = wi
    out = []
    for k in range(len(wards)):
        mine = np.flatnonzero(home == k)
        m = metres[mine]
        if m.sum() == 0:
            out.append(None)
            continue
        by_name = defaultdict(lambda: [0.0, 0.0])
        noon = shade[mine][:, 1::3].mean(axis=1)
        for i, length, n in zip(mine, m, noon):
            if names[i] and not SKIP.search(names[i]):
                by_name[names[i]][0] += length
                by_name[names[i]][1] += length * n
        streets = sorted(((nm, v[1] / v[0], v[0]) for nm, v in by_name.items() if v[0] >= MIN_STREET_M), key=lambda s: s[1])
        out.append({
            "km": round(m.sum() / 1000, 1),
            "tree": round(float(np.average(tree[mine], weights=m)), 1),
            "shade": [round(float(v), 1) for v in np.average(shade[mine], axis=0, weights=m)],
            "bare": round(100 * float(m[noon < 5].sum() / m.sum())),     # share of street length with almost no noon shade
            "shadiest": [streets[-1][0], round(streets[-1][1])] if streets else None,
            "barest": [streets[0][0], round(streets[0][1])] if streets else None,
        })
    return out


def main(city):
    wards = json.loads((ROOT / "data" / f"{city}_wards.geojson").read_text())["features"]
    scores = ward_scores(wards, *read_pieces(ROOT / "data" / "clean" / f"{city}_pieces.csv.gz"))
    feats = []
    for w, s in zip(wards, scores):
        if s is None:
            continue
        p = w["properties"]
        feats.append({"type": "Feature", "id": p["no"], "geometry": w["geometry"],
                      "properties": {"no": p["no"], "name": p["name"], "seat": p["seat"], "area": p["area"], **s,
                                     "noon": round(float(np.mean(s["shade"][1::3])), 1)}})
    ranked = sorted((f for f in feats if f["properties"]["km"] >= MIN_WARD_KM), key=lambda f: -f["properties"]["noon"])
    for i, f in enumerate(ranked):
        f["properties"]["rank"] = i + 1
    out = {"type": "FeatureCollection", "ranked": len(ranked), "features": feats}
    path = ROOT / "docs" / "data" / f"{city}_wards.json"
    path.write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False))
    top, bottom = ranked[0]["properties"], ranked[-1]["properties"]
    print(f"{len(feats)} wards, {len(ranked)} ranked. Shadiest: {top['name']} ({top['noon']}%). "
          f"Barest: {bottom['name']} ({bottom['noon']}%). {path.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "bengaluru")
