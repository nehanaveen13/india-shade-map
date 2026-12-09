"""Checks for the sun and shade maths, on a made-up street and made-up trees."""

import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import shade  # noqa: E402
import sun  # noqa: E402

BLR = (12.97, 77.59)


def test_zero_shadow_day():
    # On 24 April the Bengaluru sun is straight overhead at local noon (about 12:17).
    el, _ = sun.sun_position(*BLR, 4, 24, 12 + 17 / 60)
    assert el > 88.5


def test_winter_and_summer_noon():
    el, az = sun.sun_position(*BLR, 12, 15, 12.25)
    assert 52 < el < 56 and 170 < az < 190          # low in the south
    el, az = sun.sun_position(*BLR, 6, 21, 12.3)
    assert 78 < el < 81 and (az < 20 or az > 340)    # high, slightly north


def test_morning_east_evening_west():
    el9, az9 = sun.sun_position(*BLR, 3, 15, 9)
    el16, az16 = sun.sun_position(*BLR, 3, 15, 16)
    assert 60 < az9 < 120 and 240 < az16 < 300 and el9 > 20 and el16 > 20
    assert len(sun.year_of_sun(*BLR)) == 36
    assert sun.compass(180) == "south" and sun.compass(350) == "north"


def street(canopy_rows):
    """One east-west street of 50 points along row 100, with trees where asked."""
    canopy = np.zeros((200, 200), np.uint8)
    for r in canopy_rows:
        canopy[r, :] = 12
    cols = np.arange(50, 100).astype(float)
    rows = np.full(50, 100.0)
    return canopy, cols, rows, np.zeros(50, int)


def test_tree_overhead_always_shades():
    canopy, cols, rows, pid = street([100])
    assert shade.under_canopy_share(canopy, cols, rows, pid, 1)[0] == 1.0
    assert shade.shaded_share(canopy, cols, rows, pid, 1, 88, 180, 1.0)[0] == 1.0


def test_trees_on_the_south_side_shade_only_when_the_sun_is_south():
    # Trees 6 m south of the street (rows grow southwards).
    canopy, cols, rows, pid = street([106])
    south_low = shade.shaded_share(canopy, cols, rows, pid, 1, 54, 180, 1.0)[0]   # December noon
    overhead = shade.shaded_share(canopy, cols, rows, pid, 1, 89, 180, 1.0)[0]     # April noon
    north = shade.shaded_share(canopy, cols, rows, pid, 1, 54, 0, 1.0)[0]          # sun in the north
    assert south_low == 1.0 and overhead == 0.0 and north == 0.0


def test_low_shrubs_do_not_count():
    canopy, cols, rows, pid = street([100])
    canopy[canopy > 0] = 2
    assert shade.shaded_share(canopy, cols, rows, pid, 1, 60, 180, 1.0)[0] == 0.0


def test_stations_and_pieces():
    x = np.array([0.0, 400.0])
    y = np.array([0.0, 0.0])
    xs, ys, tx, ty, total = shade.stations(x, y, 1.0)
    assert round(total) == 400 and len(xs) == 101 and tx[0] == 1 and ty[0] == 0
    parts = shade.pieces(len(xs), total)
    assert len(parts) == 3 and sum(len(p) for p in parts) == 101


def test_hex_and_mercator_round_trip():
    assert shade.to_hex([0, 0.5, 1]) == "08f"
    x, y = shade.to_mercator([77.59], [12.97])
    lng, lat = shade.to_lnglat(x, y)
    assert abs(lng[0] - 77.59) < 1e-9 and abs(lat[0] - 12.97) < 1e-9
    assert shade.road_class("primary_link") == "primary"


def test_ward_scores_weight_by_length():
    import importlib.util
    spec = importlib.util.spec_from_file_location("wards", Path(__file__).resolve().parents[1] / "scripts" / "03_wards.py")
    wards = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(wards)
    square = lambda x: {"geometry": {"type": "Polygon", "coordinates": [[[x, 0], [x + 1, 0], [x + 1, 1], [x, 1], [x, 0]]]}}
    lng, lat = np.array([0.5, 0.6, 1.5]), np.array([0.5, 0.5, 0.5])
    metres, tree = np.array([300.0, 100.0, 400.0]), np.array([80.0, 0.0, 10.0])
    shade_ = np.vstack([np.full(36, 80.0), np.zeros(36), np.full(36, 10.0)])
    a, b, c = wards.ward_scores([square(0), square(1), square(5)], lng, lat, metres, tree, shade_, ["Shady Road", "", "Bare Road"])
    assert a["km"] == 0.4 and a["shade"][0] == 60.0 and a["tree"] == 60.0      # 300 m at 80% and 100 m at 0%
    assert a["bare"] == 25 and a["shadiest"] == ["Shady Road", 80]
    assert b["barest"] == ["Bare Road", 10] and c is None
