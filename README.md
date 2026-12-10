# Taupunkt

Ventilation advisor for the browser. It compares indoor air with the outdoor forecast and says
whether airing now dries the room, for how long, and when the coming 24 hours offer better
chances. It also checks the coldest wall for condensation and mould risk.

Static single-page app: no account, no backend, no tracking. State stays in the browser's
`localStorage`; the only network requests are the weather forecast and the place list.

## Development

Requires Node 24 and pnpm 10 (`corepack enable pnpm`).

```sh
pnpm install
pnpm dev          # development server
pnpm check        # typecheck, lint, format check, unit tests, clean-room check
pnpm build        # static build in dist/
```

## Layout

- `src/domain/`: psychrometrics and airing logic, pure and unit-tested
- `src/data/`: storage, weather providers, place data
- `src/ui/`: Preact screens
- `src/i18n/`: German and English strings
- `docs/spec.md`: behaviour specification
- `docs/cleanroom.md`: clean-room process and provenance log
- `PLAN.md`: project plan and milestones

## Licences

See [CREDITS.md](CREDITS.md) for data and formula attribution.
