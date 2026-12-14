/**
 * The plot tab of the side panel: the object list (UI-04) and the inputs
 * of the selected object, which the user can edit (TL-11).
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import {
  formatDirection,
  formatLat,
  formatLon,
  parseDirection,
  parseLat,
  parseLon,
  parsePositive,
  type AngleFormat,
} from '../core/geo';
import { POINT_KINDS, describe, isValidTime, type PlotObject, type PointKind } from '../core/plot';
import { Button } from '../ui/components';

interface Props {
  objects: PlotObject[];
  selectedId: string | null;
  angleFormat: AngleFormat;
  saveState: string;
  onSelect(id: string | null): void;
  onUpdate(o: PlotObject): void;
  onErase(id: string): void;
  /** Erase the marked objects in one step. */
  onEraseMany(ids: string[]): void;
  onExport(): void;
  onImport(file: File): void;
  /** Sections after the voyage file, for example the sight log. */
  children?: ComponentChildren;
}

/** A text field that applies its value when it changes and the value is valid. */
function EditField(props: {
  label: string;
  value: string;
  unit?: string;
  parse(text: string): boolean;
  apply(text: string): void;
  error: string;
}) {
  const id = useId();
  const [text, setText] = useState(props.value);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setText(props.value);
    setInvalid(false);
  }, [props.value]);
  const commit = () => {
    if (text === props.value) return;
    if (props.parse(text)) {
      setInvalid(false);
      props.apply(text);
    } else setInvalid(true);
  };
  return (
    <div class={`field${invalid ? ' field-error' : ''}`}>
      <label class="t-label field-label" for={id}>
        {props.label}
      </label>
      <div class="field-box">
        <input
          id={id}
          class="t-data field-input"
          value={text}
          aria-invalid={invalid ? 'true' : undefined}
          aria-describedby={invalid ? `${id}-err` : undefined}
          onInput={(e) => setText((e.currentTarget as HTMLInputElement).value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
          }}
        />
        {props.unit && <span class="field-affix t-data">{props.unit}</span>}
      </div>
      {invalid && (
        <p id={`${id}-err`} class="field-message t-small">
          <span class="alert-shape alert-alarm-shape" aria-hidden="true" />
          {props.error}
        </p>
      )}
    </div>
  );
}

function PositionFields(props: {
  lat: number;
  lon: number;
  fmt: AngleFormat;
  onChange(lat: number, lon: number): void;
}) {
  return (
    <>
      <EditField
        label="LATITUDE"
        value={formatLat(props.lat, props.fmt)}
        parse={(t) => parseLat(t) !== null}
        apply={(t) => props.onChange(parseLat(t)!, props.lon)}
        error="Type a latitude, for example 47 41.2 N."
      />
      <EditField
        label="LONGITUDE"
        value={formatLon(props.lon, props.fmt)}
        parse={(t) => parseLon(t) !== null}
        apply={(t) => props.onChange(props.lat, parseLon(t)!)}
        error="Type a longitude, for example 122 18.7 W."
      />
    </>
  );
}

function TimeField({ o, onUpdate }: { o: PlotObject; onUpdate(o: PlotObject): void }) {
  return (
    <EditField
      label="TIME · UTC · OPTIONAL"
      value={o.time}
      parse={(t) => isValidTime(t.trim())}
      apply={(t) => onUpdate({ ...o, time: t.trim() })}
      error="Type the time as four digits, HHMM, from 0000 to 2359."
    />
  );
}

function ObjectEditor({ o, fmt, onUpdate }: { o: PlotObject; fmt: AngleFormat; onUpdate(o: PlotObject): void }) {
  switch (o.type) {
    case 'line':
      return (
        <div class="field-grid two">
          <PositionFields
            lat={o.start.lat}
            lon={o.start.lon}
            fmt={fmt}
            onChange={(lat, lon) => onUpdate({ ...o, start: { lat, lon } })}
          />
          <EditField
            label="COURSE"
            value={formatDirection(o.course).slice(0, 3)}
            unit="° T"
            parse={(t) => parseDirection(t) !== null}
            apply={(t) => onUpdate({ ...o, course: parseDirection(t)! })}
            error="Type a direction from 000 to 359."
          />
          <EditField
            label="DISTANCE"
            value={o.distance.toFixed(1)}
            unit="nm"
            parse={(t) => parsePositive(t) !== null}
            apply={(t) => onUpdate({ ...o, distance: parsePositive(t)! })}
            error="Type a distance larger than 0."
          />
          <TimeField o={o} onUpdate={onUpdate} />
          <EditField
            label="LABEL BELOW · OPTIONAL"
            value={o.below}
            parse={() => true}
            apply={(t) => onUpdate({ ...o, below: t.trim() })}
            error=""
          />
        </div>
      );
    case 'circle':
      return (
        <div class="field-grid two">
          <PositionFields
            lat={o.center.lat}
            lon={o.center.lon}
            fmt={fmt}
            onChange={(lat, lon) => onUpdate({ ...o, center: { lat, lon } })}
          />
          <EditField
            label="RADIUS"
            value={o.radius.toFixed(1)}
            unit="nm"
            parse={(t) => parsePositive(t) !== null}
            apply={(t) => onUpdate({ ...o, radius: parsePositive(t)! })}
            error="Type a radius larger than 0."
          />
          <TimeField o={o} onUpdate={onUpdate} />
        </div>
      );
    case 'point':
      return (
        <div class="field-grid two">
          <PositionFields lat={o.pos.lat} lon={o.pos.lon} fmt={fmt} onChange={(lat, lon) => onUpdate({ ...o, pos: { lat, lon } })} />
          <KindField value={o.kind} onChange={(kind) => onUpdate({ ...o, kind })} />
          <TimeField o={o} onUpdate={onUpdate} />
          <EditField
            label="NOTE · OPTIONAL"
            value={o.note}
            parse={() => true}
            apply={(t) => onUpdate({ ...o, note: t.trim() })}
            error=""
          />
        </div>
      );
  }
}

