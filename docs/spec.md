# Taupunkt behavior specification

This is the implementation's only behavioral input. It is written in our own words. Formulas cite
public sources; numeric heuristics that reproduce observed behavior of an existing app are marked
**(derived)** and logged in `docs/cleanroom.md`. Sections are written before the code for that
area; each section notes the milestone that implements it.

Conventions: temperatures in °C, relative humidity (RH) in %, vapor pressure in hPa, absolute
humidity in g/m³, volume in m³, water in liters. All domain functions are pure; the current time is
always passed in.

## 1. Psychrometrics (M1, `src/domain/psychro.ts`)

Inputs are clamped before use: T to [-30, 50] °C, RH to [1, 100] %.

Saturation vapor pressure, Magnus form with the Sonntag (1990) coefficients over water and the WMO
(2008, CIMO Guide annex 4.B) coefficients over ice:

- over water: `es(T) = 6.112 * exp(17.62 * T / (243.12 + T))`
- over ice, used for T < 0: `es(T) = 6.112 * exp(22.46 * T / (272.62 + T))`

Actual vapor pressure: `e(T, RH) = es(T) * RH / 100`.

Absolute humidity from the ideal gas law for water vapor (R_v = 461.5 J/(kg K)):
`rho(T, RH) = 216.7 * e / (273.15 + T)` g/m³.

Dew point, inverse of the over-water Magnus form (used for all temperatures, matching the WMO
convention that dew point is always quoted over water):
`Td = 243.12 * ln(e / 6.112) / (17.62 - ln(e / 6.112))`.

Reference values for tests (independently computed from the formulas above and consistent with
published psychrometric tables): 20 °C / 50 % gives Td ≈ 9.25 °C and rho ≈ 8.6 g/m³; 25 °C / 60 %
gives Td ≈ 16.7 °C; es(0) = 6.112 hPa, es(10) ≈ 12.28 hPa, es(20) ≈ 23.33 hPa, es(30) ≈ 42.4 hPa.

## 2. Airing verdict (M1, `src/domain/verdict.ts`)

Inputs: indoor T and RH, outdoor T and RH, outdoor precipitation probability (%, optional).

`dRho = rho_in - rho_out`; positive means the outdoor air carries less water per cubic meter, so
exchanging air dries the room.

| Condition (evaluated top to bottom) | Verdict    |
| ----------------------------------- | ---------- |
| dRho < 0.3                          | `keepShut` |
| RH_in >= 45 and dRho >= 1.0         | `open`     |
| otherwise                           | `short`    |

Flags:

- `dehumidifier`: verdict is `keepShut` and RH_in >= 65.
- `rain`: precipitation probability >= 50. The flag does not change the verdict.

Explanation variants (text keys, our own wording in `src/i18n`):

- `open`: outdoor air is clearly drier; air for the recommended minutes.
- `short` with RH_in < 45: the room air is already dry; air for N minutes for fresh air only.
- `short` otherwise: outdoor air is only slightly drier.
- `keepShut` without the dehumidifier flag: airing would not remove moisture.
- `keepShut` with the dehumidifier flag: airing would not help and the room is humid; suggest a
  dehumidifier.

The thresholds 0.3 / 1.0 g/m³ and 45 / 65 % are **(derived)**.

## 3. Recommended airing minutes (M1, `src/domain/duration.ts`)

From the outdoor temperature T_out:

| T_out    | minutes |
| -------- | ------- |
| <= 5 °C  | 5       |
| <= 10 °C | 10      |
| <= 15 °C | 15      |
| <= 20 °C | 20      |
| > 20 °C  | 25      |

If the outdoor dew point is >= 5 °C, multiply by 0.8 with a floor of 3 minutes (all table values
times 0.8 are whole minutes). The banding follows the usual German shock-ventilation guidance (short in
winter, longer in summer; Umweltbundesamt, co2online); the exact table and the 0.8 factor are
**(derived)**.

## 4. Water removed (M1, `src/domain/water.ts`)

Estimate of the water carried out by one complete exchange of the room air:

`liters = max(dRho, 0) * volume * 0.8 * f / 1000`

with `volume` in m³ and `f` the room's calibration factor. The 0.8 effectiveness and the single
exchange model are **(derived)**; the UI always presents the result as an approximation.

