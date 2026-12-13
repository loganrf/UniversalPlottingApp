# UniversalPlottingApp

This is an installable (via the "Add to desktop" or "Install as App") web app for two purposes:

1. Functioning as a digital "universal plotting sheet" (UPS) to aid in celestial/traditional navigation
2. Serve as a teaching tool to enhance user's understanding of these navigation approaches

The application presents a familiar UPS interface that directly translates to pen and paper navigation while providing wizards/utilities to both support real navigation workflows and educate the user.

Works on desktop, tablet, and phone.

See [docs/SPEC.md](docs/SPEC.md) for the application specification.

## Run the container

```sh
docker run -d -p 8080:8080 ghcr.io/loganrf/universalplottingapp:latest
```

Then open <http://localhost:8080>. The image needs no environment variables. It runs as a non-root user and listens on port 8080. `GET /healthz` returns `200`.

A browser installs the app (PWA) only over HTTPS, or on `localhost`. To use the app on other devices, put the container behind a reverse proxy with TLS.

## Develop

You need Node.js 24 or later.

```sh
npm ci
npm run dev        # development server
npm test           # unit tests (Vitest)
npm run lint
npm run typecheck
npm run build      # static files in dist/
npm run test:e2e   # end-to-end tests (Playwright). Run "npm run build" first.
```

If Chromium is already on your computer, set `PW_CHROMIUM_PATH` to its path for `npm run test:e2e` and `npm run icons`.

### Design tokens

`tokens/tokens.json` is a copy of the design system tokens. `tokens/app-tokens.json` holds app aliases (for example the sheet colors), as references to design system tokens. `npm run tokens` makes `src/ui/tokens.css`. Do not type color values into stylesheets.

### App icon

`scripts/icon-source.mjs` holds the icon drawing. Run `npm run icons` to write the icon files into `public/`, then commit them.

## Release

1. Set the new version in `package.json` (for example `npm version 0.2.0 --no-git-tag-version`) and merge it to `main`.
2. Push a tag that agrees with it: `git tag v0.2.0 && git push origin v0.2.0`.

The `Release` workflow then runs the tests and pushes a multi-arch image (`linux/amd64`, `linux/arm64`) to `ghcr.io/loganrf/universalplottingapp` with the tags `0.2.0`, `0.2`, `0` and `latest`. A pre-release tag (for example `v0.3.0-rc.1`) does not get `latest`. The workflow stops if the tag and `package.json` do not agree.

## Data sources

- Sun, Moon and planets: [Astronomy Engine](https://github.com/cosinekitty/astronomy) (MIT).
- Navigational stars: [HYG database](https://github.com/astronexus/HYG-Database) v4.1, from the Hipparcos catalog (ESA), licensed CC BY-SA 4.0. The app uses the positions and proper motions of 58 stars.

## License

GPL-3.0. See [LICENSE](LICENSE).
