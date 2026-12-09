"""Score every street piece in a city for tree shade, for every month of the year.

    python scripts/02_street_shade.py bengaluru

Run 01_fetch.py first. For each piece of street (about 120 m) this samples points
every 4 m along both edges and the middle, then for the 15th of every month at
9 am, noon and 4 pm asks: looking towards the sun from here, is there a tree tall
enough to block it? Trees come from Meta and WRI's 1 m canopy height map.

Writes data/clean/<city>_streets.geojsonl (for the map tiles),
docs/data/<city>.json (city summary) and docs/data/<city>_places.json (search).
"""

import csv
import gzip
import json
import sys
from collections import defaultdict
from datetime import date
from math import cos, radians
from pathlib import Path

import numpy as np
import rasterio
import shapely
from rasterio.windows import Window

sys.path.insert(0, str(Path(__file__).parent))
import shade  # noqa: E402
import sun  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
CLEAN = ROOT / "data" / "clean"
SITE = ROOT / "docs" / "data"
CITIES = json.loads((ROOT / "data" / "cities.json").read_text())
MINZOOM = {"trunk": 9, "primary": 9, "secondary": 10, "tertiary": 11}
CLASS_CODE = {"trunk": 0, "primary": 0, "secondary": 1, "tertiary": 2}


def read_canopy(city, bbox):
    """Tree heights for the city box as one array, plus how to turn mercator metres into pixels."""
    w, s, e, n = bbox
    (x0, x1), (y0, y1) = shade.to_mercator([w, e], [s, n])
    tiles = sorted(RAW.glob("canopy_*.tif"))
    if len(tiles) != 1:
        raise SystemExit(f"Expected one canopy tile for {city}, found {len(tiles)}. Mosaicking is not built yet.")
    with rasterio.open(tiles[0]) as ds:
        res = ds.res[0]
        col0 = int((x0 - ds.transform.c) / res)
        row0 = int((ds.transform.f - y1) / res)
        ncol = int((x1 - x0) / res) + 1
        nrow = int((y1 - y0) / res) + 1
        col0, row0 = max(col0, 0), max(row0, 0)
        ncol, nrow = min(ncol, ds.width - col0), min(nrow, ds.height - row0)
        canopy = ds.read(1, window=Window(col0, row0, ncol, nrow))
        origin_x = ds.transform.c + col0 * res
        origin_y = ds.transform.f - row0 * res
    if canopy.dtype != np.uint8:
        canopy = np.clip(canopy, 0, 255).astype(np.uint8)
    return canopy, origin_x, origin_y, res


def read_roads(city):
    path = RAW / f"{city}_roads.geojsonl"
    with path.open() as f:
        for line in f:
            line = line.strip().lstrip("\x1e")
            if not line:
                continue
            feat = json.loads(line)
            if feat["geometry"]["type"] != "LineString":
                continue
            props = feat.get("properties", {})
            cls = shade.road_class(props.get("highway"))
            if cls not in shade.HALF_WIDTH or props.get("tunnel") in ("yes", "building_passage"):
                continue
            if props.get("bridge") in ("yes", "viaduct") or "flyover" in (props.get("name") or "").lower():
                continue                              # nobody walks a flyover, and the trees are below it
            yield cls, props.get("name:en") or props.get("name") or "", np.array(feat["geometry"]["coordinates"], float)