Calibration: `f` starts at 1.0 and stays in [0.2, 1.2]. After a post-airing measurement gives an
observed removal, `f <- clamp(0.5 * f + 0.5 * observed / expected, 0.2, 1.2)`, where `expected` is
the uncalibrated estimate for that airing (`f = 1`) and `observed` is the drop in indoor absolute
humidity between the measurements before and after airing, times the volume. If `expected` is 0
the factor is unchanged.

Timer completion: when an airing ends early or late, the logged liters are the full estimate times
`clamp(elapsed / planned, 0, 1)` (the full estimate when nothing was planned).

## 5. Wall surface check (M1, `src/domain/wall.ts`)

Inner surface temperature of the coldest wall from the temperature factor concept of DIN 4108-2
(fRsi = (θsi - θe) / (θi - θe)):

`θsi = T_out + fRsi * (T_in - T_out)`, or the room's measured surface temperature when its wall
class is `measured`.

Surface relative humidity: `RH_si = min(100, 100 * e(T_in, RH_in) / es(θsi))`.

Warnings: `mold` when RH_si >= 80 % (the DIN 4108-2 / DIN EN ISO 13788 mold criterion);
`condensation` when RH_si reaches 100 % (θsi at or below the indoor dew point).

Wall classes and fRsi:

| Class                                  | fRsi                                             |
| -------------------------------------- | ------------------------------------------------ |
| uninsulated corner                     | 0.55                                             |
| old building                           | 0.65                                             |
| standard (default; DIN 4108-2 minimum) | 0.70                                             |
| insulated / new build                  | 0.80                                             |
| measured                               | measured θsi; 0.70 when no measurement is stored |

The non-standard class values are **(derived)**; 0.70 is the DIN 4108-2 minimum requirement.

## 6. 24-hour plan (M1, `src/domain/plan.ts`)

Inputs: the current indoor T and RH (assumed constant over the window), the room's wall setting,
the hourly outdoor forecast, and `now`.

- Window: forecast hours with `now - 1 h <= time <= now + 24 h`.
- For each hour compute dRho, the verdict and the minutes as in sections 2 and 3.
- Candidate: precipitation probability < 50 % (missing probability counts as dry) and dRho >= 0.3.
- Daytime: place-local hour 07:00-21:59; night is 22:00-06:59.
- Best hour: the candidate with the highest dRho among the **daytime** candidates; ties keep the
  earlier hour. Only when no daytime hour qualifies does the best hour fall back to the driest
  candidate of any hour, night included. It is `null` when the window has no candidate at all.
- Also good: up to two further **daytime** candidates, dRho descending, excluding the best hour;
  ties keep the earlier hour. Derived from the daytime candidates alone, so the list is empty in the
  night-fallback case.
- Night risk: the lowest outdoor temperature among **every** night hour in the window, including the
  hour that ended exactly at `now` when `now` falls on the hour; ties keep the earlier hour. That
  hour is run through the wall check of section 5 with the current indoor values. No night hours
  means no night risk card.
- An empty forecast gives an empty plan with no best hours and no night risk.

## 7. Data model (M2, `src/data/model.ts`)

Our own design. Every stored value is validated with a zod schema on read.

- `Settings`: locale (`system` | `de` | `en`), color mode `theme` (`system` | `light` | `dark`),
  `design` (`coast` | `fern` | `signal` | `apricot` | `paper`, null before the first choice;
  existing v1 settings without this field use `paper`), place (name, country,
  latitude, longitude), notification preference (off | in-app), reminders on/off, install offer
  declined.
- `Room`: id, name, floor area m², ceiling height m (volume = area × height), wall class, measured
  surface temperature (optional), calibration factor f, last indoor measurement (T, RH, time).
- First-run room **(derived)**: 40 m³ (16 m² × 2.5 m), standard wall, calibration factor 1.0, name
  from the locale.
- `LogEntry`: id, time, room id, kind (`airing` | `measurement`), indoor and outdoor T/RH, verdict,
  planned and actual minutes, estimated liters.
- `ForecastSnapshot`: place key, fetchedAt, expiresAt, provider id, normalised hourly series.

## 8. Storage (M2, `src/data/storage.ts`, `src/data/backup.ts`)

- Keys: `dp:v1:settings`, `dp:v1:rooms`, `dp:v1:log`, `dp:v1:cache:forecast`; each value is
  `{ schemaVersion, data }`. The forecast cache holds one place at a time and records its place
  key, so a different place is a cache miss and the next fetch replaces it.
