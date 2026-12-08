"""One-off probe: which open data sources can a GitHub runner reach, and what do they look like?"""
import io, json, sys, traceback, zipfile
import requests

OUT = []
def say(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True); OUT.append(s)

def section(name, fn):
    say(f"\n## {name}\n```")
    try:
        fn()
    except Exception:
        say(traceback.format_exc()[-1500:])
    say("```")

BBOX = (77.45, 12.83, 77.78, 13.14)  # w s e n
S = requests.Session(); S.headers["User-Agent"] = "india-shade-map probe (github.com/nehanaveen13)"

def meta():
    import mercantile
    base = "https://dataforgood-fb-data.s3.amazonaws.com/"
    for p in ["forests/", "forests/v1/", "forests/v1/alsgedi_global_v6_float/", "forests/v2/", "forests/v2/global/", "forests/v2/global/dinov3_global_chm_v2_ml3/"]:
        r = S.get(base, params={"list-type": 2, "prefix": p, "delimiter": "/", "max-keys": 12}, timeout=60)
        say("LIST", p, r.status_code, r.text[:900].replace("\n", " "))
    qks = sorted({mercantile.quadkey(t) for t in mercantile.tiles(*BBOX, zooms=9)})
    say("z9 quadkeys", qks)
    import rasterio
    from rasterio.windows import from_bounds
    from rasterio.warp import transform_bounds
    for ver, pat in [("v1", "forests/v1/alsgedi_global_v6_float/chm/{}.tif"), ("v2", "forests/v2/global/dinov3_global_chm_v2_ml3/chm/{}.tif")]:
        for qk in qks:
            url = base + pat.format(qk)
            h = S.head(url, timeout=60)
            say(ver, qk, h.status_code, h.headers.get("Content-Length"))
            if h.status_code == 200:
                with rasterio.open("/vsicurl/" + url) as ds:
                    say(" profile", ds.crs, ds.dtypes, ds.nodata, ds.width, ds.height, ds.block_shapes[:1], "overviews", ds.overviews(1), "res", ds.res)
                    b = transform_bounds("EPSG:4326", ds.crs, 77.590, 12.972, 77.600, 12.980)  # Cubbon Park
                    try:
                        a = ds.read(1, window=from_bounds(*b, ds.transform))
                        say(" cubbon window", a.shape, "min", a.min(), "max", a.max(), "mean", round(float(a.mean()), 2), "share>=3", round(float((a >= 3).mean()), 3), "share==nodata", round(float((a == (ds.nodata or 255)).mean()), 3))
                    except Exception as e:
                        say(" window read failed", e)

def overpass():
    q = '[out:json][timeout:90];way["highway"~"^(trunk|primary|secondary|tertiary|unclassified|residential|living_street|pedestrian)$"](12.83,77.45,13.14,77.78);out count;'
    for ep in ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter"]:
        try:
            r = S.post(ep, data={"data": q}, timeout=120)
            say(ep, r.status_code, r.text[:300].replace("\n", " "))
        except Exception as e:
            say(ep, "ERR", e)

def opencity():
    for host in ["https://data.opencity.in"]:
        for pkg in ["bengaluru-tree-census-data", "pune-tree-census-2019"]:
            r = S.get(f"{host}/api/3/action/package_show", params={"id": pkg}, timeout=60)
            say(pkg, r.status_code)
            res = r.json()["result"]["resources"]
            for x in res:
                say(" -", x.get("name"), "|", x.get("format"), "|", x.get("size"), "|", x.get("url"))
            if pkg.startswith("bengaluru"):
                last = res[-1]
                say("downloading", last["name"], last["url"])
                d = S.get(last["url"], timeout=300)
                say(" got", d.status_code, len(d.content), d.headers.get("Content-Type"))
                try:
                    z = zipfile.ZipFile(io.BytesIO(d.content))
                    for i in z.infolist()[:40]:
                        say("  zip:", i.filename, i.file_size)
                    big = max(z.infolist(), key=lambda i: i.file_size)
                    with z.open(big) as f:
                        head = f.read(6000)
                    say("  head of", big.filename, ":", head[:6000].decode("utf-8", "replace"))
                except Exception as e:
                    say("  not a zip?", e, d.content[:300])
            else:
                d = S.get(res[0]["url"], headers={"Range": "bytes=0-1500"}, timeout=120)
                say(" pune head:", d.status_code, d.content[:1500].decode("utf-8", "replace"))

def pc():
    api = "https://planetarycomputer.microsoft.com/api/stac/v1/search"
    for coll, bbox, dt, extra in [
        ("modis-11A2-061", [68, 6, 98, 36], "2025-04-01/2025-04-10", {}),
        ("landsat-c2-l2", list(BBOX), "2025-03-01/2025-05-31", {"query": {"eo:cloud_cover": {"lt": 20}}}),
    ]:
        body = {"collections": [coll], "bbox": bbox, "datetime": dt, "limit": 100, **extra}
        r = S.post(api, json=body, timeout=120)
        say(coll, r.status_code)
        fs = r.json().get("features", [])
        say(" items", len(fs))
        for f in fs[:4]:
            say("  ", f["id"], f["properties"].get("platform"), f["properties"].get("datetime") or f["properties"].get("start_datetime"), list(f["assets"].keys())[:14])
        if fs:
            say("  sample asset href", list(fs[0]["assets"].values())[0]["href"][:200])
    r = S.get("https://planetarycomputer.microsoft.com/api/sas/v1/token/modis-11A2-061", timeout=60)
    say("sas token", r.status_code, r.text[:80])

def buildings():
    r = S.get("https://storage.googleapis.com/storage/v1/b/open-buildings-temporal-data/o", params={"prefix": "v1/", "delimiter": "/", "maxResults": 20}, timeout=60)
    say(r.status_code, r.text[:1200].replace("\n", " "))

def inat():
    r = S.get("https://api.inaturalist.org/v1/observations", params={"taxon_id": 62839, "place_id": 6681, "per_page": 2, "photos": "true", "license": "cc0,cc-by,cc-by-nc", "order_by": "id", "order": "asc"}, timeout=60).json()
    say("total", r["total_results"])
    o = r["results"][0]
    say({k: o.get(k) for k in ["id", "observed_on", "location", "quality_grade", "captive", "license_code", "obscured", "geoprivacy", "place_ids"]})
    say("annotations", o.get("annotations"))
    ids = ",".join(str(i) for i in o["place_ids"][:25])
    p = S.get(f"https://api.inaturalist.org/v1/places/{ids}", timeout=60).json()
    for x in p["results"]:
        say("  place", x["id"], x["name"], x.get("admin_level"), x.get("place_type"))

def tools():
    import subprocess
    say(subprocess.run("apt-cache policy tippecanoe | head -3; which tippecanoe; python --version; nproc; free -g | head -2", shell=True, capture_output=True, text=True).stdout)

for name, fn in [("Meta canopy on AWS", meta), ("Overpass", overpass), ("OpenCity", opencity), ("Planetary Computer", pc), ("Open Buildings", buildings), ("iNaturalist", inat), ("tools", tools)]:
    section(name, fn)
open("outputs/probe.md", "w").write("\n".join(OUT))
