# UniversalPlottingApp: application specification

Status: Draft 1 for review
Date: 2026-12-13
Source: `README.md`, the SiGe design system, and the deployment requirements from the project owner.

This document uses ASD-STE100 (Simplified Technical English) style. "Must" shows a requirement. "Should" shows a recommendation. Each requirement has an ID (for example, `PLT-03`) so that issues and pull requests can refer to it.

---

## 1. Purpose

UniversalPlottingApp is a web app that you can install on a device. It has two purposes:

1. It is a digital universal plotting sheet (UPS). Navigators use it for celestial and traditional navigation.
2. It is a teaching tool. It helps users understand these navigation methods.

The app shows a UPS that looks and works like the paper sheet. All work on the sheet must translate directly to pen-and-paper navigation. Wizards and utilities help the user do real navigation tasks and learn the methods.

## 2. Scope

### 2.1 In scope

- A UPS that the user can set up for a mid-latitude and a central meridian.
- Plotting tools that copy the paper tools: pencil, eraser, plotter or parallel rule, dividers, and compass.
- Dead reckoning (DR), estimated position (EP), lines of position (LOP), fixes, and running fixes.
- Celestial sight reduction and the intercept method.
- Guided wizards for the most common workflows.
- A learning mode that explains each step.
- Offline operation as an installable Progressive Web App (PWA).
- Desktop, tablet, and phone layouts. Mouse, touch, and stylus input.
- Delivery as a container image on `ghcr.io`, built by GitHub Actions on each tagged release.

### 2.2 Out of scope (version 1)

- Electronic chart display (ENC or raster charts).
- Live GPS or NMEA input. (See section 13, open question Q4.)
- Multi-user accounts and server-side storage.
- Route planning on a Mercator chart.

## 3. Users and use cases

| User | Need |
| --- | --- |
| Offshore navigator | Plot sights and DR quickly at the chart table, with paper as a backup. |
| Student of navigation | Learn the steps of each method and check own paper work. |
| Instructor | Show a method step by step on a projector or a shared screen. |

Primary use cases:

- **UC-1 Set up a sheet.** The user enters a mid-latitude and a central meridian. The app labels the sheet like a paper UPS.
- **UC-2 Plot a DR track.** The user enters course, speed, and time. The app plots DR positions.
- **UC-3 Reduce and plot a sight.** The user enters sight data. The app finds Hc, Zn, and the intercept, then plots the LOP from the assumed position (AP).
- **UC-4 Get a fix or running fix.** The user plots two or more LOPs, advances LOPs for a running fix, and marks the fix.
- **UC-5 Learn a method.** The user follows a wizard in learning mode. The app explains each step and shows the paper equivalent.
- **UC-6 Check paper work.** The user enters own results. The app compares them with its result and shows the difference.

## 4. The plotting sheet

### 4.1 Layout

The sheet must copy the layout of a standard UPS (NGA / DMA VP-OS style):

- `PLT-01` Three printed parallels of latitude, at equal spacing. The center parallel is the mid-latitude.
- `PLT-02` One printed central meridian.
- `PLT-03` A compass rose at the center, with true directions in 1° steps, labeled every 10°.
- `PLT-04` A longitude scale (the oblique scale) in the lower right corner.
- `PLT-05` A latitude scale along the central meridian, in minutes of arc.
- `PLT-06` The latitude scale is fixed. One minute of latitude is one nautical mile (nm).

Confirm the exact sheet proportions against a printed NGA UPS before release. See Q6.

### 4.2 Construction

The paper method draws the meridians from the mid-latitude. The app must do the same, and it must show this construction in learning mode.

