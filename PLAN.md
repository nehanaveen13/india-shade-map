# Build plan

By Neha Naveen. Nothing below is built yet unless it says so.

## The question

How hot does my area get in summer, and which streets near me have shade? A street card answers it in one line, for example "MG Road: 18% shade at noon, ground at 44°C on April mornings, hotter than 85% of Bengaluru streets" (illustrative; real numbers come from the run).

## Coverage

| Zoom level | What you see | Detail | Coverage |
|---|---|---|---|
| India view | Typical early-afternoon ground temperature, Mar to Jun, with a tree-share toggle | 1 km | All of India |
| City view | Every walkable street coloured by shade at 9 am, noon or 4 pm, heat underneath | 1 to 30 m | Version 1: Bengaluru. Then Delhi, Mumbai, Chennai, Hyderabad, Kolkata, Pune, Ahmedabad |

## How shade is worked out

Every street gets three scores, for 9 am, noon and 4 pm on a day in that city's hottest month.

- **Trees:** Meta canopy at least 3 m tall, at 2 m pixels.
- **Buildings:** shadow length = building height ÷ tan(sun elevation), cast away from the sun. Sun position from pvlib.
- **Street score:** share of an 8 m strip along the street under canopy or a building shadow at that hour.
- **Noon is the headline.** Around Zero Shadow Day (about 24 April in Bengaluru) the noon sun is straight overhead, buildings cast almost no shadow, and only trees help.

## Checking it's right

1. Walk 30 Bengaluru streets (10 shady, 10 middling, 10 bare by score). Photograph each at noon and judge shade by eye. Target written down first: score and eye agree within 20 points on at least 25 of 30.
2. Where the BBMP tree census has reached, trees per 100 m should rise with the tree cover score.
3. Ground temperature on the shadiest fifth of streets against the barest fifth.
4. Streets where Meta canopy and WorldCover 2021 disagree get a "check on satellite" note.

## Pipeline

| Script | What it does |
|---|---|
| `00_check_setup.py` | Earth Engine sign-in and dataset check (built) |
| `01_india_heat.py` | VIIRS median summer ground temperature for India, tree share from WorldCover |
| `02_cities.py` | City list with boundaries and hottest month |
| `03_streets.py` | Walkable streets per city from OpenStreetMap |
| `04_city_rasters.py` | Landsat heat, Meta canopy, Open Buildings heights per city |
| `05_shadows.py` | Sun position and building shadows at 9 am, noon, 4 pm |
| `06_street_scores.py` | Tree cover, shade by hour, ground temperature, ranks |
| `07_validate.py` | Field walk sheet, then scores the walk and the census check |
| `08_analyze.py` | Findings and charts |
| `09_build_site.py` | PMTiles for the site |
| `10_weekly_heat.py` | GitHub Actions, Mondays Mar to Jun: this week vs normal |

## Bringing people back

Saved places (home, office, school), a "this week vs normal" layer every Monday in summer, a summer email, a Zero Shadow Day post, a shareable street card and a ward report card.

**One number to grow:** visitors who come back within 4 weeks during summer. Target set before launch, for example 1 in 5.

## Timeline

| When | What |
|---|---|
| Dec 8 to Dec 20 | Bengaluru live end to end |
| Dec 21 to Jan 10 | India view, building shadows, hour switch |
| Jan 11 to Jan 24 | Field walk, findings |
| Jan 25 to Feb 21 | Seven more metros |
| Feb 8 to Feb 28 | Weekly job, coolest walk |
| **Mar 1** | **Public launch** |
| Apr 24 | Zero Shadow Day push |
