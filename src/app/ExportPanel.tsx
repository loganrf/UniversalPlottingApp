/** Print and export the sheet (DAT-05), and the sight log (DAT-06). */
import { useState } from 'preact/hooks';
import { formatDirection, formatLat, formatLon } from '../core/geo';
import type { SightRecord } from '../core/plot';
import { PAPER, type PaperSize } from '../export/sheet-export';
import { Button, SegmentedControl } from '../ui/components';
import { formatAngleDM } from '../wizards/engine';

export function PrintSection(props: {
  paper: PaperSize;
  busy: boolean;
  onPaper(p: PaperSize): void;
  onPrint(): void;
  onSvg(): void;
  onPdf(): void;
}) {
  return (
    <section>
      <h3 class="t-label section-title">PRINT AND EXPORT</h3>
      <p class="t-small muted">
        The printout has the sheet, your plot, and a title line. Plot on paper with the latitude scale of the printout. Turn off
        &quot;Fit to page&quot; or set the scale to 100% in the print dialog.
      </p>
      <SegmentedControl
        legend="PAPER SIZE"
        name="paper"
        compact
        options={(Object.keys(PAPER) as PaperSize[]).map((k) => ({ value: k, label: PAPER[k].label }))}
        value={props.paper}
        onChange={props.onPaper}
      />
      <div class="row-actions">
        <Button icon="file" onClick={props.onPrint}>
          Print sheet
        </Button>
        <Button icon="download" onClick={props.onSvg}>
          Export SVG
        </Button>
        <Button icon="download" onClick={props.onPdf}>
          {props.busy ? 'Making PDF…' : 'Export PDF'}
        </Button>
      </div>
    </section>
  );
}

export function SightLog({ sights, onExport }: { sights: SightRecord[]; onExport(): void }) {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <h3 class="t-label section-title">SIGHT LOG</h3>
      {sights.length === 0 ? (
        <p class="t-small muted">No sights yet. The Reduce a sight wizard adds a sight when you plot its LOP.</p>
      ) : (
        <>
          <p class="t-small">
            {sights.length} {sights.length === 1 ? 'sight' : 'sights'}.{' '}
            <button type="button" class="btn-link t-small" aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? 'Hide the table' : 'Show the table'}
            </button>
          </p>
          {open && (
            <div class="table-scroll" role="region" aria-label="Sight log table" tabIndex={0}>
              <table class="data-table t-small">
                <thead>
                  <tr>
                    <th scope="col">UT</th>
                    <th scope="col">Body</th>
                    <th scope="col">Ho</th>
                    <th scope="col">Hc</th>
                    <th scope="col">Zn</th>
                    <th scope="col">a</th>
                    <th scope="col">AP</th>
                  </tr>
                </thead>
                <tbody>
                  {sights.map((s) => (
                    <tr key={s.id}>
                      <td class="t-data">{s.ut.slice(0, 19).replace('T', ' ')}</td>
                      <td>{s.body}</td>
                      <td class="t-data">{formatAngleDM(s.ho)}</td>
                      <td class="t-data">{formatAngleDM(s.hc)}</td>
                      <td class="t-data">{formatDirection(s.zn).slice(0, 3)}</td>
                      <td class="t-data">
                        {Math.abs(s.intercept).toFixed(1)} {s.intercept >= 0 ? 'T' : 'A'}
                      </td>
                      <td class="t-data">
                        {formatLat(s.apLat)} {formatLon(s.apLon)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      <div class="row-actions">
        <Button icon="download" onClick={onExport}>
          Export sight log (CSV)
        </Button>
      </div>
    </section>
  );
}
