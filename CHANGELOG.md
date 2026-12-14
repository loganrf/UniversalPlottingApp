# Changelog

## 1.1.0

### New

- Navigation tools on the sheet (TL-14): the plotter, dividers and measure buttons now put the tool on the sheet, or take it off the sheet. A new tool goes near the center of the view. Shortcuts R, D and M do the same.
- You can drag a tool that is on the sheet with any plot tool, as on paper. Drag the plotter body to move it and an end to turn it. Drag a dividers leg to open it and the hinge to move it. Drag an end of the measure line.
- The controls of the last tool that you used show in a second row above the sheet: a typed plotter course, a typed dividers spread, Step off, Center on rose, and the measure bearing and range.
- The toolbar has two separate groups: TOOLS (plotter, dividers, measure) and PLOT (pan and select, pencil, compass, point, eraser).
- Erase more than one object (TL-15): in Plot > object list, mark objects or Mark all, then Erase marked. One undo restores all of them.

### Fixes

- iPhone and iPad: the page no longer zooms in when you tap a text field, for example TIME · UTC. On a touch screen, text fields now use 16 px text. iOS zooms the page for smaller text and does not zoom back. You can still zoom the page with two fingers.

### Changes

- You no longer make the plotter, dividers or measure line with a drag on the sheet. Put the tool on the sheet with its button, then drag it.

## 1.0.2

### Fixes

- Touch: with a drawing tool, one finger now draws and places markers. Before, a finger only panned the sheet unless you changed a setting. Two fingers pan and zoom. Settings > Finger on the sheet > Pans gives the old stylus-only drawing.
- Sheet margins: the oblique longitude scale, its labels and its caption are now inside the sheet frame.
- Pan limits: you can no longer pan the sheet away from the view. When you zoom in, the view stays on the sheet plus a small margin. Before, the sheet edge could go to the center of the screen.
- Phone: the tool hint text wraps next to the tool options.

## 1.0.1

### Fixes

- Release workflow: the build provenance step runs only in a public repository. In a private repository it stopped the release before the GitHub Release step.
- The "ready to work offline" message no longer replaces a notice that is on the screen, for example the hand-mode error (TL-13).

## 1.0.0

The first release. It has all the milestones of [docs/SPEC.md](docs/SPEC.md).

### Sheet and app

- Universal plotting sheet in SVG: labeled parallels and meridians for any mid-latitude, compass rose, latitude scale, and oblique longitude scale. Optional construction lines.
- Paper, Night and Helm (red) themes. Installable app (PWA) that works offline.
- More than one sheet in a voyage. Start a new sheet at a point to continue the track.

### Plotting tools

- Pencil, eraser, point, compass (circle), dividers with step-off, parallel plotter, and measure.
- Exact mode (typed course and distance) and hand mode.
- Undo and redo (200 steps). Autosave in the browser. Voyage export and import as JSON.

### Wizards

- Piloting: DR track, EP, set and drift, compass and true (TVMDC), bearing LOP, range circle, fix from 2 or 3 LOPs, running fix, bow and beam bearing.
- Celestial: reduce a sight (Sun, Moon, planets, 58 navigational stars), latitude by noon sight, latitude by Polaris, time of local apparent noon, advance an LOP.
- Almanac from Astronomy Engine and the HYG star catalog, tested against 192 PyEphem values.

### Learning

- Learning mode: the paper step for each input, and the work for each result.
- Sight reduction work form that fills line by line.
- Check mode: type your own results, and the app marks each one.
- Six worked examples with known answers. Glossary with links from the wizard text.

### Print and export

- Print the sheet on US Letter or A4, or export it as SVG or PDF.
- Sight log, with CSV export.

### Known limits

- Jupiter and Saturn differ from the PyEphem reference by up to 0.3′. All other bodies are within the CEL-20 limits.
- The sheet proportions follow the spec defaults (Q6). Compare them with a printed sheet before you depend on them.