def main(city):
    cfg = CITIES[city]
    lat0 = cfg["centre"][1]
    scale = cos(radians(lat0))                      # ground metres per mercator metre
    canopy, ox, oy, res = read_canopy(city, cfg["bbox"])
    pixel_m = res * scale
    print(f"canopy {canopy.shape}, {pixel_m:.2f} m pixels, {100 * (canopy >= shade.MIN_TREE).mean():.1f}% under trees", flush=True)

    cols, rows, pid = [], [], []
    geoms, names, classes, lengths = [], [], [], []
    for cls, name, coords in read_roads(city):
        x, y = shade.to_mercator(coords[:, 0], coords[:, 1])
        st = shade.stations(x, y, scale)
        if st is None:
            continue
        xs, ys, tx, ty, total = st
        off = shade.HALF_WIDTH[cls] / scale
        parts = shade.pieces(len(xs), total)
        for part in parts:
            i = len(geoms)
            px, py, ptx, pty = xs[part], ys[part], tx[part], ty[part]
            for side in (-1.0, 0.0, 1.0):          # both edges and the middle
                cols.append((px - pty * off * side - ox) / res)
                rows.append((oy - (py + ptx * off * side)) / res)
                pid.append(np.full(len(part), i, np.int32))
            end = min(part[-1] + 1, len(xs) - 1)    # touch the next piece so the line has no gaps
            line = np.r_[part, end] if end != part[-1] else part
            geoms.append((xs[line], ys[line]))
            names.append(name)
            classes.append(cls)
            lengths.append(total * len(part) / len(xs))
    cols, rows, pid = np.concatenate(cols), np.concatenate(rows), np.concatenate(pid)
    n = len(geoms)
    print(f"{n} street pieces, {len(cols)} sample points", flush=True)

    # Keep pieces whose middle falls inside the city limits.
    mid_x = np.array([g[0][len(g[0]) // 2] for g in geoms])
    mid_y = np.array([g[1][len(g[1]) // 2] for g in geoms])
    mid_lng, mid_lat = shade.to_lnglat(mid_x, mid_y)
    boundary = shapely.Polygon(json.loads((ROOT / cfg["boundary"]).read_text()))
    inside = shapely.contains_xy(boundary, mid_lng, mid_lat)

    tree = shade.under_canopy_share(canopy, cols, rows, pid, n)
    sky = sun.year_of_sun(lat0, cfg["centre"][0])
    shares = np.zeros((n, len(sky)))
    for k, (el, az) in enumerate(sky):
        shares[:, k] = shade.shaded_share(canopy, cols, rows, pid, n, el, az, pixel_m)
        print(f"  {sun.MONTHS[k // 3]} {sun.HOUR_NAMES[k % 3]}: sun {el:.0f} deg up, median shade "
              f"{100 * np.median(shares[inside, k]):.0f}%", flush=True)

    lengths = np.array(lengths)
    noon_year = shares[:, 1::3].mean(axis=1)                  # noon, averaged over the year
    order = np.argsort(noon_year[inside])
    rank = np.zeros(n)
    rank[np.flatnonzero(inside)[order]] = np.arange(inside.sum()) / max(1, inside.sum() - 1) * 100

    CLEAN.mkdir(parents=True, exist_ok=True)
    SITE.mkdir(parents=True, exist_ok=True)
    with (CLEAN / f"{city}_streets.geojsonl").open("w") as f:
        for i in np.flatnonzero(inside):
            lng, lat = shade.to_lnglat(*geoms[i])
            feat = {"type": "Feature",
                    "tippecanoe": {"minzoom": MINZOOM.get(classes[i], 12)},
                    "properties": {"n": names[i], "c": CLASS_CODE.get(classes[i], 3),
                                   "t": int(round(100 * tree[i])), "s": shade.to_hex(shares[i]),
                                   "r": int(round(rank[i]))},
                    "geometry": {"type": "LineString",
                                 "coordinates": [[round(a, 6), round(b, 6)] for a, b in zip(lng, lat)]}}
            f.write(json.dumps(feat, separators=(",", ":")) + "\n")

    # One row per piece, small enough to keep in git, so the ward scores can be rebuilt without the big canopy file.
    with gzip.open(CLEAN / f"{city}_pieces.csv.gz", "wt", newline="") as f:
        out = csv.writer(f)
        out.writerow(["lng", "lat", "metres", "tree", "class", "name", "shade"])
        for i in np.flatnonzero(inside):
            out.writerow([round(float(mid_lng[i]), 5), round(float(mid_lat[i]), 5), int(round(lengths[i])),
                          int(round(100 * tree[i])), CLASS_CODE.get(classes[i], 3), names[i] or "",
                          "".join(f"{int(round(100 * v)):02x}" for v in shares[i])])

    # Named streets: length-weighted shade, for the lists and the search box.
    groups = defaultdict(list)
    for i in np.flatnonzero(inside):
        if names[i]:
            groups[names[i]].append(i)
    streets = []
    for name, idx in groups.items():
        idx = np.array(idx)
        km = lengths[idx].sum() / 1000
        spread = max(np.ptp(mid_lng[idx]) * 108, np.ptp(mid_lat[idx]) * 111)   # rough km across
        major = any(classes[i] in CLASS_CODE for i in idx)
        if spread > 4 and not major:
            continue                                  # "1st Main Road" exists in fifty places
        wts = lengths[idx]
        mid = idx[len(idx) // 2]
        streets.append({"name": name, "km": round(km, 2), "lng": round(float(mid_lng[mid]), 5),
                        "lat": round(float(mid_lat[mid]), 5), "major": major,
                        "tree": round(float(np.average(tree[idx], weights=wts) * 100)),
                        "noon": round(float(np.average(noon_year[idx], weights=wts) * 100))})
    long_ones = sorted([s for s in streets if s["km"] >= 1], key=lambda s: s["noon"])
    places = [[s["name"], s["lng"], s["lat"], "street"] for s in streets if s["km"] >= 0.3]
    ppath = RAW / f"{city}_places.geojsonl"
    if ppath.exists():
        for line in ppath.open():
            line = line.strip().lstrip("\x1e")
            if not line:
                continue
            feat = json.loads(line)
            p = feat.get("properties", {})
            nm = p.get("name:en") or p.get("name")
            if nm and feat["geometry"]["type"] == "Point":
                lng, lat = feat["geometry"]["coordinates"]
                if shapely.contains_xy(boundary, lng, lat):
                    places.append([nm, round(lng, 5), round(lat, 5), "area"])
    (SITE / f"{city}_places.json").write_text(json.dumps(places, separators=(",", ":"), ensure_ascii=False))

    ins = shares[inside]
    wts = lengths[inside]
    summary = {
        "city": cfg["name"], "updated": date.today().isoformat(),
        "pieces": int(inside.sum()), "km": round(float(wts.sum() / 1000)),
        "tree_cover": round(float(np.average(tree[inside], weights=wts) * 100), 1),
        "canopy_share": round(float(100 * (canopy >= shade.MIN_TREE).mean()), 1),
        "sun": [[round(el, 1), round(az)] for el, az in sky],
        "mean": [round(float(v * 100), 1) for v in np.average(ins, axis=0, weights=wts)],
        "median": [round(float(v * 100), 1) for v in np.median(ins, axis=0)],
        "no_shade": [round(float(100 * np.average(ins[:, k] < 0.1, weights=wts)), 1) for k in range(ins.shape[1])],
        "barest": long_ones[:15], "shadiest": long_ones[::-1][:15],
        "named_streets": len(streets),
    }
    (SITE / f"{city}.json").write_text(json.dumps(summary, separators=(",", ":"), ensure_ascii=False))
    print(json.dumps({k: summary[k] for k in ("pieces", "km", "tree_cover", "canopy_share")}))
    print("shadiest:", [s["name"] for s in summary["shadiest"][:5]])
    print("barest:", [s["name"] for s in summary["barest"][:5]])
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "bengaluru"))
