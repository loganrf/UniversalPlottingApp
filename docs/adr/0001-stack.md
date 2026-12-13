# ADR 0001: Application stack

Status: Accepted
Date: 2026-12-13

## Context

The spec (section 11.1) recommends a small TypeScript stack that builds to static files, works offline, and runs the `core` modules in Node for tests. Open questions Q2 (UI framework) and Q3 (almanac source) have recommended answers but no owner decision yet.

## Decision

- TypeScript in strict mode. Vite builds the static files.
- Preact for the UI (Q2 recommendation). It is small, and its components are close to the React-style previews in the design system.
- SVG for the sheet (PLT-20).
- `vite-plugin-pwa` (Workbox) for the service worker and the manifest (APP-01, APP-02). The app asks the user before it reloads for an update (APP-03).
- Fonts come from the `@fontsource` packages. Vite bundles the `woff2` files into the build. The app loads nothing from a CDN (DES-12, DES-13).
- `scripts/build-tokens.mjs` generates `src/ui/tokens.css` from `tokens/tokens.json` (a copy of the design system tokens) and `tokens/app-tokens.json` (app aliases, by reference only) (DES-10).
- Vitest for unit tests. Playwright and axe for end-to-end and accessibility tests (TST-01 to TST-03).
- Almanac: Astronomy Engine 2.1 (MIT), installed in milestone M4 (Q3 recommendation). The app calculates GHA and declination for the Sun, Moon and planets from it. Stars use the catalog in `src/core/celestial/stars.ts` (HYG v4.1 data from Hipparcos, CC BY-SA 4.0), with proper motion, precession, nutation and aberration applied. Unit tests compare the results with 192 PyEphem 4.2.1 values (`scripts/fixtures/make_almanac_fixtures.py`). Known gap: Jupiter and Saturn differ from PyEphem by up to 0.3′; all other bodies are within the CEL-20 limits.

## Consequences

- To change the UI framework, change only `src/app`, `src/sheet` and `src/ui`. The `core` modules have no UI dependency.
- A change to the design system tokens is a copy of `tokens.json` and a rebuild.
