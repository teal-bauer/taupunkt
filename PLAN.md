# Taupunkt — clean-room web reimplementation of Fensto

Static, single-page web app (no backend required, `localStorage` for state) that reimplements the
*behaviour* of the Android app **Fensto** (`de.infinityakhi.fensto` 1.1.0): a ventilation advisor
that compares indoor air with the outdoor forecast and answers "should I air now, and for how long".
Working directory: `~/projects/dewpoint/`.

Status: plan only. No code written yet.

## Decisions (locked)

| Decision | Choice |
|---|---|
| Stack | Vite + **Preact** + TypeScript (strict), Tailwind CSS, Vitest + Playwright, pnpm |
| Scope | Full parity with the original's free and Pro features, **all free** — no ads, no billing, no telemetry |
| Weather | **Open-Meteo** as the default provider, behind a provider interface |
| Name | **Taupunkt** (working name; run a collision check before publishing) |
| Locales | German (primary) + English |

---

## 0. Why clean-room, and what that means here

We have a reverse-engineering analysis of the original APK (`~/Downloads/fensto/REPORT.md` plus the
APK, its extracted split set and the jadx output in `/tmp/fensto-jadx/`). Those are **dirty
artifacts**: they may inform our *understanding of behaviour*, but no byte, string, identifier,
asset or file from them may enter this repository or be copied into its code.

Two-role process, kept in one person's hands by discipline rather than by team separation:

| Role | Input allowed | Output |
|---|---|---|
| Analysis | the original app (behaviour, APK, report), public literature | `docs/spec.md` — behaviour, formulas, thresholds, flows, data model, all re-expressed in our own words with public citations |
| Implementation | `docs/spec.md` only | the app |

Rules that make this auditable:

1. `docs/spec.md` is written **before** the code for that area and never contains decompiled
   identifiers, comments, structure or original strings. Formulas cite public sources (WMO, Sonntag
   1990, DIN 4108-2, UBA/co2online guidance, psychrometric tables).
2. Numeric heuristics that we only learned from the original (decision thresholds, the minutes
   table, the 0.8 correction, the water model, the wall classes) go into the spec as *derived
   behaviour* and are attributed as such in `CREDITS.md` — they are functional facts, not
   expression, and we reproduce them deliberately for behavioural parity.
3. No code is written while the jadx tree is open. If the spec has a gap, it is filled from
   observed behaviour or public sources, never from decompiled code.
4. No original UI text: all German and English strings are newly written. `scripts/banned-phrases.txt`
   holds a short list of distinctive original phrases and a CI check fails if any appears in the repo.
5. No original assets: icon, screenshots, fonts, the town list and the colour scheme are obtained
   or designed independently.
6. No brand reuse: not "Fensto", not the developer's name, no package-id-like identifiers, no
   hardcoded unlock codes, no exported broadcast names from the original. Product name: *Taupunkt*
   (collision check before publishing, fallback kept).
7. No monetisation and no advertising SDK; consequently no ad ID, no consent form, no billing.
8. No telemetry endpoint. The app makes exactly three kinds of network request: weather data,
   (optionally) the town dataset, and nothing else.
9. The dirty artifacts stay outside the repo (`~/Downloads/fensto/`, `/tmp/fensto-jadx/`) and are
   listed in `docs/cleanroom.md` under "not in repository", with their hashes, so provenance is
   reconstructable.
10. `docs/cleanroom.md` records a provenance log: every behavioural fact in the spec, where it came
    from (public citation / observed behaviour / derived), and when it was written.

---

## 1. Product scope

Free web app, all features unlocked, no account, no server-side data.

