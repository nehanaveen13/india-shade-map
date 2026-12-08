# How much shade does your street have?

By Neha Naveen

Every Indian summer the same question comes up: which streets can you actually walk at noon? I'm mapping how hot the ground gets across India in summer, and how much shade every street in Bengaluru has at 9 am, noon and 4 pm, from trees and from buildings. Other cities come after.

**Status: being built.** Public launch planned for 1 March 2027, before the heat.

## What it will show

- **India:** every 1 km square coloured by how hot the ground typically gets on a summer afternoon.
- **Bengaluru, street by street:** shade at 9 am, noon and 4 pm, tree cover, and ground temperature, with "shadier than X% of Bengaluru streets" on each street.
- **Check it yourself:** a satellite view, a canopy outline over every tree the score counted, and a Street View button on every street.

**Ground vs air.** Satellites measure how hot the surface is, not the air you feel. A sunlit road gets much hotter than the air above it, so these numbers run higher than the temperature on your weather app.

## How it's built

The full plan is in [PLAN.md](PLAN.md). In short:

| Layer | Source |
|---|---|
| Afternoon ground temperature | VIIRS VNP21A1D v2, 1 km, daily (MODIS Aqua for history) |
| Morning ground temperature | Landsat 8 and 9 Collection 2, 30 m |
| Trees | Meta and WRI canopy height (about 1 m), ESA WorldCover 2021 (10 m) |
| Buildings | Google Open Buildings 2.5D Temporal (heights, about 4 m) |
| Streets | OpenStreetMap |

## Run it yourself

You need Python 3.10 or newer and a Google Earth Engine account (free for non-commercial use).

```
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
earthengine authenticate
python scripts/00_check_setup.py --project YOUR_CLOUD_PROJECT_ID
```

`00_check_setup.py` signs in to Earth Engine, checks that every dataset this project uses can be opened, and prints the latest date each one has.

## Data licences

Code is MIT. Each dataset keeps its own licence: Landsat (USGS, public domain), ESA WorldCover (CC BY 4.0), OpenStreetMap (ODbL). VIIRS, MODIS, Meta and WRI canopy height and Open Buildings are credited as their providers ask; the exact terms get added here as each layer goes in. Satellite basemap: Esri, Maxar, Earthstar Geographics.

Built with help from AI (Claude).

More by Neha Naveen: [Bengaluru's lost lakes](https://github.com/nehanaveen13/bengaluru-lost-lakes) · [India bloom calendar](https://github.com/nehanaveen13/india-bloom-calendar)
