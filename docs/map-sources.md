# Map sources

## Course shapes

- **Drawn by hand** in the app, stored on the device.
- **OpenStreetMap**, read once per import through the public Overpass server at
  `https://overpass-api.de/api/interpreter`. Data is © OpenStreetMap contributors
  under the [ODbL](https://www.openstreetmap.org/copyright), credited on the map.
  - Tags: [Key:golf](https://wiki.openstreetmap.org/wiki/Key:golf), `leisure=golf_course`,
    `natural=water`, `natural=wood`.
  - The [Overpass wiki page](https://wiki.openstreetmap.org/wiki/Overpass_API) asks for fewer than
    about 10,000 requests and 1 GB a day, with no parallel scripts. The app sends one request per tap,
    at least 30 seconds apart, and never retries by itself.
  - Checked against real data for six overlapping courses, downloaded from the main OpenStreetMap
    server. The Overpass server itself could not be reached from the build machine, so that request
    has only been tested with a stand-in reply.

## Courses that ship with the app

Files in `src/data/courses`, in the app's own course format, listed in `src/library.ts`.

- **The Gate** (9 holes): shapes traced in December 2026 from the 2026 county photo below, part by
  color matching and part by eye. Holes 2 to 8 are mapped. Hole 1 has only its green and two bunkers, and
  hole 9 has nothing, because neither was finished in the photo. Pars and yardages are from the
  [club's course page](https://www.thegategolf.org/the-course/). Hole 3 has no yardage in the file, so
  the app shows the length measured on the photo. Not a survey, and not made or checked by the club or the county.

## Satellite photo

| Layer | Area | Grid source |
|---|---|---|
| Collier County Property Appraiser, 2026 | Collier County, Florida | [ArcGIS item](https://www.arcgis.com/home/item.html?id=fabc1c6417cd41e689f95de02995e5de) |

- The item says the photos were delivered in spring 2026. No exact flight date is given.
- [Terms of use](https://www.collierappraiser.com/legal/Terms_of_Use.html): offered "for general public use
  and informational purposes only", as is, and not a survey. They do not mention tracing or use in other
  apps, so ask the office before relying on either.
- The service does not allow tile export. Photo tiles are held in memory and never saved, so the
  photo needs a connection. Drawn shapes do not.
- Tiles are 256 px LERC images on their own grid. `src/domain/imagery.ts` works out which ones cover a
  map tile and `src/ui/photo.ts` redraws them, using Esri's [lerc](https://github.com/Esri/lerc) decoder (Apache 2.0).

Compared and not used, December 2026: Esri World Imagery (2024 photo in this area, not for offline use),
Mapbox (caching limited to 30 days), Google ([no tracing, no offline use](https://developers.google.com/maps/documentation/tile/policies)).

## How the numbers are worked out

- Distances use a flat grid around the hole, on a sphere of radius 6,371,008.8 m.
- A miss is split along and across the line from start to target. North and the hole's own line play no part.
- Remaining distance is measured to the flag, or to the middle of the green if the flag was not moved.
  The tee shot keeps the hole's yardage, which follows the bends.
- Ground that nobody has drawn counts as rough.