- `PLT-10` The user labels the center parallel with a latitude (for example `47° N`). The app labels the other parallels.
- `PLT-11` The app draws the meridians at a spacing of `d · cos(Lm)`, where `d` is the length of 1° of latitude on the sheet and `Lm` is the mid-latitude.
- `PLT-12` In learning mode, the app shows the paper construction step by step: draw a line from the rose center at an angle equal to `Lm`, mark the point where it meets the rose, and drop a vertical line from that point to get the next meridian.
- `PLT-13` The user labels the central meridian with a longitude. The app labels the other meridians.
- `PLT-14` The oblique scale reads minutes of longitude at the mid-latitude.
- `PLT-15` The sheet supports North and South latitudes and East and West longitudes. The labels must increase in the correct direction for each hemisphere.
- `PLT-16` The user can start a new sheet when the track goes off the edge. The app should offer to continue the track on a new sheet with a shifted center.

### 4.3 Rendering

- `PLT-20` Draw the sheet as SVG. SVG stays sharp at all zoom levels and prints cleanly.
- `PLT-21` The sheet is a white "printed stock" surface in every theme, in a 1px `rule` frame (SiGe rule for printed previews). Night theme changes the app frame, not the sheet. Helm theme changes the app frame and the sheet to the Helm palette (see Q1).
- `PLT-22` Pan with one finger or drag, and zoom with pinch, wheel, or the zoom controls. Zoom range: full sheet to 0.1′ of latitude per 10 mm of screen.
- `PLT-23` The cursor readout shows the latitude and longitude under the pointer, in `data` style, for example `47° 41.2′ N  122° 18.7′ W`.

## 5. Plotting tools

The tools copy the paper tools. They must feel like the paper tools, but they may snap to exact values.

| ID | Tool | Function |
| --- | --- | --- |
| `TL-01` | Pencil | Free lines and labeled lines. Lines snap to a typed course, if the user types one. |
| `TL-02` | Eraser | Removes one object. Undo restores it. |
| `TL-03` | Plotter (Weems style) or parallel rule | Measures and transfers a direction. The user can rotate it on the sheet, or lay it over the rose. |
| `TL-04` | Dividers | Measures a distance on the latitude scale, and steps off a distance along a line. |
| `TL-05` | Compass (drawing) | Draws arcs and circles, for distance-off and circles of position. |
| `TL-06` | Point and label | Marks DR, EP, AP, and fix symbols with the time label. |
| `TL-07` | Measure | Shows range and bearing between two points. |

- `TL-10` Symbols follow standard plotting practice: DR as a half circle, EP as a square, fix as a circle, AP as a small dot with a label. Lines get labels for time above and course or Zn below.
- `TL-11` Every object has a time, a type, and the inputs that made it. The user can edit the inputs, and the app moves the object.
- `TL-12` Undo and redo for all actions. At least 100 steps.
- `TL-14` The toolbar has two clearly separate groups. "Tools" has the navigation tools: plotter, dividers and measure (TL-03, TL-04, TL-07). They do not make plot objects. Each button puts its tool on the sheet or takes it off the sheet. The user can drag a tool that is on the sheet with any plot tool. "Plot" has the tools that make, select and erase plot objects: pan and select, pencil, compass, point and eraser. One plot tool is active at a time.
- `TL-15` In the object list, the user can mark more than one object and erase all of them in one step. One undo restores all of them.
- `TL-13` "Exact" and "hand" modes. Exact mode snaps to typed values. Hand mode lets the user place tools freely, to practice the paper skill. The app shows the error against the exact value after the user finishes.

## 6. Navigation functions

### 6.1 Dead reckoning and estimated position

- `NAV-01` Plot a DR position from a start point, true course, speed, and elapsed time.
- `NAV-02` Plot a DR track with legs. Each leg has a course, a speed, and a start time.
- `NAV-03` Apply set and drift to get an EP.
- `NAV-04` Calculate set and drift from a DR position and a fix at the same time.
- `NAV-05` Convert compass headings to true with variation and deviation (the "TVMDC" sequence). Show each step.

### 6.2 Celestial navigation

