"""The shade maths: sample points along streets, then look towards the sun for trees."""

from math import cos, log, pi, radians, sin, tan

import numpy as np

R = 6378137.0
MIN_TREE = 3.0        # canopy shorter than this doesn't shade a person
EYE = 1.5             # shade is judged at about chest height
MAX_TREE = 35.0
SPACING = 4.0         # metres between sample points along a street
PIECE = 120.0         # a street is cut into pieces about this long
HALF_WIDTH = {"trunk": 8, "primary": 8, "secondary": 6, "tertiary": 4.5, "unclassified": 3.5,
              "residential": 3, "living_street": 2.5, "pedestrian": 2}
HEX = "0123456789abcdef"


def road_class(highway):
    return (highway or "").replace("_link", "")


def to_mercator(lng, lat):
    lng, lat = np.asarray(lng, float), np.asarray(lat, float)
    return R * np.radians(lng), R * np.log(np.tan(pi / 4 + np.radians(lat) / 2))


def to_lnglat(x, y):
    return np.degrees(np.asarray(x) / R), np.degrees(2 * np.arctan(np.exp(np.asarray(y) / R)) - pi / 2)


def stations(x, y, scale):
    """Evenly spaced points along a line, with the direction of travel at each.

    x, y are mercator metres; scale is ground metres per mercator metre (cos latitude).
    Returns xs, ys, tx, ty and the line's ground length.
    """
    seg = np.hypot(np.diff(x), np.diff(y)) * scale
    keep = np.concatenate([[True], seg > 0])
    x, y = x[keep], y[keep]
    if len(x) < 2:
        return None
    seg = np.hypot(np.diff(x), np.diff(y)) * scale
    cum = np.concatenate([[0], np.cumsum(seg)])
    total = cum[-1]
    n = max(2, int(total / SPACING) + 1)
    at = np.linspace(0, total, n)
    xs, ys = np.interp(at, cum, x), np.interp(at, cum, y)
    i = np.clip(np.searchsorted(cum, at, side="right") - 1, 0, len(seg) - 1)
    tx, ty = (x[i + 1] - x[i]), (y[i + 1] - y[i])
    norm = np.hypot(tx, ty)
    return xs, ys, tx / norm, ty / norm, total


def pieces(n_stations, total):
    """Split station indexes into pieces of about PIECE metres."""
    k = max(1, int(round(total / PIECE)))
    return np.array_split(np.arange(n_stations), min(k, max(1, n_stations // 2)))


def shaded_share(canopy, cols, rows, piece_id, n_pieces, elevation, bearing, pixel_m, step=2):
    """Share of each piece's sample points in tree shade for one sun position.

    canopy is tree height in metres, north up. cols/rows are the sample points in
    pixel units. A point is shaded when, looking towards the sun, some tree is
    tall enough to block it: height >= EYE + distance * tan(elevation).
    """
    counts = np.bincount(piece_id, minlength=n_pieces).astype(float)
    if elevation <= 3:
        return np.zeros(n_pieces)
    slope = tan(radians(elevation))
    dx, dy = sin(radians(bearing)), -cos(radians(bearing))   # rows grow southwards
    reach = (MAX_TREE - EYE) / slope
    n_steps = int(reach / (step * pixel_m)) + 1
    h, w = canopy.shape
    shaded = np.zeros(len(cols), bool)
    todo = np.arange(len(cols))
    for k in range(n_steps + 1):
        if len(todo) == 0:
            break
        need = max(MIN_TREE, EYE + k * step * pixel_m * slope)
        if need > MAX_TREE:
            break
        c = np.rint(cols[todo] + k * step * dx).astype(np.int64)
        r = np.rint(rows[todo] + k * step * dy).astype(np.int64)
        ok = (c >= 0) & (c < w) & (r >= 0) & (r < h)
        hit = np.zeros(len(todo), bool)
        hit[ok] = canopy[r[ok], c[ok]] >= need
        shaded[todo[hit]] = True
        todo = todo[~hit]
    return np.bincount(piece_id, weights=shaded, minlength=n_pieces) / np.maximum(counts, 1)


def under_canopy_share(canopy, cols, rows, piece_id, n_pieces):
    """Share of each piece's sample points with a tree directly overhead."""
    h, w = canopy.shape
    c, r = np.rint(cols).astype(np.int64), np.rint(rows).astype(np.int64)
    ok = (c >= 0) & (c < w) & (r >= 0) & (r < h)
    over = np.zeros(len(cols), bool)
    over[ok] = canopy[r[ok], c[ok]] >= MIN_TREE
    counts = np.bincount(piece_id, minlength=n_pieces).astype(float)
    return np.bincount(piece_id, weights=over, minlength=n_pieces) / np.maximum(counts, 1)


def to_hex(shares):
    """Pack shares (0 to 1) into one character each, 0 to f."""
    q = np.clip(np.rint(np.asarray(shares) * 15), 0, 15).astype(int)
    return "".join(HEX[v] for v in q)