In scope (parity with the original's free + previously-Pro features):

- **Now** — comfort verdict ("open / short airing / keep shut"), one-sentence explanation, indoor
  and outdoor dew point and absolute humidity, rain note, wall-condensation card, night-risk card.
- **Calculator** — temperature + relative humidity → dew point, absolute humidity, vapour pressure,
  plus the "surfaces colder than the dew point get wet" and "mould limit at 80 % surface RH" lines.
- **Plan** — 24-hour view: when airing actually dries, how much drier outside air is per hour, rain
  markers, best hours, night risk.
- **Log** — airing and measurement entries, 24 h / all filters, weekly summary (litres aired out,
  number of airings, hours above a humidity threshold), JSON/CSV export and print-to-PDF via the
  browser's own print stylesheet.
- **Rooms** — name, floor area, ceiling height (volume), coldest-wall class, optional measured
  surface temperature; multiple rooms.
- **Timer** — airing timer with completion notification, pre-filled with the recommended minutes.
- **Reminders** — "good time to air" reminder while the app is open / installed (see §7 for what
  browsers actually allow).
- **Settings** — place, units, theme, language, notification preference, data export/import,
  attribution/licence screen.

Deliberately out of scope: ads, subscriptions, paywall, telemetry, accounts, native widgets,
background push, any server-side storage.

Optional later (own design choices, clearly marked as improvements, not parity): configurable
mould threshold, a physically better water model with air-change counts, a CO₂/other-input mode,
multi-language metric/imperial handling beyond what is needed.

---

## 2. Technology decisions (locked)

| Area | Choice | Why |
|---|---|---|
| Build | Vite + TypeScript (strict) | no server, matches `~/projects` conventions |
| UI | **Preact** (~4 kB runtime) with `preact/compat` only where a library needs it | same component model as React, far smaller bundle |
| Styling | Tailwind CSS 4 | consistent with `control-tower-ui` |
| State | a small signals/store module over `localStorage` (`@preact/signals`) | no state library, no context boilerplate |
| Charts | hand-rolled SVG bar/line | one chart, avoid a chart dependency |
| Tests | Vitest (unit) + Playwright (E2E, one browser) | fast, standard |
| Lint/format | ESLint + Prettier | as in `control-tower-ui` |
| Package manager | pnpm | present on the machine |
| Hosting | static build on GitHub Pages or Cloudflare Pages | no backend, deployable anywhere |
| PWA | `vite-plugin-pwa` (offline shell + install prompt) | web stand-in for the native app |

The domain layer (§3) stays framework-free TypeScript, so the UI choice is replaceable and the
physics is testable without a renderer.

---

## 3. Architecture

```
src/
  domain/            pure, dependency-free, fully unit-tested
    psychro.ts       saturation vapour pressure, absolute humidity, dew point, vapour pressure
    verdict.ts       delta-rho decision, verdict enum, message keys, rain/dehumidifier flags
    duration.ts      recommended minutes from outdoor temperature + dew-point correction
    water.ts         litres model, per-room calibration factor and its update rule
    wall.ts          surface temperature from fRsi, surface RH, mould/dew warnings
    plan.ts          24 h plan: candidate hours, best hours, night risk
  data/
    storage.ts       versioned localStorage repositories (schema, migrations, quota handling)
    model.ts         Room, LogEntry, Settings, ForecastSnapshot types + zod schemas
    weather/         provider interface + openMeteo.ts, metNorway.ts, brightSky.ts, cache.ts
    towns.ts         lazy-loaded place list + search index
  ui/                Preact components/screens: Now, Plan, Log, Calculator, Settings + shared parts
  i18n/              de.ts, en.ts (newly written strings)
  app.tsx, main.tsx
docs/
  spec.md            behaviour + formulas (the implementation's only allowed input)
  cleanroom.md       protocol, provenance log, dirty-artifact inventory
CREDITS.md           data and formula attribution
scripts/
  fetch-towns.mjs    downloads + verifies the place dataset, generates the app file
  banned-phrases.txt short list for the CI string check
```

Principle: `domain/` has no imports from `data/` or `ui/`, no `Date.now()` inside formulas except
where explicitly injected, and 100 % coverage where the code is physics.

---

## 4. Behaviour spec to implement (summary; full text in `docs/spec.md`)

All formulas and thresholds are reproduced here as *our* specification, with public citations.

**Psychrometrics** (helpers, clamped inputs T ∈ [−30, 50] °C, RH ∈ [1, 100] %):

- saturation vapour pressure (hPa): `e_s(T) = 6.112 · exp(17.62·T / (243.12 + T))` over water;
  `e_s(T) = 6.112 · exp(22.46·T / (272.62 + T))` over ice for T < 0 °C
  (Sonntag 1990 over water, WMO over ice)
- absolute humidity: `ρ = 216.7 · e / (273.15 + T)` g/m³, with `e = e_s(T) · RH/100`
- dew point: `Td = 243.12 · ln(e/6.112) / (17.62 − ln(e/6.112))`

**Verdict** (`verdict.ts`), inputs indoor/outdoor temperature and RH, rain probability:

```
Δρ = ρ_in − ρ_out                              // g/m³, positive = outside drier
Δρ < 0.3                          → KEEP_SHUT
RH_in ≥ 45 % and Δρ ≥ 1.0         → OPEN
otherwise                         → SHORT
dehumidifier hint = KEEP_SHUT and RH_in ≥ 65 %
rain = precipitation probability ≥ 50 %
```

Message variants: SHORT with dry indoor air (< 45 % RH) vs. barely drier outdoor air; KEEP_SHUT
with the dehumidifier hint.

**Recommended airing minutes** (`duration.ts`) from the *outdoor temperature*:
≤ 0 °C → 5, ≤ 5 → 5, ≤ 10 → 10, ≤ 15 → 15, ≤ 20 → 20, > 20 → 25 min;
if the outdoor dew point ≥ 5 °C, multiply by 0.8, minimum 3 min.

**Water estimate** (`water.ts`): `litres ≈ max(Δρ,0) · volume · 0.8 · f / 1000`, with volume in m³
and `f` a per-room calibration factor (default 1.0; clamp 0.2–1.2, updated as
`f ← clamp(0.5·f + 0.5·observed/expected, 0.2, 1.2)` after a post-airing measurement). Timer
completion prorates by `elapsed/planned` clamped to [0, 1]. Documented as a deliberately
conservative "one room-air exchange" estimate; the UI always says "about".

**Wall / mould check** (`wall.ts`): `θsi = T_out + fRsi·(T_in − T_out)` (or a measured surface
temperature), `RH_si = 100 · e(T_in,RH_in) / e_s(θsi)` capped at 100 %, warn at ≥ 80 %.
`fRsi`: 0.55 uninsulated corner, 0.65 old building, 0.70 standard (DIN 4108-2 minimum, default),
0.80 insulated/new, "measured" for an IR reading (fallback 0.70).

**24 h plan** (`plan.ts`): hours in `[now − 1 h, now + 24 h]`; candidate = rain probability < 50 %
and Δρ ≥ 0.3 g/m³; prefer daytime (07:00–21:59) then highest Δρ = best hours; night risk = lowest
outdoor temperature among the remaining night hours, evaluated through the wall check.

**Rooms** and **log** types are our own design (see §5), not a copy of the original's storage format.

---

## 5. State, storage and data

All state lives in `localStorage`, namespaced and versioned, with an explicit migration path:

| Key | Contents | Notes |
|---|---|---|
| `dp:v1:settings` | locale, theme, unit system, place, notification preference, mould threshold override | small |
| `dp:v1:rooms` | rooms: id, name, volume (or area × height), wall class, measured surface temp, calibration factor, last measurement | |
| `dp:v1:log` | airing and measurement entries: timestamp, room id, verdict, T/RH in/out, minutes, litres | capped (e.g. 5 000 entries, oldest rotated out) |
| `dp:v1:cache:forecast:<place>` | ETag/`Expires`/`fetchedAt` + normalised hourly series for offline use | one place at a time for v1 |

- `storage.ts` owns read/write, JSON schema validation (zod), a `schemaVersion` per key, migrations,
  `QuotaExceededError` handling (rotate the log, warn), and multi-tab consistency via the `storage`
  event / `BroadcastChannel`.
- Export/import: one JSON file with all keys + schema version; import is validated and version-migrated.
- No `localStorage` for the place dataset (see §6) — it would blow the ~5 MB quota.
- Nothing personal leaves the device; the only outbound requests are the weather call and the
  one-off place-dataset download (if not shipped in the bundle).

Privacy/security baseline: strict CSP (`default-src 'self'`; `connect-src` limited to the chosen
weather hosts), no third-party scripts, no analytics, no remote fonts (self-hosted or system stack),
no `eval`, no service worker fetching anything but same-origin assets.

---

## 6. Weather and place data

Provider interface `WeatherProvider` returning a normalised hourly series
`{time, temperature, humidity, dewPoint, precipitationProbability}`.

Candidate sources, all verified CORS-open for direct browser use:

| Source | Data | Notes |
|---|---|---|
| **Open-Meteo** (`api.open-meteo.com`) | temperature, RH, dew point, precipitation probability | no key, browser-friendly, CC BY 4.0 attribution — **default (locked)** |
| Bright Sky (`api.brightsky.dev`, DWD) | same fields from DWD observations/ICON-D2 | German-market fit, CC BY 4.0 |
| MET Norway (`api.met.no`, Locationforecast 2.0) | temperature, RH, precipitation probability | what the original uses; `Access-Control-Allow-Origin: *` but `Access-Control-Allow-Headers: Origin` only, and its terms ask for an identifying `User-Agent`, which browsers cannot set — use only via a small caching proxy, or as an opt-in |

Client rules (for politeness and offline use):

- round coordinates to two decimals before sending (~1 km, as the original does);
- never set `If-Modified-Since`/custom headers from JS (they trigger a preflight that these APIs
  reject) — rely on the browser HTTP cache plus our own `localStorage` snapshot with a TTL derived
  from the response `Expires`; on `429`/`5xx` honour `Retry-After` and back off (≥ 10 min);
- keep the last good snapshot and show its age ("offline – forecast from …");
- display attribution in the app and in `CREDITS.md`.

**Place list** — download GeoNames `cities15000` ourselves in a build step
(`scripts/fetch-towns.mjs`, pinned URL + SHA-256, CC BY 4.0), strip it to
`{name, asciiName, altNames, country, lat, lon, population}` and ship a compressed asset
(target < 400 KB) that is fetched lazily and searched in memory. The original's bundled list must
not be reused.

---

## 7. Reminders and notifications — what the web can actually do

Be explicit in the UI, do not promise what the platform cannot deliver:

- With the tab open (or installed as a PWA on desktop/Android), a timer completion and a
  "good time to air" check can notify via the Notifications API, evaluated while the app runs.
- True scheduled background reminders (fires when the app is closed) need Web Push with a server and
  are unreliable/unsupported on iOS Safari. v1: in-app scheduling only, with a documented limitation
  and an optional "keep tab open" mode.
- Rate-limit ourselves the same way a decent app would: at most a few reminders per day, only in
  waking hours, only when the verdict is "open".

---

## 8. Testing and verification

- **Physics unit tests** against independently published values, not against the original app:
  e.g. 20 °C/50 % → Td ≈ 9.25 °C and ρ ≈ 8.61 g/m³; 25 °C/60 % → Td ≈ 16.7 °C; saturation pressure at
  0/10/20/30 °C; the ice branch below 0 °C; monotonicity and range properties; clamping behaviour.
- **Decision-table tests** for `verdict` (every threshold boundary ±ε), `duration` (each temperature
  band, the dew-point correction, the floor), `water` (prorating, calibration clamp), `wall`
  (each fRsi class, the 100 % cap, the 80 % warning), `plan` (rain filtering, daytime preference,
  night risk, empty forecast).
- **Storage tests**: schema validation, migration from older versions, quota rotation, export/import
  round-trip, multi-tab event handling.
- **Weather client tests**: fixture responses for each provider, cache hit/miss, TTL, 304, 429 with
  `Retry-After`, offline fallback rendering.
- **E2E (Playwright)**: first-run flow, enter indoor values, read verdict, start timer, log entry
  appears, plan renders with mocked weather, export produces a valid JSON file.
- **Manual matrix**: Android Chrome, desktop Chrome/Firefox/Safari, iOS Safari (PWA installed).
- **Clean-room CI check**: `banned-phrases.txt` scan + a grep for known original identifiers and the
  original package id; fails the build if anything appears.

---

## 9. Milestones

| # | Milestone | Done when |
|---|---|---|
| M0 | Repo + docs | `git init`, `README`, `docs/spec.md`, `docs/cleanroom.md`, `CREDITS.md`, tooling (Vite/Preact/TS/ESLint/Prettier/Vitest) green on an empty app, name collision check for *Taupunkt* done |
| M1 | Domain | all `domain/*` implemented from the spec, unit tests green (physics reference values, decision tables) |
| M2 | Storage | versioned repositories, migrations, export/import, quota behaviour, tests |
| M3 | Weather | provider interface + Open-Meteo (default) and one alternative, cache/offline/backoff, fixture tests |
| M4 | Now screen | verdict, numbers, rain note, wall and night cards, indoor entry (manual + sensor when available), first-run place setup |
| M5 | Calculator | dew point / absolute humidity / vapour pressure, surface and mould lines |
| M6 | Plan | 24 h plan, chart, best hours, night risk, mocked-weather E2E |
| M7 | Log + export | entries, weekly summary, JSON/CSV export, print stylesheet |
| M8 | Rooms + timer + reminders | multi-room, per-room calibration learning, timer with completion notification, in-app best-hour reminder |
| M9 | PWA + i18n + a11y | offline shell, install prompt, de/en strings, keyboard navigation, contrast, reduced motion |
| M10 | Release | static build, hosted, README with screenshots, CREDITS, clean-room CI check active |

---

## 10. Risks and open questions

- **Parity vs. physics**: the original's water estimate is a conservative single-air-exchange model.
  Keep it for parity, but say plainly in the UI that it is an estimate; optionally offer a more
  physical model as an opt-in.
- **MET Norway terms**: its request-identification requirement cannot be met from a browser. Default
  to Open-Meteo; document any MET use and, if used, route it through a proxy that sets a proper
  `User-Agent`.
- **Place dataset size**: 34 k rows is ~2.5 MB raw. Ship compressed + subset (DE/AT/CH plus
  population threshold) and lazy-load; measure the real transfer size in M3.
- **iOS notifications/PWA**: reminders inside a closed app are not feasible; the UI must say so.
- **Naming/trademark**: do not use the original name. Working name *Taupunkt*; run a collision
  check (app stores, domains, existing weather apps) before publishing and keep a fallback.
- **Legal**: behaviour/algorithm reimplementation with independent data sources and no asset or
  string reuse is the defensible position; keep `docs/cleanroom.md` and the provenance log current.

## 11. Attribution (CREDITS.md)

- Weather: chosen provider (Open-Meteo / DWD Bright Sky / MET Norway), each CC BY 4.0 with its
  required attribution string.
- Place data: GeoNames, CC BY 4.0.
- Formulas: Sonntag 1990 and WMO saturation-vapour-pressure formulations; DIN 4108-2 temperature
  factor concept; DWD/UBA and co2online ventilation guidance as the source of the duration ranges.
- Behavioural parameters (thresholds, minutes table, water model, wall classes) are documented in
  `docs/cleanroom.md` as derived from the original app's observed behaviour.
- No code, strings, assets or data from the original app; the original is not affiliated with and
  does not endorse this project.
