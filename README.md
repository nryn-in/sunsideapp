# SunSide ☀️

Pick the shady (or sunny) side of your bus, train or flight.

Enter from/to, mode, date, departure and (optionally) arrival time. SunSide follows the route minute by minute, works out where the sun is relative to the vehicle, and recommends a side. It shows:

- a recommendation card (side, % of side sun, minutes of sun per side, seat hint)
- a map with the route coloured by sun side, plus a marker showing heading and sun direction
- a timeline for the left and right windows (darker = stronger glare) with a scrubber, and sunrise/sunset events

## How it works
- **Routes**: OSRM road route for bus/train (train uses the road as an approximation); great-circle path for flights.
- **Sun**: `suncalc` azimuth/altitude at each sample point and time.
- **Side**: relative angle = sun azimuth − vehicle heading. Positive means right, negative means left.
- **Glare weight**: `cos(altitude) × |sin(relative angle)|`, so low sun from the side counts most. Flights treat the sun as up down to −3° because of the lower horizon at cruise altitude.
- **Time zones**: departure is local to the origin and arrival is local to the destination (`tz-lookup` + `Intl`).

No backend and no API keys. Place search uses Photon (komoot); map tiles come from OpenStreetMap.

## Develop
```bash
npm install
npm run dev
npm test
npm run build   # static files in dist/, deploy anywhere (GitHub Pages, Vercel, Netlify)
```

## Ideas for later
Real bus/train timetables, rail geometry (OpenRailwayMap), share links, PWA/offline, terrain shade.