- `CEL-01` Sight reduction by the intercept method (Marcq St-Hilaire). Inputs: body, date, UTC time, sextant altitude (Hs), index error, height of eye, and DR position.
- `CEL-02` Altitude corrections: index error, dip, refraction, semi-diameter, parallax, and the additional correction for temperature and pressure. Show each correction.
- `CEL-03` Calculate GHA and declination for the Sun, Moon, the navigational planets, and the 57 navigational stars plus Polaris.
- `CEL-04` Choose an assumed position (AP) by the standard rules: whole-degree latitude, and a longitude that gives a whole-degree LHA. The user can also use the DR position.
- `CEL-05` Calculate Hc and Zn. Calculate the intercept `a = Ho − Hc`, labeled Toward (T) or Away (A).
- `CEL-06` Plot the AP, the azimuth line, the intercept, and the LOP perpendicular to the azimuth.
- `CEL-07` Latitude by meridian passage (noon sight) and by Polaris.
- `CEL-08` Time of local apparent noon (LAN) for a DR track.
- `CEL-09` Advance or retire an LOP for a running fix, with the course and distance run.

Accuracy:

- `CEL-20` Almanac values must agree with the published Nautical Almanac to 0.1′ for the Sun, stars, and planets, and to 0.2′ for the Moon, for the years 2000 to 2100.
- `CEL-21` The app must calculate the almanac on the device. It must not need a network connection.
- `CEL-22` The app should use a tested astronomy library with an open license (for example Astronomy Engine, MIT license). Record the choice in an ADR. See Q3.

### 6.3 Traditional (piloting) functions

- `PIL-01` LOP from a bearing to a charted object. The user enters the object position and the bearing.
- `PIL-02` Circle of position from a range.
- `PIL-03` Fix from two or three bearings. Show the "cocked hat" when the lines do not meet.
- `PIL-04` Running fix from two bearings on one object.
- `PIL-05` Doubling the angle on the bow and the special cases (for example 26.5°–45°, 45°–90°).

## 7. Wizards and learning mode

- `EDU-01` Each workflow in section 6 has a wizard. A wizard asks for one input at a time, checks it, and then plots the result.
- `EDU-02` Learning mode adds an explanation to each step. The explanation tells the user what to do on paper and why.
- `EDU-03` Learning mode shows the paper form for sight reduction (a "work form") and fills it line by line. The form layout should follow a common work form, so that the user can copy it to paper.
- `EDU-04` Check mode: the user enters own values at each step. The app marks each value as correct, or shows the correct value and the difference.
- `EDU-05` Example problems. The app includes worked examples with known answers. Sources must allow this use. Bowditch (Pub. 9) and other US government publications are in the public domain.
- `EDU-06` A glossary of terms (AP, Hc, Ho, Zn, LHA, GHA, intercept, and so on). Each term in a wizard links to the glossary.
- `EDU-07` Wizards work as a side panel next to the sheet. The sheet stays visible, so the user sees each plot step happen.

## 8. Data and storage

- `DAT-01` A "voyage" holds sheets, plotted objects, sight records, and logbook entries.
- `DAT-02` Store all data in the browser with IndexedDB. No data goes to the server.
- `DAT-03` Save each change automatically. Show the save state in a state line (SiGe Field autosave pattern).
- `DAT-04` Export and import a voyage as a JSON file with a schema version.
- `DAT-05` Export a sheet as SVG and as PDF, and print it on US Letter and A4. The printout must be usable as a paper plot.
- `DAT-06` Export the sight log as CSV.
- `DAT-07` The data schema must have a version number and migrations from older versions.

## 9. Platform and user interface

### 9.1 Installable web app

- `APP-01` The app is a PWA with a web app manifest and a service worker. Users can "Add to Home Screen" or "Install app".
- `APP-02` After the first load, the app works fully offline. The service worker caches all assets.
- `APP-03` When a new version is available, the app shows a Notice: "Version 1.3.0 is available. Reload to update." It does not reload by itself during work.
- `APP-04` The About dialog shows the app version and the commit, as built into the image.

