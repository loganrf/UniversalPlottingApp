/**
 * The options bar above the sheet: typed values for the current plot tool (TL-01, TL-13),
 * and the controls of the navigation tool that the user used last (TL-03, TL-04).
 */
import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';
import { formatDirection, isValidTimeText, parseDirection, parsePositive } from './validate';
import { POINT_KINDS, type PointKind } from '../core/plot';
import { Button, SegmentedControl } from '../ui/components';
import type { DividersState, InstrumentId, MeasureState, PlotterState, ToolId, ToolOptions } from '../tools/tools';

interface Props {
  tool: ToolId;
  options: ToolOptions;
  onChange(patch: Partial<ToolOptions>): void;
  /** The navigation tool that shows its controls. */
  instrument: InstrumentId | null;
  plotter: PlotterState | null;
  dividers: DividersState | null;
  measure: MeasureState | null;
  onPlotterCourse(course: number): void;
  onDividersSpread(nm: number): void;
  onStepDividers(): void;
  onPlotterToRose(): void;
}

function SmallField(props: {
  label: string;
  value: string;
  unit?: string;
  width?: number;
  invalid?: boolean;
  placeholder?: string;
  onInput(v: string): void;
  /** Called on Enter and when the field loses focus. */
  onCommit?(): void;
}) {
  const id = useId();
  return (
    <div class={`opt-field${props.invalid ? ' field-error' : ''}`}>
      <label class="t-label field-label" for={id}>
        {props.label}
      </label>
      <div class="field-box">
        <input
          id={id}
          class="t-data field-input field-compact"
          style={{ width: `${props.width ?? 96}px` }}
          value={props.value}
          placeholder={props.placeholder}
          aria-invalid={props.invalid ? 'true' : undefined}
          onInput={(e) => props.onInput((e.currentTarget as HTMLInputElement).value)}
          onBlur={props.onCommit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') props.onCommit?.();
          }}
        />
        {props.unit && <span class="field-affix t-data">{props.unit}</span>}
      </div>
    </div>
  );
}

const bad = (text: string, ok: boolean) => text.trim() !== '' && !ok;

export function ToolOptionsBar(props: Props) {
  return (
    <div class="options-stack">
      <div class="tool-options" role="group" aria-label="Tool options">
        <PlotToolOptions {...props} />
      </div>
      {/* A new key for each tool, so that a part-typed value does not go to a different tool. */}
      <InstrumentOptions key={props.instrument ?? ''} {...props} />
    </div>
  );
}

function PlotToolOptions({ tool, options, onChange }: Props): ComponentChildren {
  if (tool === 'pan' || tool === 'eraser') {
    return (
      <p class="t-small muted">
        {tool === 'pan'
          ? 'Drag to pan. Click a plot object to select it. Drag a navigation tool to move it.'
          : 'Click a plot object to erase it. Undo restores it.'}
      </p>
    );
  }
  const time = (
    <SmallField
      label="TIME · UTC"
      value={options.time}
      placeholder="HHMM"
      width={88}
      invalid={!isValidTimeText(options.time)}
      onInput={(time) => onChange({ time })}
    />
  );
  return (
    <>
      <SegmentedControl
        legend="MODE"
        name="plot-mode"
        compact
        options={[
          { value: 'exact', label: 'Exact' },
          { value: 'hand', label: 'Hand' },
        ]}
        value={options.mode}
        onChange={(m) => onChange({ mode: m })}
      />
      {tool === 'pencil' && (
        <>
          <SmallField
            label="COURSE"
            value={options.course}
            unit="° T"
            placeholder="Free"
            invalid={bad(options.course, parseDirection(options.course) !== null)}
            onInput={(course) => onChange({ course })}
          />
          <SmallField
            label="DISTANCE"
            value={options.distance}
            unit="nm"
            placeholder="Free"
            invalid={bad(options.distance, parsePositive(options.distance) !== null)}
            onInput={(distance) => onChange({ distance })}
          />
          {time}
        </>
      )}
      {tool === 'compass' && (
        <>
          <SmallField
            label="RADIUS"
            value={options.radius}
            unit="nm"
            placeholder="Free"
            invalid={bad(options.radius, parsePositive(options.radius) !== null)}
            onInput={(radius) => onChange({ radius })}
          />
          {time}
        </>
      )}
      {tool === 'point' && (
        <>
          <PointKindSelect value={options.pointKind} onChange={(pointKind) => onChange({ pointKind })} />
          {time}
          <SmallField label="NOTE · OPTIONAL" value={options.note} width={120} onInput={(note) => onChange({ note })} />
        </>
      )}
    </>
  );
}

