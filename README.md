# How shady is your street?

By Neha Naveen

Bengaluru is a city people want to walk in and mostly can't at midday. Whether you can depends on one thing nobody publishes: how much of your street is under a tree. This site scores **every street and every ward in Bengaluru for tree shade**, for every month of the year, at 9 am, noon and 4 pm, so you can answer "how shady is my area, and when should I walk?"

**[Open the live site](https://nehanaveen13.github.io/india-shade-map/)**

It opens with a question, not a map: pick where you live, **guess how much of your ward is in shade at noon**, and then see the real number, where your ward ranks out of 198, and a card you can share. After that, five steps tell what the map found, and then the whole map is yours to explore.

## What you can do with it

| You want to | The site gives you |
|---|---|
| Find out about your own area first | Guess your ward's shade, then see the answer, your ward's rank and how far off you were |
| Show someone | A picture card of your ward's result to share, with a link that opens on that ward |
| Understand what the map found | A five-step story that moves the map: the city, a shady ward, the barest ward, the pattern between them, and your own ward |
| See the city at a glance | All 198 wards coloured by shade, on a real street map |
| Know where your ward stands | A scorecard: its shade right now, its rank out of 198, how it compares with the city, and its shadiest and barest street |
| Look at your own street | Zoom in and every street is coloured. Tap one for its shade this month, the best time of day to walk it, and its whole year |
| Find a shady way nearby | "Near me", and a list of the shadiest and barest streets on screen that follows the map as you move |
| Understand why | A sky drawing with the sun at its real height for the month and hour, and the tree's shadow to match |
| Get the point quickly | "What it shows": the five findings, each with a button that takes the map there |
| Check it yourself | A satellite view, and a Street View button on every street |
| Send it to someone | Every ward and street has its own link |

## Decisions, and what I got wrong first

1. **Lines on a blank page mean nothing.** The first versions drew 1,50,000 coloured street pieces on an empty background. Zoomed out it was spaghetti, zoomed in you couldn't tell where you were. Now there is a real map underneath (neighbourhood names, parks, lakes, road names), wards when you're zoomed out and streets when you're zoomed in.
2. **People think in areas before streets.** "Is Koramangala shadier than HSR?" is the first question, so wards came in, with a rank. The street view is the second step.
3. **One month is not an answer.** The first plan was April only. The sun's angle changes the answer through the year, so every street has 36 scores (12 months, 3 times of day).
4. **Lead with what it means.** A map is not a finding. The site opens on five plain statements drawn from the data, each of which moves the map.
5. **Say what it can't do.** Tree shade only, from a tree map that is a few years old. Both are stated on the site, with a satellite view to check against.
6. **A correct tool can still be boring.** The rebuilt site answered questions politely and nothing happened to you. So the first screen now asks you to guess before it tells you anything. Being wrong about your own ward is what makes the number matter, and the 48% against 2% gap became a story you are walked through, not a card in a tab.
7. **Cut for now:** building shadows, more cities, and a shady walking route between two places. The route is the feature I'd most like next, and it needs a routing engine this site doesn't have.

## How I'd know it's working

The number to watch is **how many visitors finish the guess**, because that is the moment the site becomes about their place. After that: how many share their card, how many shared links get opened, and how many people reach the last step of the story. None of this is measured yet. The site has no tracking, and a cookie-free counter is on the list below.

## What I found

1. **Only 13% of Bengaluru's street edges have a tree overhead.** That's across 13,764 km of streets, cut into 1,49,816 pieces of about 120 m each.
2. **At noon, more than 6 in 10 streets have almost no tree shade** (less than a tenth of the street shaded), in every month of the year.
3. **Noon shade barely changes with the seasons, mornings and evenings do.** The Bengaluru sun is high at noon all year (54° up in December, 84° in April), so only a tree right above you helps, and that's about 13% of street edges in any month. At 9 am it's 18% in January against 15% in May, and at 4 pm 19% in December against 15% in July, because a low winter sun makes trees throw longer shadows.
4. **Where you live decides it.** Aramane Nagara (the Palace Orchards and Sadashivanagar area) is the shadiest ward, with 48% of its street edges in tree shade at noon. Koramangala and Pattabhiram Nagar follow at 43%. Anjanapura, Mangammanapalya, Hongasandra, Jaraganahalli and Yelchenahalli, all on the southern edge, are under 2%. The 20 shadiest wards average 35%, the 20 barest average 3%, and 61 of the 198 wards are under 10%.
5. **The shadiest long streets:** New BEL Road (6.5 km, 74% shaded at noon), Jeevaraj Alva Road, Mosque Road and T. Mariyappa Road. **The barest** have no tree shade at all: Begur-Hulimavu Road, Swamy Vivekananda Road, Malleshpalya Main Road.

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

- A shady walking route between two places.
- A cookie-free visit counter, so card opens and shares can be measured.
- Building shadows, from Google's Open Buildings heights.
- Walking 30 streets to check the scores, and comparing with the city's tree census.
- More cities: Delhi, Mumbai, Chennai, Hyderabad, Kolkata, Pune, Ahmedabad.
- A heat layer for all of India, month by month.

## Run it yourself

Python 3.10 or newer, plus `osmium-tool` and `tippecanoe` (both in apt and Homebrew). No account or key is needed for any of the data.

```
pip install -r requirements.txt
python scripts/01_fetch.py bengaluru          # canopy tile (about 480 MB) and OpenStreetMap streets
python scripts/02_street_shade.py bengaluru   # the scores, about 20 minutes
python scripts/03_wards.py bengaluru          # roll the streets up to wards (runs in seconds, from a small file kept in the repo)
tippecanoe -o docs/data/bengaluru.pmtiles -l streets -Z9 -z14 --drop-smallest-as-needed \
  --simplification=3 --no-tile-size-limit --force data/clean/bengaluru_streets.geojsonl
```

The same steps run on GitHub ([workflow](.github/workflows/build-city.yml)). Adding a city is one entry in [data/cities.json](data/cities.json).

## Data and licences

Code is MIT. Typeface: Bricolage Grotesque (SIL Open Font License), served from this repo. Tree heights: Meta and World Resources Institute, High Resolution Canopy Height Maps. Streets: © OpenStreetMap contributors (ODbL). Map tiles: [OpenFreeMap](https://openfreemap.org), from OpenStreetMap data. Satellite imagery: Esri, Maxar, Earthstar Geographics. Ward shapes: the 198 BBMP wards of 2012, from [DataMeet](https://github.com/datameet/Municipal_Spatial_Data) (CC BY-SA 2.5 India). The wards have since been redrawn, and these are the ones most people still know by name.

Built with help from AI (Claude).

More by Neha Naveen: [Bengaluru's lost lakes](https://github.com/nehanaveen13/bengaluru-lost-lakes) · [India bloom calendar](https://github.com/nehanaveen13/india-bloom-calendar)
