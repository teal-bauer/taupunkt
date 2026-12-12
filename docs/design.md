# Design

Taupunkt should read like a measuring instrument for building physics: a hygrometer's dial, a
form from a building survey, a page of a ventilation log. Calm, precise, dense with readings and
unhurried about them. Base tokens and components live in `src/index.css`. `src/designs.css`
contains the theme overrides and the picker, with artwork in `assets/`.

## Choosing a theme

The first visit to Now shows four large buttons. Each uses the display face and illustration of
its theme. A fifth text option keeps the original Paper and ink. A choice is saved immediately,
before place selection. Settings offers the same choices, with a check mark and `aria-pressed` on
the active one. Light, dark and device color modes work independently of the theme.

- Coast uses Inter, cobalt readouts, a cyan start button and wind lines.
- Fern pairs Lora headings with Lato text and a green casement illustration.
- Signal uses Inter and Ubuntu Mono with a high-contrast timer, ruled fields and chartreuse accents.
- Apricot uses Ubuntu, plum text, rounded controls and a view through an open window.

The illustrations appear on the open verdict. Short airing and keep closed retain distinct window
icons. The service worker precaches all theme assets, including the Latin WOFF2 fonts. Print uses
the base layout without the illustrations.

## Paper and ink

Paper and ink. The background is the gray of recycled office paper, the text a warm near-black
like iron-gall ink, and the dark theme is the same pair inverted into warm charcoal. There are no
cards with shadows. Sections are separated by a single hairline rule, and the only raised surface
is the readout: a lighter sheet with a 3 px rule along its top edge, used for the verdict, the
running timer and the best hour of the plan. The rule and the headline take the verdict's tone
(green for air now, ochre for air briefly, slate for keep closed), so the color that carries the
meaning is also the only strong color on the screen.

There is one accent, a blue-black writing ink. It marks keyboard focus, links, the current screen
in the navigation and the hour selected in the chart. Everything else that is colored carries a
meaning: verdict tones, the warning red, and the chart's blue (outside air drier) and orange
(outside air wetter).

Readings are set in tabular lining figures so columns line up, with the unit a step smaller and in
the secondary ink color, so the number reads first. Field labels, column heads and the labels of
the weekly figures are real small capitals from the font, with units and abbreviations kept in
their own case (`g/m³` stays lowercase, `°C` stays a capital C).

Scales are the recurring instrument motif, and each one shows a quantity:

- the timer is a bar with one segment per planned minute;
- the wall and night cards and the calculator's surface check show the surface humidity on a
  0 to 100 % scale with the mold zone from 80 % tinted;
- the plan chart is drawn like a recorder strip: hairline grid, square bars, night hours shaded.

Icons are drawn with the same pen as the casement window: 2.25 px strokes on a 64 px grid, round
joins, no fills. The window stands on a sill, the settings gear is an outline. The app icon is the
same window in ink on paper with the drop in the accent blue.

### Type

Fira Sans (SIL Open Font License 1.1, by Carrois and Spiekermann, Berlin), regular 400 and
semibold 600, self-hosted and subset to Latin (about 21 kB per weight as WOFF2). It earns its
place by providing true small capitals and tabular figures in every browser, which the system
fonts do not reliably do, and by giving the app one consistent voice instead of Roboto on Android,
Segoe on Windows and San Francisco on Apple devices. System fonts remain the fallback.

| Token            | Size                                    | Use                                       |
| ---------------- | --------------------------------------- | ----------------------------------------- |
| `--text-label`   | 13 px, small caps, 0.05em tracking, 600 | field labels, column heads, figure labels |
| `text-sm`        | 14 px                                   | notes, secondary lines, tables            |
| body             | 16 px, line height 1.5                  | running text                              |
| `text-lg`        | 18 px                                   | verdict explanation, numeric input        |
| `--text-title`   | 21 px, 600                              | section titles, wordmark                  |
| `--text-figure`  | 28 px, 600                              | screen titles, weekly figures             |
| `--text-display` | 36 px, 600                              | verdict, best hour                        |
| `--text-reading` | 48 px, 600                              | timer countdown                           |

The wordmark is the app name in small caps with 0.08em tracking, like the name plate on an
instrument.

### Color tokens

Text contrast is at least 4.5:1 for every text color on paper, on the sheet and on each tone's
tint; field borders (`rule`) reach 3:1 against both surfaces. The a11y E2E test checks the
rendered screens with axe in both themes.