### 9.2 Devices and layouts

| Width | Layout |
| --- | --- |
| < 600 px (phone) | The sheet fills the screen. Tools are in a bottom toolbar. Wizards open as a full page. |
| 600–1023 px (tablet) | The sheet fills the screen. Tools are in a side toolbar. Wizards open as a full page or a side panel, by orientation. |
| ≥ 1024 px (desktop) | Header, tool bar, sheet, and a SidePanel on the right for wizards and object details. |

- `UI-01` Support mouse, touch, and stylus with Pointer Events. With a drawing tool, a mouse, a stylus, and one finger draw; two fingers pan and zoom. The user can set one finger to pan.
- `UI-02` Touch targets are 44 px or larger on phones and tablets. (SiGe kiosk rules ask for 48 px on fixed touch screens. Use 48 px where the layout allows.)
- `UI-03` Keyboard shortcuts for all tools on desktop. Every control works with the keyboard.
- `UI-04` Accessibility: WCAG 2.2 AA for all app chrome. Wizards and readouts must work with a screen reader. The plot itself is visual, but each object has a text description in the object list.

### 9.3 Units and formats

- `UI-10` Positions in degrees and decimal minutes: `47° 41.2′ N`. The user can select degrees-minutes-seconds.
- `UI-11` Distance in nautical miles, speed in knots, time in UTC with an optional zone time display.
- `UI-12` Directions in degrees true, three digits: `045° T`. Compass directions show `C` or `M`.
- `UI-13` Every value with a unit uses the `data` style.

## 10. Design language (SiGe)

The app uses the SiGe design system, "Application UI" rules. It does **not** use the SiGe brand mark or name.

### 10.1 No brand mark

- `DES-01` Do not show the SiGe mark, the lockup, or the word "SIGE" anywhere in the app, the manifest, the icons, or the image labels.
- `DES-02` The header shows the app name in `h3` only, with no mark beside it.
- `DES-03` Make a new app icon and favicon. Draw it to the SiGe icon construction: straight lines and true circles, square ends, mitered corners. A suggested subject: a compass rose quadrant with a meridian line. It must not look like the SiGe mark (a circle with a horizontal axis and arcs on the right). The icon may use a `signal` fill with black (`on-signal`) linework.

### 10.2 Tokens

- `DES-10` Copy `tokens.json` from the SiGe design system into the repository. Generate CSS custom properties from it at build time. Do not type token values into stylesheets by hand.
- `DES-11` Themes: Paper, Night, and Helm (red night). The default follows the system setting (Paper or Night). A SegmentedControl in Settings offers System, Paper, Night, and Helm. Set `data-theme` on `<html>`. Helm is an approved exception to the SiGe app rule (Q1).
- `DES-12` Fonts: Archivo (`sans`) and IBM Plex Mono (`mono`). Bundle the `woff2` files in the image. Do not load fonts from Google Fonts at run time.
- `DES-13` Load nothing from a CDN at run time. This is also a requirement for offline use.

### 10.3 Rules to apply

- Square corners everywhere. The only curves are true circles (status dots, the compass rose, plot symbols).
- No shadows. Structure with hairline `rule` lines and whitespace. Panels are `paper-raised` with a 1px `rule` border.
- `signal` orange is a fill, used in small amounts: one primary button per view and the 3px current-tab underline. Orange text uses `signal-ink`.
- Controls are 40 px high (`control-h`); 32 px in dense toolbars.
- Selection uses an `ink` fill or a 2px `ink` border, never `signal`.
- Status uses the AlertStates shapes with a word (for example, a large intercept or an old fix). Never color alone, and never `signal` for status.
- Focus: a 2px solid `focus` ring with a 2px offset.
- Motion: 150 ms color and opacity transitions only. Respect `prefers-reduced-motion`.
- Icons: the SiGe icon set (24 px, 2px stroke). Draw missing icons (plotter, dividers, sextant, star) to the same construction. Each icon has a word or an `aria-label`.
- Writing: sentence case, no emoji, no exclamation marks. Buttons are a verb and an object: "Plot LOP", "Reduce sight", "Advance LOP".

