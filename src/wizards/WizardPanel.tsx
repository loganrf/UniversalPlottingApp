/**
 * Wizard UI in the side panel (EDU-01, EDU-02, EDU-07). One input at a
 * time; each answer is checked before the next step.
 */
import { Fragment } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { Position, SheetSetup } from '../core/geo';
import type { PlotObject, SightRecord } from '../core/plot';
import { checkValue, type CheckResult } from '../learn/check';
import { TermText } from '../learn/TermText';
import { Button } from '../ui/components';
import { display, nextField, parseField, toText, type FieldText } from './engine';
import type { ResultLine, Values, WizardDef, WizardField, WorkFormRow } from './types';

interface Props {
  wizards: WizardDef[];
  setup: SheetSetup;
  /** The position of the selected point, if one is selected. */
  selectedPosition: Position | null;
  /** Show the paper step for each input (learning mode). */
  learning: boolean;
  onPlot(objects: PlotObject[], sight?: SightRecord): void;
  /** A wizard to open with values, for example from a worked example. `key` changes for each request. */
  open?: { wizard: string; values: Values; key: number } | null;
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
        <TermText text={field.help} />
      </p>
      {learning && field.paper && (
        <p class="t-small paper-step">
          On paper: <TermText text={field.paper} />
        </p>
      )}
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

function WorkSteps({ work }: { work: string[] }) {
  return (
    <>
      <h4 class="t-label section-title work-title">THE WORK</h4>
      <ol class="steps t-body">
        {work.map((w, i) => (
          <li key={i}>
            <TermText text={w} />
          </li>
        ))}
      </ol>
    </>
  );
}

/** The paper work form, filled line by line (EDU-03). */
function WorkForm({ rows }: { rows: WorkFormRow[] }) {
  return (
    <div class="work-form" role="region" aria-label="Work form">
      <h4 class="t-label section-title">WORK FORM</h4>
      <table class="t-small">
        <tbody>
          {rows.map((r, i) => (
            <Fragment key={i}>
              {r.section && (
                <tr class="work-form-section">
                  <th colSpan={2} scope="colgroup" class="t-label">
                    {r.section}
                  </th>
                </tr>
              )}
              <tr class={r.value === undefined ? 'is-empty' : undefined}>
                <th scope="row">
                  <TermText text={r.label} />
                </th>
                <td class="t-data">{r.value ?? '—'}</td>
              </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Check mode (EDU-04): the user types each result, and the app marks it. */
function CheckForm({ lines, work }: { lines: ResultLine[]; work: string[] }) {
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, CheckResult> | null>(null);
  const baseId = useId();
  const run = (e: Event) => {
    e.preventDefault();
    const out: Record<string, CheckResult> = {};
    for (const l of lines) if (l.check) out[l.label] = checkValue(l.check, texts[l.label] ?? '');
    setChecked(out);
  };
  const correct = checked ? Object.values(checked).filter((c) => c.status === 'correct').length : 0;
  const total = lines.filter((l) => l.check).length;
  return (
    <form class="check-form" onSubmit={run} data-testid="check-form">
      <p class="t-small">Calculate each value on paper. Type it, and then select Check.</p>
      {lines.map((l, i) => {
        const id = `${baseId}-${i}`;
        const c = checked?.[l.label];
        if (!l.check) {
          return (
            <div key={l.label} class="check-line">
              <span class="t-label">{l.label}</span>
              <span class="t-data">{checked ? l.value : '…'}</span>
            </div>
          );
        }
        return (
          <div key={l.label} class={`check-line field${c && c.status !== 'correct' ? ' field-error' : ''}`}>
            <label class="t-label" for={id}>
              {l.label}
            </label>
            <input
              id={id}
              class="t-data field-input"
              value={texts[l.label] ?? ''}
              onInput={(e) => setTexts({ ...texts, [l.label]: (e.currentTarget as HTMLInputElement).value })}
              aria-describedby={c ? `${id}-mark` : undefined}
            />
            {c && (
              <p id={`${id}-mark`} class={`check-mark t-small is-${c.status}`} role="status">
                {c.status === 'correct'
                  ? `Correct. ${l.value}`
                  : c.status === 'wrong'
                    ? `Not correct. The correct value is ${l.value}. Your difference: ${c.difference}.`
                    : c.status === 'empty'
                      ? `No value. The correct value is ${l.value}.`
                      : c.hint}
              </p>
            )}
          </div>
        );
      })}
      <div class="row-actions">
        <Button type="submit" variant="primary">
          Check
        </Button>
        {checked && (
          <p class="t-ui-strong" role="status">
            {correct} of {total} correct
          </p>
        )}
      </div>
      {checked && <WorkSteps work={work} />}
    </form>
  );
}

function RunWizard(props: {
  def: WizardDef;
  setup: SheetSetup;
  selectedPosition: Position | null;
  learning: boolean;
  initial?: Values;
  onPlot(objects: PlotObject[], sight?: SightRecord): void;
  onClose(): void;
}) {
  const { def, setup } = props;
  const [values, setValues] = useState<Values>(props.initial ?? {});
  const [checkMode, setCheckMode] = useState(false);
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
        <label class="checkbox t-small">
          <input type="checkbox" checked={checkMode} onChange={(e) => setCheckMode((e.currentTarget as HTMLInputElement).checked)} />
          Check mode: I calculate the results, and the app checks them
        </label>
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
      {props.learning && def.workForm && <WorkForm rows={def.workForm(values)} />}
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
              {checkMode && result.lines.some((l) => l.check) ? (
                <CheckForm key={JSON.stringify(values)} lines={result.lines} work={result.work} />
              ) : (
                <>
                  <dl class="figures" data-testid="wizard-result">
                    {result.lines.map((l) => (
                      <Fragment key={l.label}>
                        <dt class="t-label">{l.label}</dt>
                        <dd class="t-data">{l.value}</dd>
                      </Fragment>
                    ))}
                  </dl>
                  <WorkSteps work={result.work} />
                </>
              )}
              <div class="row-actions">
                {result.plot && !plotted && (
                  <Button
                    variant="primary"
                    onClick={() => {
                      props.onPlot(result.plot!, result.sight);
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

export function WizardPanel({ wizards, setup, selectedPosition, learning, onPlot, open }: Props) {
  const [active, setActive] = useState<string | null>(open?.wizard ?? null);
  const [openKey, setOpenKey] = useState(open?.key);
  const [initial, setInitial] = useState<Values | undefined>(open?.values);
  if (open && open.key !== openKey) {
    setOpenKey(open.key);
    setActive(open.wizard);
    setInitial(open.values);
  }
  const def = wizards.find((w) => w.id === active);
  if (def) {
    return (
      <div class="side-body">
        <RunWizard
          key={`${def.id}-${initial ? openKey : 'new'}`}
          initial={initial}
          def={def}
          setup={setup}
          selectedPosition={selectedPosition}
          learning={learning}
          onPlot={onPlot}
          onClose={() => (setActive(null), setInitial(undefined))}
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