- Reading runs migrations from the stored `schemaVersion` up to the current one, then validates;
  fields missing from stored data take their defaults. Unreadable data, a newer schema version or a
  missing migration step fall back to defaults and are reported so the UI can tell the user.
- The log is stored sorted by time and keeps at most 5 000 entries; the oldest are dropped. When
  storage is full the oldest 10 % are dropped and the write is retried once; if that also fails the
  UI warns that storage is full.
- Other tabs are kept in sync through the `storage` event.
- Export: one JSON document `{ format: "taupunkt-export", exportedAt, settings, rooms, log }`, each
  part an envelope with its schema version; the forecast cache is not exported. Import validates
  and migrates every part first and writes nothing if any part is invalid; after the user confirms,
  it replaces settings, rooms and log.

## 9. Weather (M3, `src/data/weather/`)

`WeatherProvider.fetchHourly(place, now)` returns hourly entries `{ time, localHour, outdoor: { t,
rh }, precipitationProbability? }` covering the last hour and the next 24 hours. Hours without a
temperature or humidity are skipped. `localHour` is the hour of day in the place's time zone.

- Open-Meteo (default): `/v1/forecast` with `hourly=temperature_2m,relative_humidity_2m,
precipitation_probability`, `timezone=auto`, `timeformat=unixtime`, `past_hours=1`,
  `forecast_hours=25`. Local hours use the time zone in the response.
- Bright Sky (DWD): `/weather` with `date` = now - 1 h and `last_date` = now + 25 h. Forecast hours
  usually carry a dew point but no relative humidity; RH is then derived from temperature and dew
  point (inverse of section 1). Local hours use the place's time zone, or the device's when the
  place has none.
- Coordinates are rounded to two decimals before sending and form the cache key. No custom request
  headers, so requests stay CORS-simple.
- Cache: the last good snapshot is stored (section 8) and served without a request for 30 minutes.
  After that a request is made; if it fails the stored snapshot is shown as stale with its age.
- Backoff: HTTP 429 or 5xx waits `Retry-After` or 10 minutes, whichever is longer. Network errors
  wait 1, 2, 4, ... minutes, capped at 30, reset by the next success. Other failures (4xx, malformed
  responses) are reported without backoff.

## 10. Places (M3, `scripts/fetch-towns.mjs`, `src/data/towns.ts`)

- `scripts/fetch-towns.mjs` downloads GeoNames `cities15000` and the alternate-name tables of DE,
  AT, CH, LI and LU from pinned URLs, verifies each against a pinned SHA-256, and writes
  `public/places.json`. GeoNames republishes daily, so a refresh means reviewing the new files and
  updating the pins; the generated file is committed.
- Kept places: everything in DE, AT, CH, LI, LU, plus places elsewhere with at least 50 000
  inhabitants. Each place has name, German and English alternate names (home countries only; not
  colloquial or historic), country, coordinates (4 decimals) and time zone. Sorted by population.
- Search folds case and diacritics (ß as ss). Places whose name or alternate name starts with the
  query come first, then those containing it, each in population order; 10 results.
- The file is fetched from the app's own origin when the place search is first opened. Device
  geolocation is offered as an alternative.

## 11. Screens (M4-M8, `src/ui/`)

- **Now**: verdict, explanation, recommended minutes, indoor/outdoor dew point and absolute
  humidity, rain note, wall card, night-risk card, indoor entry, first-run place setup.
  - First run: choose a theme from four preview tiles or use Paper and ink. Continue to place search.
  - No place: place search plus "use current location" (device geolocation, named
    "my location", device time zone). The place can be changed from the header.
  - Indoor values are entered by hand; browsers expose no humidity sensor. Saving a reading stores
    it as the active room's last measurement and adds a `measurement` log entry. Without any room, the
    first reading creates one ("Wohnung" / "Home", 20 m², 2.5 m, standard wall).
  - Outdoor values come from the forecast hour containing the current time. The verdict, minutes,
    water estimate (room volume and calibration) and wall check use them; the night card uses the
    plan's night risk (section 6). Rain shows the hour's precipitation probability.
  - The wall and night cards show the surface humidity on a 0 to 100 % scale with the zone from
    the mold limit (80 %) marked, next to the sentence that states the same values (the scale is
    hidden from assistive technology). The calculator's surface check uses the same scale.
  - The forecast is refreshed on start, every 5 minutes while open, and when the tab becomes
    visible again; the weather service decides whether a request is needed (section 9). Stale or
    missing data shows a notice with the data age and a reload button.
