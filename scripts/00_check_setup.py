"""Check that Earth Engine works and every dataset this project uses can be opened.

Run once after `earthengine authenticate`:

    python scripts/00_check_setup.py --project YOUR_CLOUD_PROJECT_ID

For each dataset it prints how many images it holds and the latest date, so you
can see at a glance whether the heat data is still being updated.
"""

import argparse
import sys
from datetime import datetime, timezone

# Bengaluru, used as a small test area so the checks stay fast.
BENGALURU = (77.5946, 12.9716)

# name, Earth Engine id, kind, band we rely on
DATASETS = [
    ("VIIRS daytime ground temperature (main heat layer)",
     "NASA/VIIRS/002/VNP21A1D", "collection", "LST_1KM"),
    ("MODIS Aqua 8-day ground temperature (history)",
     "MODIS/061/MYD11A2", "collection", "LST_Day_1km"),
    ("Landsat 9 surface temperature (city heat)",
     "LANDSAT/LC09/C02/T1_L2", "collection", "ST_B10"),
    ("Landsat 8 surface temperature (city heat)",
     "LANDSAT/LC08/C02/T1_L2", "collection", "ST_B10"),
    ("ESA WorldCover 2021 (tree share)",
     "ESA/WorldCover/v200", "collection", "Map"),
    ("Meta and WRI canopy height (trees)",
     "projects/meta-forest-monitoring-okw37/assets/CanopyHeight", "collection", None),
    ("Open Buildings 2.5D Temporal (building heights)",
     "GOOGLE/Research/open-buildings-temporal/v1", "collection", "building_height"),
]


def fmt_date(millis):
    if millis is None:
        return "no date"
    return datetime.fromtimestamp(millis / 1000, tz=timezone.utc).strftime("%Y-%m-%d")


def check(ee, name, asset_id, band):
    point = ee.Geometry.Point(BENGALURU)
    col = ee.ImageCollection(asset_id)
    near = col.filterBounds(point)
    count = near.size().getInfo()
    if count == 0:
        return f"FAIL  {name}: no images over Bengaluru ({asset_id})"
    latest = near.aggregate_max("system:time_start").getInfo()
    bands = near.first().bandNames().getInfo()
    if band and band not in bands:
        return f"FAIL  {name}: band {band} missing, found {bands[:6]}"
    return f"ok    {name}: {count} images over Bengaluru, latest {fmt_date(latest)}"


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--project", required=True,
                        help="Google Cloud project registered for Earth Engine")
    args = parser.parse_args(argv)

    try:
        import ee
    except ImportError:
        print("earthengine-api is not installed. Run: pip install -r requirements.txt")
        return 1

    try:
        ee.Initialize(project=args.project)
    except Exception as err:  # Earth Engine raises several kinds here
        print("Could not sign in to Earth Engine.")
        print("Run `earthengine authenticate`, and check the project is registered at")
        print("https://code.earthengine.google.com/register")
        print(f"Details: {err}")
        return 1

    failed = 0
    for name, asset_id, _kind, band in DATASETS:
        try:
            line = check(ee, name, asset_id, band)
        except Exception as err:
            line = f"FAIL  {name}: {err}"
        failed += line.startswith("FAIL")
        print(line)

    print()
    if failed:
        print(f"{failed} dataset(s) failed. Fix those before running 01_india_heat.py.")
        return 1
    print("All set. Next: python scripts/01_india_heat.py")
    return 0


if __name__ == "__main__":
    sys.exit(main())
