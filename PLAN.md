# Plan

By Neha Naveen.

## Live now

- A front door: pick your area, guess your ward's shade at noon, see the answer and its rank, and share a picture card of it.
- A five-step story that moves the map: the city, a shady ward, the barest ward, the centre-against-edge pattern, your own ward.
- Every Bengaluru street scored for tree shade, for all 12 months at 9 am, noon and 4 pm.
- All 198 wards scored and ranked, with a scorecard for each.
- A real street map underneath (OpenStreetMap streets, parks, lakes and names, in the site's own colours). Wards when zoomed out, every street when zoomed in.
- Search by ward, area or main road. "Near me". A list of the shadiest and barest streets on screen that follows the map.
- "What it shows": five findings from the data, each with a button that moves the map.
- A card for each street: shade now, best time of day, its whole year, Street View.
- A link for every ward and street. Satellite view.
- The whole build runs on GitHub with no accounts or keys.

## Next

1. **A shady route between two places.** The feature people would use most. Needs a routing engine that can weigh streets by shade.
2. **Measure it.** Add a cookie-free visit counter. The number to grow is the share of visitors who finish the guess.
3. **Building shadows.** Shadow length = building height ÷ tan(sun elevation), from Google's Open Buildings 2.5D heights. This matters most at 9 am and 4 pm.
4. **Checking it's right.** Walk 30 streets at noon (10 the score calls shady, 10 middling, 10 bare), photograph each, and compare.
5. **More cities.** Delhi, Mumbai, Chennai, Hyderabad, Kolkata, Pune and Ahmedabad, each one entry in data/cities.json, then a city league table.
6. **India heat layer, month by month,** from satellite ground temperature (MODIS and Landsat, open on Microsoft's Planetary Computer).