- **Plan**: 24 h dRho chart with rain markers, best hours, night risk.
  - Needs a place, a forecast and an indoor reading; otherwise it points to the Now screen.
  - Summary: the best hour (time, verdict, minutes, how much drier outdoors) and the also-good
    hours (section 6), or a note that no hour in the window dries the room.
  - Chart: one bar per hour, height dRho; drier outdoors goes up in blue, more humid goes down in
    orange (direction carries the sign as well as color). A dashed line marks 0.3 g/m³, night
    hours are shaded, rain hours (>= 50 %) get a drop below the axis, the best hour a filled and
    also-good hours an outlined triangle above the bar. Hour labels every 3 hours. Hovering or
    tapping an hour shows its values in a line below the chart. A legend explains all marks.
  - Table: all hours with time, outdoor temperature and RH, dRho, rain probability and verdict, in
    a collapsible section, so nothing depends on the chart alone.
  - Night risk card as on the Now screen.
  - The table marks the best and also-good rows with the same triangles as the chart (with a text
    alternative), the chart labels its axis unit (g/m³) and outlines the selected hour.
- **Log**: entries with 24 h / all filter, weekly summary (liters, airings, hours above a humidity
  threshold), JSON/CSV export, print stylesheet.
  - Entries newest first. Measurement: time, room, indoor T and RH. Airing: time, room, actual and
    planned minutes, estimated liters, indoor and outdoor T and RH. Filter "last 24 h" (default) or
    "all". Without entries in the filter, an empty state links to the Now screen.
  - Weekly summary over the window `now - 7 d <= time <= now` (an entry exactly 7 days old is
    included), computed from stored entries only (`src/domain/summary.ts`): liters aired out (sum of
    airing liters), number of airings, and hours above the humidity threshold
    (`settings.humidThreshold`, default 60 %). Hours are time-weighted **(derived)**: entries of
    both kinds are grouped by room and sorted by time; each entry with indoor RH strictly above the
    threshold accrues the time until the next entry of the same room (or `now` for the room's last
    entry), at most 12 h; the total is floored to whole hours. The card is labelled "last 7 days".
  - Share line: "about N liters aired out in the last 7 days", via the Web Share API where
    available, otherwise copied to the clipboard.
  - Export: JSON backup (section 8) and CSV of the log (RFC 4180, comma separated, dot decimals,
    ISO 8601 times; columns time, room, type, indoor T, indoor RH, outdoor T, outdoor RH, verdict,
    planned minutes, actual minutes, liters). Files are named `taupunkt-YYYY-MM-DD.json|csv`.
  - Print / PDF: the browser's print dialog with a print stylesheet that hides the app chrome and
    shows a title, creation date and place, a table of the filtered entries (date, room, type,
    indoor and outdoor T/RH, airing minutes and liters) and a footer saying that quantities are
    estimates and naming the weather source.
- **Calculator**: T + RH to dew point, absolute humidity, vapor pressure, plus the surface
  condensation and 80 % mold lines for a given surface temperature.
  - Inputs: air temperature and RH (prefilled from the active room's last reading, else 20 °C and
    50 %), optional surface temperature. Results update while typing; invalid input shows a hint.
  - Results: dew point ("surfaces colder than this get wet"), mold limit temperature (the surface
    temperature at which the air at the surface reaches 80 % RH: es(θ80) = e / 0.8, inverted over
    water at or above 0 °C and over ice below, matching section 5), absolute humidity, vapor
    pressure and saturation vapor pressure.
  - With a surface temperature: RH at that surface (section 5, capped at 100 %) and the mold or
    condensation warning.
- Navigation: a bottom bar with the screens built so far; the screen is kept in the URL hash
  (`#now`, `#calculator`, `#plan`, `#log`, `#settings`) so the browser back button works.
- **Settings**: place, rooms, theme, language, notifications, data export/import, credits.
  - Reached from a gear link in the header (`#settings`), so the bottom bar keeps four entries.
  - Rooms: list with add, edit and delete (the last room cannot be deleted). Fields: name, floor
    area (m²), ceiling height (m), coldest-wall class (section 5), measured surface temperature
    (shown for the `measured` class), calibration factor (shown, with a reset to 1.0). With more
    than one room, the Now screen shows a room picker; the choice is `settings.activeRoomId`.
  - Also: place (opens the place search), weather source, theme, color mode, language, temperature unit,
    notifications and reminders, humidity threshold for the log summary, JSON import (validated,
    replaces data after confirmation), credits and licenses.

