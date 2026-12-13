/** The Learn tab: worked examples (EDU-05) and the glossary (EDU-06). */
import { useEffect, useRef } from 'preact/hooks';
import { Button } from '../ui/components';
import { EXAMPLES, type Example } from './examples';
import { GLOSSARY } from './glossary';

interface Props {
  /** The glossary entry to show, from a term link. */
  focusTerm: string | null;
  onOpenExample(ex: Example): void;
}

export function LearnPanel({ focusTerm, onOpenExample }: Props) {
  const listRef = useRef<HTMLDListElement>(null);
  useEffect(() => {
    if (!focusTerm) return;
    const el = listRef.current?.querySelector<HTMLElement>(`#term-${focusTerm}`);
    el?.scrollIntoView({ block: 'center' });
    el?.focus();
  }, [focusTerm]);
  return (
    <div class="side-body">
      <section>
        <h3 class="t-label section-title">WORKED EXAMPLES</h3>
        <p class="t-small muted">Each example has a known answer. Open it, do the work on paper or turn on check mode, and then compare.</p>
        <ul class="object-list" aria-label="Worked examples">
          {EXAMPLES.map((ex) => (
            <li key={ex.id} class="example">
              <p class="t-ui-strong">{ex.title}</p>
              <p class="t-small">{ex.story}</p>
              <details class="t-small">
                <summary>Show the answer</summary>
                <p>{ex.answer}</p>
              </details>
              <div class="row-actions">
                <Button variant="secondary" onClick={() => onOpenExample(ex)} aria-label={`Open in wizard: ${ex.title}`}>
                  Open in wizard
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 class="t-label section-title">GLOSSARY</h3>
        <dl class="glossary" ref={listRef} aria-label="Glossary">
          {[...GLOSSARY]
            .sort((a, b) => a.term.localeCompare(b.term))
            .map((e) => (
              <div key={e.id} id={`term-${e.id}`} tabIndex={-1} class={`glossary-entry${focusTerm === e.id ? ' is-focus' : ''}`}>
                <dt class="t-ui-strong">
                  {e.term}
                  {e.full && <span class="t-small muted"> · {e.full}</span>}
                </dt>
                <dd class="t-small">{e.definition}</dd>
              </div>
            ))}
        </dl>
      </section>
    </div>
  );
}
