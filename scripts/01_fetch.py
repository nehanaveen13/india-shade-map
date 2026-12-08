"""Download what a city needs: Meta's tree height tile and its OpenStreetMap streets.

    python scripts/01_fetch.py bengaluru

Needs osmium-tool (apt install osmium-tool). Everything lands in data/raw/.
No account or key is needed for any of it.
"""

import json
import subprocess
import sys
from math import cos, floor, log, pi, radians, tan
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
CITIES = json.loads((ROOT / "data" / "cities.json").read_text())
CANOPY = "https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/{}.tif"
GEOFABRIK = "https://download.geofabrik.de/asia/india/{}-latest.osm.pbf"
ROADS = ("w/highway=trunk,trunk_link,primary,primary_link,secondary,secondary_link,tertiary,"
         "tertiary_link,unclassified,residential,living_street,pedestrian")


def quadkeys(w, s, e, n, zoom=9):
    """Bing-style tile names covering a box. Meta's canopy files are named this way."""
    def tile(lng, lat):
        x = int(floor((lng + 180) / 360 * 2 ** zoom))
        y = int(floor((1 - log(tan(radians(lat)) + 1 / cos(radians(lat))) / pi) / 2 * 2 ** zoom))
        return x, y
    x0, y0 = tile(w, n)
    x1, y1 = tile(e, s)
    out = []
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            out.append("".join(str(((x >> i) & 1) + 2 * ((y >> i) & 1)) for i in range(zoom - 1, -1, -1)))
    return out


def run(*cmd):
    print("$", " ".join(str(c) for c in cmd), flush=True)
    subprocess.run([str(c) for c in cmd], check=True)


def main(city):
    cfg = CITIES[city]
    w, s, e, n = cfg["bbox"]
    RAW.mkdir(parents=True, exist_ok=True)
    for qk in quadkeys(w, s, e, n):
        out = RAW / f"canopy_{qk}.tif"
        if not out.exists():
            run("curl", "-L", "--fail", "--retry", "3", "-sS", "-o", out, CANOPY.format(qk))
    pbf = RAW / f"{cfg['geofabrik']}.osm.pbf"
    if not pbf.exists():
        run("curl", "-L", "--fail", "--retry", "3", "-sS", "-o", pbf, GEOFABRIK.format(cfg["geofabrik"]))
    box = RAW / f"{city}.osm.pbf"
    run("osmium", "extract", "-b", f"{w},{s},{e},{n}", pbf, "-o", box, "--overwrite")
    roads = RAW / f"{city}_roads.osm.pbf"
    run("osmium", "tags-filter", box, ROADS, "-o", roads, "--overwrite")
    run("osmium", "export", roads, "-f", "geojsonseq", "--geometry-types=linestring",
        "-o", RAW / f"{city}_roads.geojsonl", "--overwrite")
    places = RAW / f"{city}_places.osm.pbf"
    run("osmium", "tags-filter", box, "n/place=suburb,neighbourhood,quarter,town,village", "-o", places, "--overwrite")
    run("osmium", "export", places, "-f", "geojsonseq", "--geometry-types=point",
        "-o", RAW / f"{city}_places.geojsonl", "--overwrite")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "bengaluru"))
