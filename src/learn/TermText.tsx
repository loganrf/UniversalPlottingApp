/** Text with links to the glossary (EDU-06). */
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { splitTerms } from './glossary';

/** The function that shows a glossary entry. Null: show plain text. */
export const GlossaryContext = createContext<((id: string) => void) | null>(null);

export function TermText({ text }: { text: string }) {
  const show = useContext(GlossaryContext);
  if (!show) return <>{text}</>;
  return (
    <>
      {splitTerms(text).map((p, i) =>
        typeof p === 'string' ? (
          p
        ) : (
          <button key={i} type="button" class="term" onClick={() => show(p.entry.id)} title={p.entry.full ?? p.entry.term}>
            {p.text}
          </button>
        ),
      )}
    </>
  );
}