| Token                  | Light                 | Dark                  | Use                                              |
| ---------------------- | --------------------- | --------------------- | ------------------------------------------------ |
| `paper`                | `#ebe9e2`             | `#1c1a17`             | page background, `theme-color`                   |
| `sheet`                | `#f7f6f2`             | `#25231f`             | readouts, fields, navigation bar                 |
| `ink`                  | `#22201b`             | `#ebe6db`             | text, primary button, zero line                  |
| `mute`                 | `#5c584f`             | `#a59e90`             | secondary text, labels, units                    |
| `line`                 | `#cdc9bd`             | `#3b3731`             | hairline rules, scale track                      |
| `rule`                 | `#8a857a`             | `#7a7468`             | field and button outlines                        |
| `night`                | `#dedbd2`             | `#2a2723`             | night hours in the chart                         |
| `accent`               | `#1f4f86`             | `#94b8e3`             | focus ring, links, current screen, selected hour |
| `open` / `open-tint`   | `#2c6636` / `#dce3d6` | `#8ccb98` / `#232a22` | verdict "air now", confirmations                 |
| `short` / `short-tint` | `#875608` / `#e6dfcf` | `#e1b062` / `#2e281d` | verdict "air briefly", stale data, timer done    |
| `shut` / `shut-tint`   | `#46546a` / `#dedfdc` | `#adbacb` / `#262729` | verdict "keep closed"                            |
| `warn` / `warn-tint`   | `#a2351f` / `#ecdcd3` | `#f1947b` / `#33231e` | mold, condensation, rain, errors                 |
| `drier`                | `#3f73ad`             | `#6f9fd8`             | chart: outside air drier                         |
| `wetter`               | `#bf6418`             | `#df8a3f`             | chart: outside air wetter                        |

Print overrides the palette with white paper and black ink whatever the screen theme, with 16 by
14 mm page margins.

### Shape and spacing

| Token              | Value                                                             | Use                                            |
| ------------------ | ----------------------------------------------------------------- | ---------------------------------------------- |
| `--radius-control` | 3 px                                                              | fields, buttons, segmented control             |
| `--radius-sheet`   | 4 px                                                              | readouts (bottom corners), notes, empty states |
| readout rule       | 3 px top border in the tone                                       | readouts                                       |
| section rhythm     | 28 px between sections, 16 px under the rule, 12 px between parts | all screens                                    |
| touch targets      | 44 px minimum height (36 px for small secondary buttons)          | controls                                       |

### Component classes

| Class                                                                   | What it is                                                                        |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `.section`, `.section-title`, `.screen-title`                           | hairline-separated section and its headings                                       |
| `.readout` with `.tone-open`, `.tone-short`, `.tone-shut`, `.tone-warn` | the one strong surface per screen; `.text-tone` colors text in the current tone   |
| `.note` with a tone                                                     | tinted notice strip: rain, stale weather, mold, import result                     |
| `.empty`                                                                | dashed outline for a state that has no content yet, with the action that fills it |
| `.label`, `caps()`                                                      | small-cap label; `caps()` keeps units in their case                               |
| `.reading`, `.unit`, `<Reading>`                                        | tabular figures; the unit after a value                                           |
| `.field`, `.field-reading`, `.field-file`                               | inputs, numeric inputs, file picker                                               |
| `.button`, `.button-quiet`, `.button-small`, `.link`                    | primary, secondary, compact, inline                                               |
| `.segmented`                                                            | two or three exclusive options in one outline                                     |
| `.data-table`, `.data-table-compact`, `.num`                            | compact table, right-aligned numbers                                              |
| `.reading-row`                                                          | label and value on one line with an optional note below                           |
| `.scale`, `.scale-mark`                                                 | the surface humidity scale                                                        |

## Alternative palettes

Both keep the semantic tones and their meaning; only the neutrals and the accent change. Swapping
means replacing the values in `@theme` and `.dark` in `src/index.css`, the two chevron colors in
the `select.field` data URIs, `theme-color` in `index.html` and `vite.config.ts`, and the icon
colors in `assets/` (then `scripts/render-icons.sh`). All text colors below were checked at 4.5:1
or more against paper, sheet and their tints.

### Graphite (monochrome)

Neutral gray paper without warmth, and no separate accent: focus, links and the current screen use
the ink. The verdict tones become the only color in the interface. Stricter and more technical.

