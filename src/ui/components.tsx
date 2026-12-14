/** Small design-system components: Button, IconButton, SegmentedControl, Dialog, Notice, Readout. */
import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef } from 'preact/hooks';
import { Icon, type IconName } from './Icon';

type ButtonVariant = 'primary' | 'secondary' | 'quiet';

export function Button(props: {
  variant?: ButtonVariant;
  compact?: boolean;
  icon?: IconName;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  /** Accessible name, when the visible text needs more context. */
  'aria-label'?: string;
  children: ComponentChildren;
}) {
  const { variant = 'secondary', compact, icon, onClick, type = 'button', children } = props;
  return (
    <button type={type} class={`btn btn-${variant}${compact ? ' btn-compact' : ''}`} onClick={onClick} disabled={props.disabled} aria-label={props['aria-label']}>
      {icon && <Icon name={icon} size={20} />}
      <span>{children}</span>
    </button>
  );
}

export function IconButton(props: {
  icon: IconName;
  label: string;
  onClick?: () => void;
  pressed?: boolean;
  compact?: boolean;
  shortcut?: string;
}) {
  const { icon, label, onClick, pressed, compact, shortcut } = props;
  return (
    <button
      type="button"
      class={`icon-btn${compact ? ' icon-btn-compact' : ''}`}
      aria-label={label}
      aria-pressed={pressed}
      aria-keyshortcuts={shortcut}
      title={shortcut ? `${label} (${shortcut})` : label}
      onClick={onClick}
    >
      <Icon name={icon} />
    </button>
  );
}

export function SegmentedControl<T extends string>(props: {
  legend: string;
  name: string;
  options: { value: T; label: string }[];
  value: T;
  compact?: boolean;
  onChange(v: T): void;
}) {
  const { legend, name, options, value, onChange, compact } = props;
  return (
    <fieldset class={`segmented${compact ? ' segmented-compact' : ''}`}>
      <legend class="t-label field-label">{legend}</legend>
      <div class="segmented-row">
        {options.map((o) => (
          <label key={o.value} class="segment">
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={o.value === value}
              onChange={() => onChange(o.value)}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Dialog(props: {
  open: boolean;
  title: string;
  onClose(): void;
  children: ComponentChildren;
  footer?: ComponentChildren;
}) {
  const { open, title, onClose, children, footer } = props;
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} class="dialog" aria-labelledby={titleId} onClose={onClose} onCancel={onClose}>
      <div class="dialog-head">
        <h2 id={titleId} class="t-h3">
          {title}
        </h2>
        <IconButton icon="close" label="Close" onClick={onClose} />
      </div>
      <div class="dialog-body">{children}</div>
      {footer && <div class="dialog-foot">{footer}</div>}
    </dialog>
  );
}

export function Notice(props: {
  level: 'note' | 'done';
  message: string;
  action?: { label: string; onClick(): void };
  onClose(): void;
}) {
  const { level, message, action, onClose } = props;
  // DONE and NOTE close after 6 s, unless they carry an action.
  useEffect(() => {
    if (action) return;
    const t = window.setTimeout(onClose, 6000);
    return () => window.clearTimeout(t);
  }, [action, onClose]);
  return (
    <div class="notice" role="status">
      {level === 'note' ? <Icon name="info" size={16} /> : <span class="alert-shape alert-normal" aria-hidden="true" />}
      <span class="t-label">{level === 'note' ? 'NOTE' : 'DONE'}</span>
      <span class="t-ui notice-msg">{message}</span>
      {action && (
        <button type="button" class="btn-link t-ui-strong" onClick={action.onClick}>
          {action.label}
        </button>
      )}
      <button type="button" class="notice-close" aria-label="Close notice" onClick={onClose}>
        <Icon name="close" size={16} />
      </button>
    </div>
  );
}

export function Readout(props: { label: string; value: string; testId?: string }) {
  return (
    <div class="readout">
      <span class="t-marking readout-label">{props.label}</span>
      <span class="t-data readout-value" data-testid={props.testId} aria-live="off">
        {props.value}
      </span>
    </div>
  );
}