function KindField({ value, onChange }: { value: PointKind; onChange(v: PointKind): void }) {
  const id = useId();
  return (
    <div class="field">
      <label class="t-label field-label" for={id}>
        SYMBOL
      </label>
      <select
        id={id}
        class="field-select t-ui"
        value={value}
        onChange={(e) => onChange((e.currentTarget as HTMLSelectElement).value as PointKind)}
      >
        {POINT_KINDS.map((k) => (
          <option key={k.value} value={k.value}>
            {k.label} · {k.name}
          </option>
        ))}
      </select>
    </div>
  );
}

export function PlotPanel(props: Props) {
  const { objects, selectedId, angleFormat, saveState, onSelect, onUpdate, onErase, onEraseMany, onExport, onImport } = props;
  const selected = objects.find((o) => o.id === selectedId) ?? null;
  const fileId = useId();
  // The objects that the user marked to erase together. Keep only the marks of objects that are on the sheet.
  const [marked, setMarked] = useState<ReadonlySet<string>>(new Set());
  const live = objects.filter((o) => marked.has(o.id)).map((o) => o.id);
  const all = objects.length > 0 && live.length === objects.length;
  const allRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (allRef.current) allRef.current.indeterminate = live.length > 0 && !all;
  });
  const mark = (id: string, on: boolean) =>
    setMarked((m) => {
      const next = new Set(m);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  return (
    <div class="side-body">
      {selected && (
        <section aria-labelledby={`${selected.id}-h`}>
          <h3 id={`${selected.id}-h`} class="t-label section-title">
            SELECTED · {describe(selected, angleFormat).title.toUpperCase()}
          </h3>
          <ObjectEditor o={selected} fmt={angleFormat} onUpdate={onUpdate} />
          <div class="row-actions">
            <Button icon="trash" onClick={() => onErase(selected.id)}>
              Erase object
            </Button>
            <Button variant="quiet" onClick={() => onSelect(null)}>
              Clear selection
            </Button>
          </div>
        </section>
      )}
      <section>
        <h3 class="t-label section-title">PLOT · {objects.length} OBJECTS</h3>
        {objects.length === 0 ? (
          <p class="t-small muted">The sheet has no plot objects. Use the pencil, compass or point tool to plot.</p>
        ) : (
          <>
          <div class="object-bulk">
            <label class="checkbox object-check">
              <input
                ref={allRef}
                type="checkbox"
                checked={all}
                onChange={(e) => setMarked(new Set((e.currentTarget as HTMLInputElement).checked ? objects.map((o) => o.id) : []))}
              />
              <span class="t-ui">Mark all</span>
            </label>
            <Button
              compact
              icon="trash"
              disabled={live.length === 0}
              onClick={() => {
                onEraseMany(live);
                setMarked(new Set());
              }}
            >
              {live.length === 0 ? 'Erase marked' : `Erase ${live.length} marked`}
            </Button>
          </div>
          <ul class="object-list" aria-label="Plot objects">
            {objects.map((o) => {
              const d = describe(o, angleFormat);
              return (
                <li key={o.id} class="object-item">
                  <label class="checkbox object-check">
                    <input
                      type="checkbox"
                      aria-label={`Mark ${d.title}`}
                      checked={marked.has(o.id)}
                      onChange={(e) => mark(o.id, (e.currentTarget as HTMLInputElement).checked)}
                    />
                  </label>
                  <button
                    type="button"
                    class={`object-row${o.id === selectedId ? ' is-selected' : ''}`}
                    aria-pressed={o.id === selectedId}
                    onClick={() => onSelect(o.id === selectedId ? null : o.id)}
                  >
                    <span class="t-ui-strong">{d.title}</span>
                    <span class="t-data muted">{d.detail}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          </>
        )}
        <p class="t-small muted state-line" role="status" aria-live="polite">
          {saveState}
        </p>
      </section>
      <section>
        <h3 class="t-label section-title">VOYAGE FILE</h3>
        <div class="row-actions">
          <Button icon="download" onClick={onExport}>
            Export voyage
          </Button>
          <input
            id={fileId}
            class="visually-hidden"
            type="file"
            accept="application/json,.json"
            onChange={(e) => {
              const input = e.currentTarget as HTMLInputElement;
              const file = input.files?.[0];
              if (file) onImport(file);
              input.value = '';
            }}
          />
          <label class="btn btn-secondary file-btn" for={fileId}>
            <span>Import voyage</span>
          </label>
        </div>
      </section>
      {props.children}
    </div>
  );
}