| Token                    | Light                  | Dark                   |
| ------------------------ | ---------------------- | ---------------------- |
| `paper`                  | `#e8e8e5`              | `#191a1a`              |
| `sheet`                  | `#f5f5f3`              | `#222424`              |
| `ink`                    | `#1d1e1e`              | `#e6e7e3`              |
| `mute`                   | `#575a59`              | `#a0a39e`              |
| `line`                   | `#c9cac5`              | `#373938`              |
| `rule`                   | `#80837e`              | `#767974`              |
| `night`                  | `#dcdcd8`              | `#262727`              |
| `accent`                 | `#1d1e1e` (= ink)      | `#e6e7e3` (= ink)      |
| `open-tint`              | `#d7dcd5`              | `#232a25`              |
| `short-tint`             | `#dfdbd1`              | `#2b2820`              |
| `shut-tint`              | `#d9dbda`              | `#26282a`              |
| `warn-tint`              | `#e2d8d3`              | `#2c2523`              |
| tones, `drier`, `wetter` | as in the main palette | as in the main palette |

### Parchment and petrol

Warmer, yellower paper with a brown-black ink, and a petrol accent that sits between the chart
blue and the verdict green. Softer and more archival.

| Token          | Light                 | Dark                  |
| -------------- | --------------------- | --------------------- |
| `paper`        | `#efe8d9`             | `#1f1a14`             |
| `sheet`        | `#faf6ed`             | `#29231b`             |
| `ink`          | `#2a2118`             | `#efe6d6`             |
| `mute`         | `#625646`             | `#ac9f8a`             |
| `line`         | `#d7ccb6`             | `#40372b`             |
| `rule`         | `#8c7f69`             | `#7f735f`             |
| `night`        | `#e5ddcb`             | `#2c251c`             |
| `accent`       | `#1c5a69`             | `#86c3d0`             |
| `open` / tint  | `#2f6430` / `#dedcca` | `#93c98f` / `#292a1f` |
| `short` / tint | `#83500a` / `#e5dac6` | `#e3ad5e` / `#31271b` |
| `shut` / tint  | `#4b5563` / `#e0dbce` | `#b3bccb` / `#2c2924` |
| `warn` / tint  | `#9e3320` / `#e8d8c8` | `#ef957c` / `#32251d` |
| `drier`        | `#356f9e`             | `#72a3d3`             |
| `wetter`       | `#b85e14`             | `#e08c42`             |

## What this design avoids

Deliberately left out, because they are what a generated interface looks like regardless of its
subject:

- purple or indigo gradients, gradient washes and gradient borders;
- neon accents on black, glow shadows, pure black dark mode;
- glass effects, backdrop blur, blur blobs, noise, waves, dot grids and blob shapes;
- emoji or ornament as icons or bullets, and text glyphs (such as triangles) standing in for
  drawn marks;
- a centerd hero with marketing copy, testimonials, social proof;
- rounded pills, large radii on every surface, a drop shadow under every card;
- the stock Tailwind look (slate background, indigo button, `shadow-sm` cards);
- the icon, bold heading and one-line blurb repeated as a page pattern;
- tracked capitals as an eyebrow above every heading (small caps are used only for labels that
  name a value, a field or a column), middle-dot meta strings, monospace data labels, arrows
  appended to buttons;
- decorative motion. What moves: the timer bar advances once a second, the hour-table chevron turns
  when it is opened, and both stop under `prefers-reduced-motion`.

Slop caught in the first pass and undone before review:

- Small capitals applied to whole labels turned `g/m³` into "G/M³" and `°C` into a small "c":
  wrong units on a measurement display. Units and abbreviations now keep their own case.
- A small blue square in front of "outside 5.7 g/m³ drier" was meant to echo the chart bars and
  read as a colored bullet. Removed.
- Mold and condensation warnings set as bold red paragraphs shouted on every screen. They are now
  tinted warning strips in ink, with the scale above them showing how far over the limit the wall
  is.
- Rounded bar tops in the chart, a stock charting default. The bars are square now.
- The legend used the characters ▼ and ▽, which the font does not contain and which fell back to
  another typeface. They are drawn SVG marks matching the chart now.
- Screen headings that receive focus after navigation showed a focus box around the title. The
  ring stays on every control; headings are not controls.
- Considered and dropped: a colored left border on notices (a generic callout), icons in the
  bottom navigation (four text labels are clearer), a tinted background on the whole verdict
  readout (the tone in the top rule and headline is enough).
