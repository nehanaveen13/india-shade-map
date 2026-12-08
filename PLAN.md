# Plan

By Neha Naveen.

## Live now

- Every Bengaluru street scored for tree shade, for all 12 months at 9 am, noon and 4 pm.
- Map with a month switch, a play button, search by area or main road, a satellite view, and a card for each street showing its whole year, with Street View and Google Earth buttons.
- The whole build runs on GitHub with no accounts or keys.

## Next

1. **Building shadows.** Shadow length = building height ÷ tan(sun elevation), from Google's Open Buildings 2.5D heights. This matters most at 9 am and 4 pm.
2. **Checking it's right.** Walk 30 streets at noon (10 the score calls shady, 10 middling, 10 bare), photograph each, and compare. Where the BBMP tree census has reached, trees per 100 m should rise with the score.
3. **More cities.** Delhi, Mumbai, Chennai, Hyderabad, Kolkata, Pune and Ahmedabad, each one entry in data/cities.json, then a city league table.
4. **India heat layer, month by month,** from satellite ground temperature (MODIS and Landsat, open on Microsoft's Planetary Computer).
5. **Reasons to come back.** Saved places, a shareable street card, a "this week vs normal" heat layer in summer, and a Zero Shadow Day post each April.
6. **One number to grow:** visitors who come back within 4 weeks during summer.
