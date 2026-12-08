# How much shade does your street have?

By Neha Naveen

Which streets can you actually walk at noon? I scored every street in Bengaluru for tree shade, for every month of the year, at 9 am, noon and 4 pm. Other Indian cities come next.

**[Open the live map](https://nehanaveen13.github.io/india-shade-map/)**. Find your area, pick a month and a time, tap a street to see its whole year.

## What I found

1. **Only 13% of Bengaluru's street edges have a tree overhead.** That's across 13,764 km of streets, cut into 1,49,816 pieces of about 120 m each.
2. **At noon, more than 6 in 10 streets have almost no tree shade** (less than a tenth of the street shaded), in every month of the year.
3. **Noon shade barely changes with the seasons, mornings and evenings do.** The Bengaluru sun is high at noon all year (54° up in December, 84° in April), so only a tree right above you helps, and that's about 13% of street edges in any month. At 9 am it's 18% in January against 15% in May, and at 4 pm 19% in December against 15% in July, because a low winter sun makes trees throw longer shadows.
4. **The shadiest long streets:** New BEL Road (6.5 km, 74% shaded at noon), Jeevaraj Alva Road, Mosque Road and T. Mariyappa Road. **The barest** have no tree shade at all: Begur-Hulimavu Road, Swamy Vivekananda Road, Malleshpalya Main Road.

| | 9 am | Noon | 4 pm |
|---|---|---|---|
| January | 18.5% | 14.0% | 17.9% |
| April | 15.4% | 13.2% | 15.6% |
| July | 15.4% | 13.2% | 15.2% |
| October | 15.7% | 13.3% | 17.9% |
| December | 18.4% | 14.1% | 19.0% |

Share of street edges in tree shade, averaged over the city. Every month is in [docs/data/bengaluru.json](docs/data/bengaluru.json).

## How shade is worked out

- **Trees** come from Meta and WRI's canopy height map, which gives the height of the tallest thing in every 1.2 m square, sharp enough to see single trees. Anything 3 m or taller counts as a tree.
- **Streets** come from OpenStreetMap: main roads down to residential streets, with flyovers and tunnels left out. Each street is cut into pieces of about 120 m.
- **Sample points** sit every 4 m along both edges of the street and down its middle. The edges are where people walk.
- **The sun's position** for the 15th of each month at 9 am, noon and 4 pm comes from the standard NOAA formulas. No data download needed.
- **A point is in shade** when, looking from chest height towards the sun, a tree is tall enough to block it: tree height ≥ 1.5 m + distance × tan(sun's elevation).
- **A street piece's score** is the share of its sample points in shade.

## What it can't tell you

- **Tree shade only, for now.** Buildings shade streets too, mostly in the morning and evening. Real shade at 9 am and 4 pm is higher than this on built-up streets. Noon is the fairest number.
- **The tree map is a few years old.** Meta's map was made from satellite photos taken between 2009 and 2020, so trees cut or planted since are missing. The satellite view on the map lets you check a street yourself.
- **Street widths are guessed from the road type** (3 m either side for a residential street, 8 m for a main road).
- **It hasn't been checked on the ground yet.** That's the next job: walk 30 streets at noon and compare.

## What's next

- Building shadows, from Google's Open Buildings heights.
- Walking 30 streets to check the scores, and comparing with the city's tree census.
- More cities: Delhi, Mumbai, Chennai, Hyderabad, Kolkata, Pune, Ahmedabad.
- A heat layer for all of India, month by month.

## Run it yourself

Python 3.10 or newer, plus `osmium-tool` and `tippecanoe` (both in apt and Homebrew). No account or key is needed for any of the data.

```
pip install -r requirements.txt
python scripts/01_fetch.py bengaluru          # canopy tile (about 480 MB) and OpenStreetMap streets
python scripts/02_street_shade.py bengaluru   # the scores
tippecanoe -o docs/data/bengaluru.pmtiles -l streets -Z9 -z14 --drop-smallest-as-needed \
  --simplification=3 --no-tile-size-limit --force data/clean/bengaluru_streets.geojsonl
```

The same steps run on GitHub ([workflow](.github/workflows/build-city.yml)). Adding a city is one entry in [data/cities.json](data/cities.json).

## Data and licences

Code is MIT. Tree heights: Meta and World Resources Institute, High Resolution Canopy Height Maps. Streets: © OpenStreetMap contributors (ODbL). Basemap and satellite imagery: Esri, Maxar, Earthstar Geographics. City boundary: BBMP wards via DataMeet.

Built with help from AI (Claude).

More by Neha Naveen: [Bengaluru's lost lakes](https://github.com/nehanaveen13/bengaluru-lost-lakes) · [India bloom calendar](https://github.com/nehanaveen13/india-bloom-calendar)
