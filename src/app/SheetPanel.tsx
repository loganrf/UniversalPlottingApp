/**
 * Side panel: the sheet setup (UC-1, PLT-10, PLT-13) and, in learning mode,
 * the paper construction steps (PLT-12).
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useId, useState } from 'preact/hooks';
import { SHEET_LAYOUT, formatDegreeLabel, meridianSpacing, type SheetSetup } from '../core/geo';
import { Button } from '../ui/components';

interface Props {
  setup: SheetSetup;
  sheets: { id: string; label: string }[];
  currentSheet: string;
  selectedPoint: { lat: number; lon: number } | null;
  onSwitchSheet(id: string): void;
  onNewSheet(at: { lat: number; lon: number } | null): void;
  showConstruction: boolean;
  saveState: string;
  onChange(setup: SheetSetup): void;
  onToggleConstruction(on: boolean): void;
  children?: ComponentChildren;
}

interface Draft {
  latDeg: string;
  latHemi: 'N' | 'S';
  lonDeg: string;
  lonHemi: 'E' | 'W';
}

const toDraft = (s: SheetSetup): Draft => ({
  latDeg: String(Math.abs(s.midLat)),
  latHemi: s.midLat < 0 ? 'S' : 'N',
  lonDeg: String(Math.abs(s.centralLon)),
  lonHemi: s.centralLon < 0 ? 'W' : 'E',
});

function parseWhole(v: string, max: number): number | null {
  if (!/^\d{1,3}$/.test(v.trim())) return null;
  const n = Number(v);
  return n <= max ? n : null;
}

function NumberField(props: {
  label: string;
  value: string;
  max: number;
  error?: string;
  hemi: string;
  hemis: [string, string];
  onValue(v: string): void;
  onHemi(h: string): void;
}) {
  const id = useId();
  const errId = `${id}-err`;
  return (
    <div class={`field${props.error ? ' field-error' : ''}`}>
      <label class="t-label field-label" for={id}>
        {props.label}
      </label>
      <div class="field-row">
        <div class="field-box">
          <input
            id={id}
            class="t-data field-input field-number"
            inputMode="numeric"
            value={props.value}
            aria-invalid={props.error ? 'true' : undefined}
            aria-describedby={props.error ? errId : undefined}
            onInput={(e) => props.onValue((e.currentTarget as HTMLInputElement).value)}
          />
          <span class="field-affix t-data">°</span>
        </div>
        <select
          class="field-select t-ui"
          aria-label={`${props.label} hemisphere`}
          value={props.hemi}
          onChange={(e) => props.onHemi((e.currentTarget as HTMLSelectElement).value)}
        >
          {props.hemis.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
      </div>
      {props.error && (
        <p id={errId} class="field-message t-small">
          <span class="alert-shape alert-alarm-shape" aria-hidden="true" />
          {props.error}
        </p>
      )}
    </div>
  );
}

export function SheetPanel(props: Props) {
  const { setup, showConstruction, saveState, onChange, onToggleConstruction } = props;
  const sheetSelectId = useId();
  const [draft, setDraft] = useState<Draft>(() => toDraft(setup));

  useEffect(() => setDraft(toDraft(setup)), [setup.midLat, setup.centralLon]);

  const lat = parseWhole(draft.latDeg, SHEET_LAYOUT.maxMidLat);
  const lon = parseWhole(draft.lonDeg, 180);
  const latError = lat === null ? `Type a whole number of degrees from 0 to ${SHEET_LAYOUT.maxMidLat}.` : undefined;
  const lonError = lon === null ? 'Type a whole number of degrees from 0 to 180.' : undefined;

  const commit = (d: Draft) => {
    setDraft(d);
    const la = parseWhole(d.latDeg, SHEET_LAYOUT.maxMidLat);
    const lo = parseWhole(d.lonDeg, 180);
    if (la === null || lo === null) return;
    onChange({ midLat: d.latHemi === 'S' ? -la : la, centralLon: d.lonHemi === 'W' && lo !== 0 ? -lo : lo });
  };

  const spacing = meridianSpacing(setup);

  return (
      <div class="side-body">
        <section>
          <h3 class="t-label section-title">LABEL THE SHEET</h3>
          <div class="field-grid">
            <NumberField
              label="MID-LATITUDE"
              value={draft.latDeg}
              max={SHEET_LAYOUT.maxMidLat}
              error={latError}
              hemi={draft.latHemi}
              hemis={['N', 'S']}
              onValue={(v) => commit({ ...draft, latDeg: v })}
              onHemi={(h) => commit({ ...draft, latHemi: h as 'N' | 'S' })}
            />
            <NumberField
              label="CENTRAL MERIDIAN"
              value={draft.lonDeg}
              max={180}
              error={lonError}
              hemi={draft.lonHemi}
              hemis={['E', 'W']}
              onValue={(v) => commit({ ...draft, lonDeg: v })}
              onHemi={(h) => commit({ ...draft, lonHemi: h as 'E' | 'W' })}
            />
          </div>
          <p class="t-small muted state-line" role="status" aria-live="polite">
            {saveState}
          </p>
        </section>
        <section>
          <h3 class="t-label section-title">SHEETS · {props.sheets.length}</h3>
          <div class="field">
            <label class="t-label field-label" for={sheetSelectId}>
              CURRENT SHEET
            </label>
            <select
              id={sheetSelectId}
              class="field-select t-ui"
              value={props.currentSheet}
              onChange={(e) => props.onSwitchSheet((e.currentTarget as HTMLSelectElement).value)}
            >
              {props.sheets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <p class="t-small muted">
            When the track goes off the sheet, start a new sheet. Select the last DR position or fix first: the new sheet is
            centered on it, and the point is copied to it.
          </p>
          <div class="row-actions">
            <Button onClick={() => props.onNewSheet(props.selectedPoint)}>
              {props.selectedPoint ? 'New sheet at selected point' : 'New sheet'}
            </Button>
          </div>
        </section>
        <section>
          <h3 class="t-label section-title">SHEET FIGURES</h3>
          <dl class="figures">
            <dt class="t-label">PARALLEL SPACING</dt>
            <dd class="t-data">60.0 nm</dd>
            <dt class="t-label">MERIDIAN SPACING</dt>
            <dd class="t-data" data-testid="meridian-spacing">
              {spacing.toFixed(1)} nm
            </dd>
            <dt class="t-label">1′ LONGITUDE</dt>
            <dd class="t-data">{(spacing / 60).toFixed(3)} nm</dd>
          </dl>
        </section>
        <section>
          <h3 class="t-label section-title">LEARN THE CONSTRUCTION</h3>
          <label class="checkbox t-ui">
            <input
              type="checkbox"
              checked={showConstruction}
              onChange={(e) => onToggleConstruction((e.currentTarget as HTMLInputElement).checked)}
            />
            <span>Show the construction on the sheet</span>
          </label>
          {showConstruction && (
            <ol class="steps t-body">
              <li>
                Label the center parallel {formatDegreeLabel(setup.midLat, 'lat')}. Label the parallels above and below it
                1° apart.
              </li>
              <li>Label the central meridian {formatDegreeLabel(setup.centralLon, 'lon')}.</li>
              <li>
                From the center of the rose, draw a line at {Math.abs(setup.midLat)}° above the horizontal (the
                mid-latitude). Mark the point where it meets the rose.
              </li>
              <li>
                Draw a vertical line through that point. This is the meridian 1° east of the central meridian. Its distance
                from the center is 60 × cos {Math.abs(setup.midLat)}° = <span class="t-data">{spacing.toFixed(1)} nm</span>.
              </li>
              <li>Draw the meridian 1° west at the same distance on the other side.</li>
            </ol>
          )}
        </section>
        {props.children}
      </div>
  );
}
