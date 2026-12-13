/**
 * Wizard UI in the side panel (EDU-01, EDU-02, EDU-07). One input at a
 * time; each answer is checked before the next step.
 */
import { Fragment } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { Position, SheetSetup } from '../core/geo';
import type { PlotObject } from '../core/plot';
import { Button } from '../ui/components';
import { display, nextField, parseField, toText, type FieldText } from './engine';
import type { Values, WizardDef, WizardField } from './types';

interface Props {
  wizards: WizardDef[];
  setup: SheetSetup;
  /** The position of the selected point, if one is selected. */
  selectedPosition: Position | null;
  /** Show the paper step for each input (learning mode). */
  learning: boolean;
  onPlot(objects: PlotObject[]): void;
}

const PLACEHOLDERS: Partial<Record<WizardField['kind'], string>> = {
  time: 'HHMM',
  error: '3 W',
  date: 'YYYY-MM-DD',
  utc: 'HH:MM:SS',
  angle: '35 12.4',
  signed: '+1.5',
};

function StepInput(props: {
  field: WizardField;
  initial: FieldText;
  selectedPosition: Position | null;
  learning: boolean;
  onSubmit(text: FieldText): string | null;
}) {
  const { field, selectedPosition, learning } = props;
  const [text, setText] = useState<FieldText>(props.initial);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  const first = useRef<HTMLInputElement | HTMLSelectElement>(null);

  // Each step has its own instance, so the text starts from `initial`. Only move the focus here.
  useEffect(() => {
    first.current?.focus();
  }, []);

  const submit = (e?: Event) => {
    e?.preventDefault();
    setError(props.onSubmit(text));
  };

  const useSelected = () => {
    if (!selectedPosition) return;
    const t = toText(field, selectedPosition);
    setText(t);
    setError(props.onSubmit(t));
  };

  const errId = `${id}-err`;
  const inputProps = {
    'aria-invalid': error ? ('true' as const) : undefined,
    'aria-describedby': `${id}-help${error ? ` ${errId}` : ''}`,
  };

  return (
    <form class={`wizard-step${error ? ' field-error' : ''}`} onSubmit={submit}>
      <p id={`${id}-help`} class="t-small">
        {field.help}
      </p>
      {learning && field.paper && <p class="t-small paper-step">On paper: {field.paper}</p>}
      {field.kind === 'position' ? (
        <div class="field-grid two">
          <div class="field">
            <label class="t-label field-label" for={`${id}-a`}>
              {field.label} · LATITUDE
            </label>
            <input
              id={`${id}-a`}
              ref={first as never}
              class="t-data field-input"
              value={text.a}
              placeholder="47 41.2 N"
              onInput={(e) => setText({ ...text, a: (e.currentTarget as HTMLInputElement).value })}
              {...inputProps}
            />
          </div>
          <div class="field">
            <label class="t-label field-label" for={`${id}-b`}>
              {field.label} · LONGITUDE
            </label>
            <input
              id={`${id}-b`}
              class="t-data field-input"
              value={text.b}
              placeholder="122 18.7 W"
              onInput={(e) => setText({ ...text, b: (e.currentTarget as HTMLInputElement).value })}
              {...inputProps}
            />
          </div>
        </div>
      ) : field.kind === 'choice' ? (
        <div class="field">
          <label class="t-label field-label" for={`${id}-a`}>
            {field.label}
          </label>
          <select
            id={`${id}-a`}
            ref={first as never}
            class="field-select t-ui"
            value={text.a}
            onChange={(e) => setText({ ...text, a: (e.currentTarget as HTMLSelectElement).value })}
          >
            {field.choices?.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div class="field">
          <label class="t-label field-label" for={`${id}-a`}>
            {field.label}
          </label>
          <div class="field-box">
            <input
              id={`${id}-a`}
              ref={first as never}
              class="t-data field-input field-number"
              inputMode={field.kind === 'number' || field.kind === 'direction' ? 'decimal' : 'text'}
              value={text.a}
              placeholder={PLACEHOLDERS[field.kind] ?? ''}
              onInput={(e) => setText({ ...text, a: (e.currentTarget as HTMLInputElement).value })}
              {...inputProps}
            />
            {field.unit && <span class="field-affix t-data">{field.unit}</span>}
          </div>
        </div>
      )}
      {error && (
        <p id={errId} class="field-message t-small">
          <span class="alert-shape alert-alarm-shape" aria-hidden="true" />
          {error}
        </p>
      )}
      <div class="row-actions">
        <Button type="submit" variant="secondary">
          Next step
        </Button>
        {field.kind === 'position' && selectedPosition && (
          <Button variant="quiet" onClick={useSelected}>
            Use selected point
          </Button>
        )}
      </div>
    </form>
  );
}

function RunWizard(props: {
  def: WizardDef;
  setup: SheetSetup;
  selectedPosition: Position | null;
  learning: boolean;
  onPlot(objects: PlotObject[]): void;
  onClose(): void;
}) {
  const { def, setup } = props;
  const [values, setValues] = useState<Values>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [plotted, setPlotted] = useState(false);
  const fields = def.fields(values);
  const current = editing ? fields.find((f) => f.id === editing) ?? null : nextField(fields, values);
  const done = current === null;
  const result = done ? def.compute(values, { setup }) : null;
  const titleId = useId();

  const submit = (field: WizardField, text: FieldText): string | null => {
    const r = parseField(field, text);
    if (!r.ok) return r.error;
    setValues((v) => ({ ...v, [field.id]: r.value }));
    setEditing(null);
    setPlotted(false);
    return null;
  };

  return (
    <section class="wizard" aria-labelledby={titleId}>
      <div class="wizard-head">
        <p class="t-label eyebrow">WIZARD · {def.refs}</p>
        <h3 id={titleId} class="t-h3">
          {def.title}
        </h3>
        <p class="t-small muted">{def.summary}</p>
      </div>
      <ol class="wizard-steps">
        {fields.map((f, i) => {
          const v = values[f.id];
          const isCurrent = current?.id === f.id;
          return (
            <li key={f.id} class={`wizard-row${isCurrent ? ' is-current' : ''}`} aria-current={isCurrent ? 'step' : undefined}>
              <div class="wizard-row-head">
                <span class="t-label muted">
                  {i + 1}. {f.label}
                </span>
                {v !== undefined && !isCurrent && (
                  <span class="wizard-answer">
                    <span class="t-data">{display(f, v)}</span>
                    <button type="button" class="btn-link t-small" onClick={() => setEditing(f.id)} aria-label={`Change ${f.label}`}>
                      Change
                    </button>
                  </span>
                )}
              </div>
              {isCurrent && (
                <StepInput
                  field={f}
                  initial={toText(f, v)}
                  selectedPosition={props.selectedPosition}
                  learning={props.learning}
                  onSubmit={(t) => submit(f, t)}
                />
              )}
            </li>
          );
        })}
      </ol>
      {result && (
        <div class="wizard-result" role="region" aria-label="Result">
          {result.error ? (
            <p class="field-message t-ui">
              <span class="alert-shape alert-alarm-shape" aria-hidden="true" />
              {result.error}
            </p>
          ) : (
            <>
              <h4 class="t-label section-title">RESULT</h4>
              <dl class="figures" data-testid="wizard-result">
                {result.lines.map((l) => (
                  <Fragment key={l.label}>
                    <dt class="t-label">{l.label}</dt>
                    <dd class="t-data">{l.value}</dd>
                  </Fragment>
                ))}
              </dl>
              <h4 class="t-label section-title work-title">THE WORK</h4>
              <ol class="steps t-body">
                {result.work.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ol>
              <div class="row-actions">
                {result.plot && !plotted && (
                  <Button
                    variant="primary"
                    onClick={() => {
                      props.onPlot(result.plot!);
                      setPlotted(true);
                    }}
                  >
                    {result.plotLabel ?? 'Plot'}
                  </Button>
                )}
                {plotted && <p class="t-small muted" role="status">Plotted on the sheet.</p>}
                {result.next && (
                  <Button
                    onClick={() => {
                      setValues(result.next!.values);
                      setPlotted(false);
                    }}
                  >
                    {result.next.label}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      )}
      <div class="row-actions">
        <Button variant="quiet" onClick={() => (setValues({}), setEditing(null), setPlotted(false))}>
          Start again
        </Button>
        <Button variant="quiet" onClick={props.onClose}>
          Close wizard
        </Button>
      </div>
    </section>
  );
}

export function WizardPanel({ wizards, setup, selectedPosition, learning, onPlot }: Props) {
  const [active, setActive] = useState<string | null>(null);
  const def = wizards.find((w) => w.id === active);
  if (def) {
    return (
      <div class="side-body">
        <RunWizard
          key={def.id}
          def={def}
          setup={setup}
          selectedPosition={selectedPosition}
          learning={learning}
          onPlot={onPlot}
          onClose={() => setActive(null)}
        />
      </div>
    );
  }
  const groups = [...new Set(wizards.map((w) => w.group ?? 'WIZARDS'))];
  return (
    <div class="side-body">
      {groups.map((g) => (
        <section key={g}>
          <h3 class="t-label section-title">{g}</h3>
          <ul class="object-list" aria-label={`${g.charAt(0)}${g.slice(1).toLowerCase()} wizards`}>
            {wizards
              .filter((w) => (w.group ?? 'WIZARDS') === g)
              .map((w) => (
                <li key={w.id}>
                  <button type="button" class="object-row" onClick={() => setActive(w.id)}>
                    <span class="t-ui-strong">{w.title}</span>
                    <span class="t-small muted">{w.summary}</span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