## 12. Timer, calibration and reminders (M8)

Session state that is not exported lives under `dp:v1:session`: the running timer, a pending
calibration and the reminder counter.

- Timer: started from the verdict panel when the verdict is `open` or `short`, with the
  recommended minutes. It stores the room, start time, planned minutes and the indoor and outdoor
  air at the start, so it survives a reload. The panel shows a countdown. At the planned time it
  notifies once (system notification when enabled and permitted, otherwise an in-app message) and
  asks to close the window. "Fenster geschlossen" ends it at any time and logs an `airing` entry:
  actual minutes = elapsed time rounded to whole minutes; liters = estimate (section 4, room volume
  and calibration factor, dRho from the stored start air) prorated by elapsed / planned; verdict
  and both airs from the start. "Abbrechen" discards it without a log entry.
- Calibration: ending an airing stores a pending calibration with the room, end time, indoor air at
  the start and the uncalibrated expected liters (same proration). The next indoor reading of that
  room within 2 hours of the end is the post-airing measurement: observed liters = drop in absolute
  humidity from the start reading to this reading times the volume, and the room's factor is
  updated by section 4. The pending calibration is then cleared; later readings do not count.
  _(Improvement over the original, which kept the calibration pending until the next saved reading
  of the room however late: a reading hours after the airing measures the room's drift since then,
  not what the airing removed.)_
- Reminders: evaluated each minute while the app is open and reminders are on. A reminder fires
  when the current forecast hour is daytime, has verdict `open`, and is the plan's best or an
  also-good hour; at most once per hour slot and at most 3 per place-local day. It is shown in the
  app and, when notifications are enabled and permitted, as a system notification. The settings
  state that reminders only work while the app is open. _(Web adaptation. The original set an
  alarm for the single driest daytime hour within the next 1 to 3 hours, which fired only if the
  verdict at that time was still `open`, at most 3 per day, between 07:00 and 22:00 and once per
  hour. Without background execution the web app checks the current hour instead and also accepts
  the plan's also-good hours.)_
- Notifications: the setting `inApp` requests browser permission when switched on; a denied
  permission is shown next to the switch. System notifications go through the service worker
  registration when one exists (required on Android), otherwise through `new Notification`.

## 13. Offline, installation and accessibility (M9)

- Service worker (`src/sw.ts`, `vite-plugin-pwa` in `injectManifest` mode): precaches the app shell
  only (HTML, JS, CSS, icons, manifest), keyed by the build's content hashes and revisions, and
  removes outdated precaches. It does not cache weather requests or `places.json` at runtime; the
  forecast cache and backoff of section 9 stay the only cache for weather. A new build activates at
  once and the page reloads; session state is in `localStorage`, so a running timer survives.
- No push, background sync or periodic sync. Reminders and the timer run only while the app is
  open, as section 12 and the settings say.
- Notifications go through `registration.showNotification` when a registration exists, otherwise
  `new Notification`. Clicking one focuses an open app window, or opens one, at `#now`.
- Manifest: name Taupunkt, German description, `start_url` `./#now`, standalone, own icon (window
  with an open sash and a drop, `assets/icon.svg`, rendered by `scripts/render-icons.sh`).
- Install offer: when the browser fires `beforeinstallprompt`, the Now screen shows a card with
  "Installieren" and "Nicht jetzt". "Nicht jetzt" sets `installDismissed` and the card does not come
  back; Settings shows an "App" section with the install button whenever the browser offers it.
- Accessibility: after navigating between screens, focus moves to the screen's first heading. The
  plan chart is focusable; arrow keys, Home and End select hours, and the selected hour is read from
  a polite live region. Timer completion and reminders appear in an always-present `role="alert"`
  region. The only transition (timer bar) is off with reduced motion. Automated axe checks run on
  every screen in light and dark (`e2e/a11y.spec.ts`), which covers color contrast.

## 14. Open questions

None. The two plan questions raised during M1 (best-hour shape, night-risk hour set) were answered
by the analysis side and are settled in section 6; the answers are recorded as **derived** in the
provenance log of `docs/cleanroom.md`.
