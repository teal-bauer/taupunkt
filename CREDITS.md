# Credits

## Data

- Weather data: [Open-Meteo](https://open-meteo.com/), licensed under
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Optional provider:
  [Bright Sky](https://brightsky.dev/) with data from Deutscher Wetterdienst (DWD), CC BY 4.0.
- Place names, alternate names, coordinates and time zones: [GeoNames](https://www.geonames.org/),
  licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). `public/places.json` is
  derived from the `cities15000` and per-country alternate-name dumps (filtered and reduced).

## Formulas and guidance

- Saturation vapor pressure over water: Magnus form with coefficients from D. Sonntag (1990),
  "Important new values of the physical constants of 1986, vapour pressure formulations based on
  the ITS-90, and psychrometer formulae", Zeitschrift für Meteorologie 40(5).
- Saturation vapor pressure over ice: WMO Guide to Instruments and Methods of Observation
  (WMO-No. 8), annex 4.B.
- Temperature factor fRsi and the 80 % surface humidity mold criterion: DIN 4108-2 and
  DIN EN ISO 13788.
- Airing duration ranges: ventilation guidance of the Umweltbundesamt and co2online.

## Software

- UI and state: [Preact](https://preactjs.com/) and
  [@preact/signals](https://github.com/preactjs/signals), MIT license. Styling:
  [Tailwind CSS](https://tailwindcss.com/), MIT license. Validation: [Zod](https://zod.dev/), MIT
  license.
- Typeface: [Fira Sans](https://github.com/mozilla/Fira) by Carrois Apostrophe and Erik
  Spiekermann for the Mozilla Foundation and Telefonica, SIL Open Font License 1.1
  (`src/fonts/OFL.txt`). Shipped as a Latin subset of the regular and semibold weights.
- Theme typefaces, self-hosted Latin WOFF2 subsets from [Fontsource](https://fontsource.org/):
  [Inter](public/licenses/inter.txt) (variable, 5.3.2), [Lora](public/licenses/lora.txt) and
  [Lato](public/licenses/lato.txt) (5.3.1), SIL Open Font License 1.1;
  [Ubuntu and Ubuntu Mono](public/licenses/ubuntu.txt) (5.3.1), Ubuntu Font Licence 1.0.
- Offline support: [vite-plugin-pwa](https://github.com/vite-pwa/vite-plugin-pwa) and
  [Workbox](https://github.com/GoogleChrome/workbox), MIT license.
- Accessibility tests (development only): [axe-core](https://github.com/dequelabs/axe-core),
  MPL 2.0.

## Behavioural parity

Taupunkt reproduces the observable behavior of the Android app Fensto: the airing decision
thresholds, the airing-minutes table and its dew-point correction, the water estimate and its
calibration, and the wall classes. These are functional parameters, documented as derived in
[docs/cleanroom.md](docs/cleanroom.md). No code, text, assets or data from that app are used.
Fensto and its developer are not affiliated with and do not endorse this project.