/** A typed value that applies on Enter or when the field loses focus. */
function useTyped(parse: (t: string) => number | null, apply: (n: number) => void) {
  const [text, setText] = useState('');
  const invalid = bad(text, parse(text) !== null);
  const commit = () => {
    const n = parse(text);
    if (n !== null) {
      apply(n);
      setText('');
    }
  };
  return { text, setText, invalid, commit };
}

function InstrumentOptions(props: Props) {
  const { instrument, plotter, dividers, measure } = props;
  const course = useTyped(parseDirection, props.onPlotterCourse);
  const spread = useTyped(parsePositive, props.onDividersSpread);
  if (instrument === 'plotter' && plotter) {
    return (
      <div class="tool-options instrument-options" role="group" aria-label="Plotter">
        <SmallField
          label="PLOTTER COURSE"
          value={course.text}
          unit="° T"
          placeholder={formatDirection(plotter.course).slice(0, 3)}
          invalid={course.invalid}
          onInput={course.setText}
          onCommit={course.commit}
        />
        <div class="opt-readout">
          <span class="t-label muted">DIRECTION</span>
          <span class="t-data" data-testid="plotter-direction">
            {`${formatDirection(plotter.course)} / ${formatDirection(plotter.course + 180)}`}
          </span>
        </div>
        <Button compact onClick={props.onPlotterToRose}>
          Center on rose
        </Button>
      </div>
    );
  }
  if (instrument === 'dividers' && dividers) {
    return (
      <div class="tool-options instrument-options" role="group" aria-label="Dividers">
        <SmallField
          label="DIVIDERS SPREAD"
          value={spread.text}
          unit="nm"
          placeholder={Math.hypot(dividers.b.x - dividers.a.x, dividers.b.y - dividers.a.y).toFixed(1)}
          invalid={spread.invalid}
          onInput={spread.setText}
          onCommit={spread.commit}
        />
        <div class="opt-readout">
          <span class="t-label muted">SPREAD</span>
          <span class="t-data" data-testid="dividers-spread">
            {`${Math.hypot(dividers.b.x - dividers.a.x, dividers.b.y - dividers.a.y).toFixed(1)} nm`}
          </span>
        </div>
        <Button compact onClick={props.onStepDividers}>
          Step off
        </Button>
      </div>
    );
  }
  if (instrument === 'measure' && measure) {
    const dx = measure.b.x - measure.a.x;
    const dy = measure.b.y - measure.a.y;
    const d = Math.hypot(dx, dy);
    return (
      <div class="tool-options instrument-options" role="group" aria-label="Measure">
        <div class="opt-readout">
          <span class="t-label muted">MEASURE · BEARING · RANGE</span>
          <span class="t-data" data-testid="measure-readout">
            {d > 0 ? `${formatDirection((Math.atan2(dx, dy) * 180) / Math.PI)}  ${d.toFixed(1)} nm` : '---° T  --.- nm'}
          </span>
        </div>
        <p class="t-small muted">Drag the ends of the line.</p>
      </div>
    );
  }
  return null;
}

function PointKindSelect({ value, onChange }: { value: PointKind; onChange(v: PointKind): void }) {
  const id = useId();
  return (
    <div class="opt-field">
      <label class="t-label field-label" for={id}>
        SYMBOL
      </label>
      <select
        id={id}
        class="field-select field-compact t-ui"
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
