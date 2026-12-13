/** The options bar above the sheet: typed values for the current tool (TL-01, TL-13). */
import { useId } from 'preact/hooks';
import { formatDirection, isValidTimeText, parseDirection, parsePositive } from './validate';
import { POINT_KINDS, type PointKind } from '../core/plot';
import { Button, SegmentedControl } from '../ui/components';
import type { DividersState, PlotterState, ToolId, ToolOptions } from '../tools/tools';

interface Props {
  tool: ToolId;
  options: ToolOptions;
  onChange(patch: Partial<ToolOptions>): void;
  plotter: PlotterState | null;
  dividers: DividersState | null;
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
        />
        {props.unit && <span class="field-affix t-data">{props.unit}</span>}
      </div>
    </div>
  );
}

const bad = (text: string, ok: boolean) => text.trim() !== '' && !ok;

export function ToolOptionsBar({ tool, options, onChange, plotter, dividers, onStepDividers, onPlotterToRose }: Props) {
  if (tool === 'pan' || tool === 'eraser') {
    return (
      <div class="tool-options" role="group" aria-label="Tool options">
        <p class="t-small muted">
          {tool === 'pan'
            ? 'Drag to pan. Click a plot object to select it.'
            : 'Click a plot object to erase it. Undo restores it.'}
        </p>
      </div>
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
  const mode = (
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
  );
  return (
    <div class="tool-options" role="group" aria-label="Tool options">
      {mode}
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
      {tool === 'plotter' && (
        <>
          <SmallField
            label="COURSE"
            value={options.course}
            unit="° T"
            placeholder="Free"
            invalid={bad(options.course, parseDirection(options.course) !== null)}
            onInput={(course) => onChange({ course })}
          />
          <div class="opt-readout">
            <span class="t-label muted">DIRECTION</span>
            <span class="t-data" data-testid="plotter-direction">
              {plotter ? `${formatDirection(plotter.course)} / ${formatDirection(plotter.course + 180)}` : '---° T'}
            </span>
          </div>
          <Button compact onClick={onPlotterToRose}>
            Center on rose
          </Button>
        </>
      )}
      {tool === 'dividers' && (
        <>
          <SmallField
            label="SPREAD"
            value={options.distance}
            unit="nm"
            placeholder="Free"
            invalid={bad(options.distance, parsePositive(options.distance) !== null)}
            onInput={(distance) => onChange({ distance })}
          />
          <div class="opt-readout">
            <span class="t-label muted">SPREAD</span>
            <span class="t-data" data-testid="dividers-spread">
              {dividers ? `${Math.hypot(dividers.b.x - dividers.a.x, dividers.b.y - dividers.a.y).toFixed(1)} nm` : '--.- nm'}
            </span>
          </div>
          <Button compact onClick={onStepDividers}>
            Step off
          </Button>
        </>
      )}
      {tool === 'measure' && <p class="t-small muted">Drag from one point to another to read the range and bearing.</p>}
    </div>
  );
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
