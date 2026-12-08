"""Where the sun is in the sky, from the standard NOAA formulas.

No account, no download: just the date, the clock time and the place.
"""

from math import acos, asin, cos, degrees, pi, radians, sin

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
HOURS = [9, 12, 16]            # clock hours the map offers
HOUR_NAMES = ["9 am", "noon", "4 pm"]
_DAYS_BEFORE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]


def sun_position(lat, lng, month, day, hour, tz=5.5):
    """Sun elevation above the horizon and compass bearing, both in degrees.

    hour is local clock time (India is UTC+5:30). Bearing 0 is north, 90 east.
    """
    n = _DAYS_BEFORE[month - 1] + day
    g = 2 * pi / 365 * (n - 1 + (hour - 12) / 24)
    eqtime = 229.18 * (0.000075 + 0.001868 * cos(g) - 0.032077 * sin(g)
                       - 0.014615 * cos(2 * g) - 0.040849 * sin(2 * g))
    decl = (0.006918 - 0.399912 * cos(g) + 0.070257 * sin(g) - 0.006758 * cos(2 * g)
            + 0.000907 * sin(2 * g) - 0.002697 * cos(3 * g) + 0.00148 * sin(3 * g))
    solar_minutes = hour * 60 + eqtime + 4 * lng - 60 * tz
    hour_angle = radians(solar_minutes / 4 - 180)
    la = radians(lat)
    cos_zen = sin(la) * sin(decl) + cos(la) * cos(decl) * cos(hour_angle)
    cos_zen = max(-1.0, min(1.0, cos_zen))
    elevation = 90 - degrees(acos(cos_zen))
    sin_zen = max(1e-9, sin(acos(cos_zen)))
    cos_az = max(-1.0, min(1.0, (sin(decl) - sin(la) * cos_zen) / (cos(la) * sin_zen)))
    bearing = degrees(acos(cos_az))
    if hour_angle > 0:
        bearing = 360 - bearing
    return elevation, bearing


def year_of_sun(lat, lng):
    """Sun position for the 15th of every month at each map hour: 36 (elevation, bearing) pairs."""
    return [sun_position(lat, lng, m, 15, h) for m in range(1, 13) for h in HOURS]


def compass(bearing):
    names = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"]
    return names[int((bearing + 22.5) % 360 // 45)]
