# SunSide ☀️

Pick the shady (or sunny) side of your bus, train or flight.

Four quick screens, one question each, then the answer on a map:

1. How are you travelling? (bus, train or flight)
2. Where from?
3. Where to?
4. When? (date, departure, optional arrival)

The last screen shows the route on a full-screen map with the suggestion in a sheet over it:

- **Sit on the left / right**, with a one-line reason and a seat hint (door side, window seat A, …)
- the route drawn plain where your side is shaded, amber where the sun reaches it, dotted at night
- the vehicle on the map with the sun, its rays and a glow on the lit side; the map dims after sunset
- a left/right timeline you can drag or play, with sunrise/sunset jumps
- an **I want Shade / Sun** switch that flips the answer instantly

Back works like pages: the on-screen arrow, the browser back button or the phone's back gesture.

## How it works
- **Routes**: OSRM road route for bus/train (train uses the road as an approximation); great-circle path for flights.
- **Sun**: `suncalc` azimuth/altitude at each sample point and time.
- **Side**: relative angle = sun azimuth − vehicle heading. Positive means right, negative means left.
- **Glare weight**: `cos(altitude) × |sin(relative angle)|`, so low sun from the side counts most. Flights treat the sun as up down to −3° because of the lower horizon at cruise altitude.
- **Time zones**: departure is local to the origin and arrival is local to the destination (`tz-lookup` + `Intl`).

No backend and no API keys. Place search uses Open-Meteo (cities) and Nominatim (local places); map tiles come from OpenStreetMap.

### Optional: Geoapify key (better search and routing)

Without a key the app uses free community services (Open-Meteo, Nominatim, OSRM demo), which can be slow or refuse traffic. With a free [Geoapify](https://www.geoapify.com) key, search finds bus stands, stations and landmarks, and routing is more reliable. Copy `.env.example` to `.env.local`, set `VITE_GEOAPIFY_KEY`, then run or deploy as usual. The key ships in the browser bundle, so restrict it to your domains in the Geoapify dashboard. If the key is missing or its daily quota runs out, the app falls back to the free services.

## Develop
```bash
npm install
npm run dev
npm test
npm run build   # static files in dist/, deploy anywhere (GitHub Pages, Vercel, Netlify)
```

## Ideas for later
Real bus/train timetables, rail geometry (OpenRailwayMap), share links, PWA/offline, terrain shade.

### Optional: analytics

Set `VITE_GA_ID` (a Google Analytics 4 / Firebase measurement ID) in `.env.local` to count visits. Events are `step_view` (screen number, for the funnel), `trip_planned` (mode, trip-length bucket, recommended side), `prefer_changed`, `trip_failed` and `search_failed`. No place names or times are sent. Unset, nothing loads. GA4 uses cookies, so add a consent banner before promoting the app to EU visitors.