### 10.4 Plot colors

The plot is a measurement figure. Use the SiGe Data visualization rules.

- Printed sheet lines (parallels, meridians, rose, scales): `mark-black` at fine weights, like the paper sheet.
- User plot work: `ink` (pencil grey on the white sheet), 2px lines, square caps.
- The current or selected object: `data-1` (signal orange). Other objects stay `ink`. This is the SiGe "one highlight" pattern.
- Construction lines in learning mode (azimuth line, mid-latitude line): `data-2` (sea cyan), dashed.
- Labels are `ink`, never colored like their line.

### 10.5 SiGe components to use

AppHeader (without the mark), Button, Field, SegmentedControl, Dialog, Notice, Menu, SidePanel, Readout (for the cursor position and the current fix), DataTable (sight log, object list), Status, and Tag.

## 11. Architecture

### 11.1 Recommended stack

- TypeScript in strict mode.
- Vite for the build. The output is static files.
- A small UI framework (Preact or Svelte). See Q2.
- SVG for the sheet. No canvas, except as a later performance fix.
- An open-license astronomy library for the almanac (see `CEL-22`).
- `vite-plugin-pwa` (Workbox) for the service worker and manifest.

### 11.2 Modules

| Module | Responsibility |
| --- | --- |
| `core/geo` | Positions, angles, the plane-sailing and mid-latitude formulas. No UI code. |
| `core/celestial` | Almanac, altitude corrections, sight reduction. No UI code. |
| `core/plot` | The plot object model, undo and redo, and serialization. |
| `sheet` | SVG rendering of the UPS and the plot objects. Pointer input. |
| `tools` | Pencil, eraser, plotter, dividers, compass. |
| `wizards` | Step engines and learning-mode text. |
| `ui` | SiGe components, layout, themes. |
| `storage` | IndexedDB, export, import, migrations. |

The `core` modules must have no browser dependency. They must run in Node for tests.

### 11.3 Testing

- `TST-01` Unit tests (Vitest) for all `core` functions. Use worked examples from Bowditch and the Nautical Almanac as fixtures, with the tolerances in `CEL-20`.
- `TST-02` End-to-end tests (Playwright) for each wizard on desktop, tablet, and phone viewports.
- `TST-03` Accessibility checks (axe) in the end-to-end tests.
- `TST-04` CI runs lint, type check, unit tests, and end-to-end tests on every pull request.

## 12. Build, release, and deployment

### 12.1 Container image

- `DEP-01` The image serves the static build with a small web server. Recommended: `nginxinc/nginx-unprivileged` (Alpine). It runs as a non-root user and listens on port 8080.
- `DEP-02` Use a multi-stage Dockerfile: stage 1 builds with Node LTS; stage 2 copies only the static files.
- `DEP-03` Build for `linux/amd64` and `linux/arm64`. arm64 lets users run the app on a Raspberry Pi or a similar computer on board.
- `DEP-04` The web server sets the correct headers:
  - `Cache-Control: no-cache` for `index.html`, `sw.js`, and `manifest.webmanifest`.
  - Long cache (`max-age=31536000, immutable`) for hashed assets.
  - A strict Content Security Policy with no third-party sources.
  - The correct MIME type for `.webmanifest`.
- `DEP-05` A `HEALTHCHECK` and a `/healthz` path that returns `200`.
- `DEP-06` The image has OCI labels: `org.opencontainers.image.source`, `.version`, `.revision`, `.created`, `.licenses`. The labels must not contain SiGe branding.
- `DEP-07` The image needs no environment variables to run. Example:

  ```sh
  docker run -d -p 8080:8080 ghcr.io/loganrf/universalplottingapp:1.0.0
  ```

