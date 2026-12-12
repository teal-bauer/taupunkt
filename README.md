# Taupunkt

Ventilation advisor for the browser. It compares indoor air with the outdoor forecast and says
whether airing now dries the room, for how long, and when the coming 24 hours offer better
chances. It also checks the coldest wall for condensation and mold risk.

Live at <https://teal-bauer.github.io/taupunkt/> (installable; works offline from the last forecast).

Static single-page app: no account, no backend, no tracking. State stays in the browser's
`localStorage`; the only network requests are the weather forecast and the place list. German and
English, light and dark, installable and usable offline.

On first use, pick Coast, Fern, Signal or Apricot, or use the original Paper and ink.
Change the theme in Settings under Display. Color mode follows the device unless you choose
Light or Dark.

| Now                                                | Plan                                                 | Log                                                |
| -------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------- |
| ![Now screen](docs/screenshots/now-light.png)      | ![Plan screen](docs/screenshots/plan-light.png)      | ![Log screen](docs/screenshots/log-light.png)      |
| ![Now screen, dark](docs/screenshots/now-dark.png) | ![Plan screen, dark](docs/screenshots/plan-dark.png) | ![Log screen, dark](docs/screenshots/log-dark.png) |

| Themes                                                  | Calculator                                                       | Settings                                                     |
| ------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------ |
| ![Theme picker](docs/screenshots/themes-light.png)      | ![Calculator screen](docs/screenshots/calculator-light.png)      | ![Settings screen](docs/screenshots/settings-light.png)      |
| ![Theme picker, dark](docs/screenshots/themes-dark.png) | ![Calculator screen, dark](docs/screenshots/calculator-dark.png) | ![Settings screen, dark](docs/screenshots/settings-dark.png) |

## Features

- **Now:** airing verdict (air now, air briefly, keep closed) from indoor and outdoor absolute
  humidity, recommended minutes, water removed per air change, rain note, dehumidifier hint.
- **Wall check:** surface temperature and humidity at the coldest wall from its insulation class
  or a measured value, with mold (80 %) and condensation (100 %) warnings, also for tonight's
  coldest hour.
- **Plan:** the next 24 hours as a chart and table with the best and also-good daytime hours.
- **Timer:** airing countdown with a notification when time is up; the airing is logged and the
  next reading calibrates the room's water estimate.
- **Log:** readings and airings, a 7-day summary, JSON and CSV export, print view, JSON import.
- **Calculator:** dew point, mold limit, absolute humidity and vapor pressures for any air.
- **Rooms:** several rooms with their own volume, wall class and calibration.
- **Reminders:** at most three a day, during good daytime hours, while the app is open.

## Limitations

- Reminders and the timer notification work only while the app is open (in a tab or installed).
  There is no push service; iOS does not run them in the background at all.
- The water quantities are estimates from a simple air-exchange model, calibrated per room by your
  own readings.
- Updates install automatically: when a new version is deployed, the app reloads once on the next
  load. A running timer survives this (session state is in `localStorage`), but an indoor reading
  that is being typed and not yet saved is lost.
- Data lives in one browser on one device. Use the JSON export to move or back it up.

## Development

Requires Node 24 and pnpm 10 (`corepack enable pnpm`).

```sh
pnpm install
pnpm dev          # development server
pnpm check        # typecheck, lint, format check, unit tests, clean-room check
pnpm e2e          # Playwright end-to-end tests against the production build
pnpm build        # static build in dist/
pnpm preview      # serve dist/ locally
pnpm screenshots  # regenerate docs/screenshots/
```

`dist/` is a static site with relative paths; it can be served from any directory. Serve it over
HTTPS so the service worker and notifications work.

Generated assets are committed: `public/places.json` (`node scripts/fetch-towns.mjs`, downloads
GeoNames with pinned SHA-256 hashes) and the icons in `public/` (`scripts/render-icons.sh`, needs
`rsvg-convert`). CI (`.github/workflows/ci.yml`) runs `pnpm check` and `pnpm e2e`. Checks that
need a real device are listed in [docs/manual-matrix.md](docs/manual-matrix.md).

## Layout

- `src/domain/`: psychrometrics and airing logic, pure and unit-tested
- `src/data/`: storage, weather providers, place data
- `src/ui/`: Preact screens
- `src/i18n/`: German and English strings
- `src/sw.ts`: service worker (app shell only)
- `docs/spec.md`: behavior specification
- `docs/cleanroom.md`: clean-room process and provenance log
- `docs/design.md`: visual design, tokens and alternative palettes
- `PLAN.md`: project plan and milestones

## License

Copyright © 2026 Teal Bauer. Licensed under the **GNU Affero General Public License, version 3 or
later** (`AGPL-3.0-or-later`, see [LICENSE](LICENSE)). If you run a modified version as a network
service, you have to offer its source to your users.

See [CREDITS.md](CREDITS.md) for data, formula and software attribution.