- `DEP-08` Note for operators: a PWA needs HTTPS to install, except on `localhost`. Put the container behind a TLS reverse proxy for use on other devices.

### 12.2 GitHub Actions

- `CI-01` Workflow `ci.yml` runs on each pull request and each push to `main`: lint, type check, tests, and a container build without push.
- `CI-02` Workflow `release.yml` runs when a tag that matches `v*.*.*` is pushed (for example `v1.2.3`).
- `CI-03` The release workflow:
  1. Checks out the tag.
  2. Runs the tests.
  3. Sets up QEMU and Buildx.
  4. Logs in to `ghcr.io` with `GITHUB_TOKEN` (`packages: write` permission).
  5. Uses `docker/metadata-action` to make the tags `1.2.3`, `1.2`, `1`, and `latest`. Pre-release tags (for example `v1.3.0-rc.1`) do not get `latest`.
  6. Builds and pushes the multi-arch image with `docker/build-push-action`, with build cache.
  7. Passes the version and the commit SHA into the build, for the About dialog (`APP-04`).
- `CI-04` The release workflow should create a GitHub Release with generated notes.
- `CI-05` The workflow should add build provenance (SLSA attestation) to the image.

### 12.3 Versions

- `VER-01` Use Semantic Versioning. The tag `vX.Y.Z` sets the app version. `package.json` must agree with the tag; the release workflow fails if it does not.
- `VER-02` A change to the voyage data schema that needs a migration is a minor version or higher.

## 13. Open questions

| ID | Question | Recommendation |
| --- | --- | --- |
| Q1 | Night use at sea. SiGe reserves the red "Helm" theme for device screens, and app UI must not offer it. But a navigator at a chart table at night needs to keep dark-adapted eyes. | **Decided (2026-12-13):** the owner permits Helm. Helm is a third, opt-in theme for this app only, as an exception to the SiGe rule. The sheet also turns to the Helm palette. |
| Q2 | UI framework: Preact or Svelte. | Preact. It is small and it is close to the React-style components in the design system previews. |
| Q3 | Almanac source: library or own code. | Use Astronomy Engine (MIT). Verify it against the Nautical Almanac in tests (`CEL-20`). |
| Q4 | GPS input. The browser Geolocation API could give a position for a check. | Leave out of version 1. Add later as an optional "check against GPS" feature, off by default. |
| Q5 | Star identification and sight planning (which stars are up at twilight). | Version 2. |
| Q6 | Exact sheet geometry. Printed UPS products differ (for example, the span of latitude and the scale per degree). | Copy the NGA VP-OS sheet. Measure a printed sheet before release. |

## 14. Milestones

| Milestone | Content |
| --- | --- |
| M0 Foundation | Repository setup, tokens pipeline, fonts, CI, Dockerfile, release workflow, empty PWA shell. Tag `v0.1.0` to prove the release path. |
| M1 Sheet | UPS rendering and construction, pan and zoom, cursor readout, themes. |
| M2 Tools | Pencil, eraser, plotter, dividers, compass, symbols, undo, autosave. |
| M3 DR and piloting | Section 6.1 and 6.3 with wizards. |
| M4 Celestial | Section 6.2 with wizards, work form, and almanac tests. |
| M5 Learning | Learning mode, check mode, examples, glossary. |
| M6 Release 1.0 | Export and print, accessibility pass, device testing, `v1.0.0`. |

## 15. References

- Bowditch, *The American Practical Navigator* (NGA Pub. 9). Public domain.
- *The Nautical Almanac* (US Naval Observatory / HM Nautical Almanac Office).
- NGA Universal Plotting Sheet (VP-OS).
- SiGe design system: `README.md`, "Application UI", "Data visualization", and `tokens.json`.
- [Create a universal plotting sheet](https://tdgil.com/create-a-universal-plotting-sheet) (construction method).
- [Plotting sheets, David Burch](https://davidburchnavigation.blogspot.com/2022/05/Plot-Sheets.html) (sheet scale and span).
