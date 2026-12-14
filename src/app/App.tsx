import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';
import { formatDegreeLabel, formatLat, formatLon, type SheetSetup } from '../core/geo';
import {
  addObject,
  addSheet,
  currentSheet,
  switchSheet,
  exportVoyage,
  sightLogCsv,
  importVoyage,
  initHistory,
  newVoyage,
  push,
  redo,
  removeObject,
  replaceObject,
  reset,
  undo,
  updateSheet,
  type History,
  type PlotObject,
  type SheetDoc,
  type SightRecord,
  type Voyage,
} from '../core/plot';
import { Sheet, type SheetHandle } from '../sheet/Sheet';
import { loadVoyage, saveVoyage } from '../storage/voyage-store';
import { DEFAULT_OPTIONS, INSTRUMENTS, TOOLS, type InstrumentId, type ToolId, type ToolOptions } from '../tools/tools';
import { useTools } from '../tools/useTools';
import { Button, Dialog, IconButton, Notice, Readout, SegmentedControl } from '../ui/components';
import themeColors from '../ui/theme-colors.json';
import { PILOTING_WIZARDS } from '../wizards/piloting-wizards';
import { CELESTIAL_WIZARDS } from '../wizards/celestial-wizards';
import type { Example } from '../learn/examples';
import { LearnPanel } from '../learn/LearnPanel';
import { download, printSheet, sheetPdf, sheetSvg, type ExportInput, type PaperSize } from '../export/sheet-export';
import { PrintSection, SightLog } from './ExportPanel';
import { GlossaryContext } from '../learn/TermText';
import type { Values } from '../wizards/types';

const ALL_WIZARDS = [
  ...PILOTING_WIZARDS.map((w) => ({ ...w, group: 'PILOTING' })),
  ...CELESTIAL_WIZARDS.map((w) => ({ ...w, group: 'CELESTIAL' })),
];
import { WizardPanel } from '../wizards/WizardPanel';
import { PlotPanel } from './PlotPanel';
import { SheetPanel } from './SheetPanel';
import { ToolOptionsBar } from './ToolOptionsBar';
import { THEME_CHOICES, loadSettings, resolveTheme, saveSettings, type Settings } from './settings';

const APP_NAME = 'Universal Plotting App';
const AUTOSAVE_MS = 500;

function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setMatch(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [query]);
  return match;
}

function timeNow(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

interface NoticeState {
  level: 'note' | 'done';
  message: string;
  action?: { label: string; onClick(): void };
}

type PanelTab = 'plot' | 'wizards' | 'learn' | 'sheet';

const TAB_LABELS: Record<PanelTab, string> = { plot: 'Plot', wizards: 'Wizards', learn: 'Learn', sheet: 'Sheet setup' };

export function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [history, setHistory] = useState<History<Voyage>>(() => initHistory(newVoyage(loadSettings().sheet)));
  const [loaded, setLoaded] = useState(false);
  const [saveState, setSaveState] = useState('Changes save automatically.');
  const [cursor, setCursor] = useState<{ lat: number; lon: number } | null>(null);
  const [scale, setScale] = useState(1);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [tab, setTab] = useState<PanelTab>('plot');
  const [tool, setTool] = useState<ToolId>('pan');
  const [options, setOptions] = useState<ToolOptions>(DEFAULT_OPTIONS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const [update, setUpdate] = useState<null | (() => void)>(null);
  const [pendingImport, setPendingImport] = useState<Voyage | null>(null);
  const sheetRef = useRef<SheetHandle>(null);
  const systemDark = useMedia('(prefers-color-scheme: dark)');
  const wide = useMedia('(min-width: 1024px)');

  const voyage = history.present;
  const sheet = currentSheet(voyage);

  const theme = resolveTheme(settings.theme, systemDark);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColors[theme]);
  }, [theme]);

  // APP-03: tell the user about a new version. Do not reload during work.
  useEffect(() => {
    if (import.meta.env.DEV) return;
    const updateSW = registerSW({
      onNeedRefresh: () => setUpdate(() => () => void updateSW(true)),
      // A background message must not replace a notice about the user's own action (for example TL-13).
      onOfflineReady: () => setNotice((n) => n ?? { level: 'done', message: 'The app is ready to work offline.' }),
    });
  }, []);

  // DAT-02: load the voyage from IndexedDB.
  useEffect(() => {
    loadVoyage()
      .then((v) => {
        if (v) setHistory(reset(v));
      })
      .catch(() => setSaveState('Not saved. The browser storage is not available.'))
      .finally(() => setLoaded(true));
  }, []);

  // DAT-03: save each change automatically.
  useEffect(() => {
    if (!loaded) return;
    setSaveState('Saving…');
    const t = window.setTimeout(() => {
      saveVoyage(voyage)
        .then(() => setSaveState(`Saved at ${timeNow()}.`))
        .catch(() => setSaveState('Not saved. The browser storage is not available.'));
    }, AUTOSAVE_MS);
    return () => window.clearTimeout(t);
  }, [voyage, loaded]);

  const change = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const commitSheet = useCallback((next: SheetDoc) => {
    setHistory((h) => push(h, updateSheet(h.present, () => next)));
  }, []);

  const doUndo = useCallback(() => setHistory((h) => undo(h)), []);
  const doRedo = useCallback(() => setHistory((h) => redo(h)), []);

  const onSetup = useCallback(
    (setup: SheetSetup) => {
      setHistory((h) => push(h, updateSheet(h.present, (s) => ({ ...s, setup }))));
      change({ sheet: setup });
    },
    [change],
  );

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    if (id) setTab((t) => (t === 'wizards' ? t : 'plot'));
  }, []);

  const erase = (id: string) => {
    commitSheet(removeObject(sheet, id));
    setSelectedId(null);
    setNotice({ level: 'done', message: 'The object is erased.', action: { label: 'Undo', onClick: () => (doUndo(), setNotice(null)) } });
  };

  /** Erase more than one object in one step. One undo restores all of them. */
  const eraseMany = (ids: string[]) => {
    if (ids.length === 0) return;
    commitSheet(ids.reduce((acc, id) => removeObject(acc, id), sheet));
    if (selectedId && ids.includes(selectedId)) setSelectedId(null);
    const message = ids.length === 1 ? 'The object is erased.' : `${ids.length} objects are erased.`;
    setNotice({ level: 'done', message, action: { label: 'Undo', onClick: () => (doUndo(), setNotice(null)) } });
  };

  const tools = useTools({
    tool,
    options,
    sheet,
    selectedId,
    commit: commitSheet,
    select,
    notify: (message) => setNotice({ level: 'note', message }),
  });

  const chooseTool = useCallback((id: ToolId) => setTool(id), []);
  // TL-03, TL-04: a navigation tool button puts the tool on the sheet or takes it off.
  const toggleInstrument = (id: InstrumentId) => {
    const at = sheetRef.current?.center();
    if (at) tools.toggle(id, at);
  };

  // UI-03: keyboard shortcuts on desktop.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, select, textarea, dialog')) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) doRedo();
        else doUndo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        doRedo();
        return;
      }
      if (mod || e.altKey) return;
      const k = e.key.toUpperCase();
      const toolHit = TOOLS.find((x) => x.key === k);
      const instrumentHit = INSTRUMENTS.find((x) => x.key === k);
      if (toolHit) chooseTool(toolHit.id);
      else if (instrumentHit) toggleInstrument(instrumentHit.id);
      else if (k === 'L') change({ showConstruction: !settings.showConstruction });
      else if (k === 'S') setPanelOpen((o) => !o);
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) erase(selectedId);
      else if (e.key === 'Escape') setSelectedId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const today = () => new Date().toISOString().slice(0, 10);
  const onExport = () => download(`voyage-${today()}.json`, exportVoyage(voyage), 'application/json');

  // DAT-05 and DAT-06: print and export.
  const [paper, setPaper] = useState<PaperSize>(() => (navigator.language === 'en-US' ? 'letter' : 'a4'));
  const [pdfBusy, setPdfBusy] = useState(false);
  const exportInput = (): ExportInput => {
    const n = voyage.sheets.findIndex((s) => s.id === voyage.currentSheet) + 1;
    return {
      setup: sheet.setup,
      objects: sheet.objects,
      showConstruction: settings.showConstruction,
      sheetLabel: `SHEET ${n} OF ${voyage.sheets.length}`,
      date: today(),
    };
  };
  const onSvg = () => download(`plotting-sheet-${today()}.svg`, sheetSvg(exportInput()), 'image/svg+xml');
  const onPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      download(`plotting-sheet-${today()}.pdf`, await sheetPdf(exportInput(), paper));
    } catch (err) {
      setNotice({ level: 'note', message: `The PDF was not made. ${(err as Error).message}` });
    } finally {
      setPdfBusy(false);
    }
  };
  const onSightCsv = () => download(`sight-log-${today()}.csv`, sightLogCsv(voyage), 'text/csv');

  const onImport = async (file: File) => {
    try {
      setPendingImport(importVoyage(await file.text()));
    } catch (err) {
      setNotice({ level: 'note', message: `The voyage did not import. ${(err as Error).message}` });
    }
  };

  const confirmImport = () => {
    if (!pendingImport) return;
    setHistory((h) => push(h, pendingImport));
    setSelectedId(null);
    setPendingImport(null);
    setNotice({ level: 'done', message: 'The voyage is imported.', action: { label: 'Undo', onClick: () => (doUndo(), setNotice(null)) } });
  };

  const showPanel = wide || panelOpen;
  const overlay = !wide && panelOpen;
  const updateObject = (o: PlotObject) => commitSheet(replaceObject(sheet, o));
  const selected = sheet.objects.find((o) => o.id === selectedId) ?? null;
  const selectedPosition =
    selected?.type === 'point' ? selected.pos : selected?.type === 'circle' ? selected.center : selected?.type === 'line' ? selected.start : null;

  const plotWizard = (objects: PlotObject[], sight?: SightRecord) => {
    setHistory((h) => {
      const next = updateSheet(h.present, (s) => objects.reduce((acc, o) => addObject(acc, o), s));
      return push(h, sight ? { ...next, sights: [...next.sights, sight] } : next);
    });
    setSelectedId(objects[objects.length - 1]?.id ?? null);
  };

  // PLT-16: continue the track on a new sheet.
  const newSheet = (at: { lat: number; lon: number } | null) => {
    const setup = at ? { midLat: Math.round(at.lat), centralLon: Math.round(at.lon) } : sheet.setup;
    const carry = at && selected?.type === 'point' ? [{ ...selected }] : [];
    setHistory((h) => push(h, addSheet(h.present, setup, carry)));
    setSelectedId(null);
    setNotice({ level: 'done', message: 'A new sheet is started.', action: { label: 'Undo', onClick: () => (doUndo(), setNotice(null)) } });
  };
  const closeNotice = useCallback(() => setNotice(null), []);

  // EDU-06: a term link opens the glossary in the Learn tab.
  const [focusTerm, setFocusTerm] = useState<string | null>(null);
  const showTerm = useCallback((id: string) => {
    setFocusTerm(id);
    setTab('learn');
  }, []);

  // EDU-05: open a worked example in its wizard, on a sheet for its area.
  const [openWizard, setOpenWizard] = useState<{ wizard: string; values: Values; key: number } | null>(null);
  const openExample = (ex: Example) => {
    const same = sheet.setup.midLat === ex.sheet.midLat && sheet.setup.centralLon === ex.sheet.centralLon;
    if (!same) {
      if (sheet.objects.length === 0) setHistory((h) => push(h, updateSheet(h.present, (s) => ({ ...s, setup: ex.sheet }))));
      else setHistory((h) => push(h, addSheet(h.present, ex.sheet)));
      setSelectedId(null);
    }
    setOpenWizard({ wizard: ex.wizard, values: ex.values, key: Date.now() });
    setTab('wizards');
  };

  return (
    <div class={`app${showPanel ? ' has-panel' : ''}`}>
      {/* UI-04: on a narrow screen the panel covers the app, so the parts behind it are inert. */}
      <header class="app-header" inert={overlay || undefined}>
        <h1 class="t-h3 app-name">{APP_NAME}</h1>
        <div class="header-actions">
          {!wide && (
            <IconButton icon="chart" label="Plot and sheet panel" pressed={panelOpen} onClick={() => setPanelOpen((o) => !o)} />
          )}
          <IconButton icon="settings" label="Settings" onClick={() => setSettingsOpen(true)} />
          <IconButton icon="info" label="About" onClick={() => setAboutOpen(true)} />
        </div>
      </header>

      {update && (
        <div class="notice-slot">
          <Notice
            level="note"
            message="A new version is available. Reload to update."
            action={{ label: 'Reload', onClick: update }}
            onClose={() => setUpdate(null)}
          />
        </div>
      )}
      {notice && !update && (
        <div class="notice-slot">
          <Notice level={notice.level} message={notice.message} action={notice.action} onClose={closeNotice} />
        </div>
      )}

      <main class="workspace">
        <nav class="toolbar" aria-label="Toolbar">
          {/* The navigation tools go on the sheet and come off it. Each button is a switch. */}
          <div class="toolbar-group is-instruments" role="group" aria-labelledby="toolbar-tools">
            <span id="toolbar-tools" class="t-label toolbar-label">
              TOOLS
            </span>
            {INSTRUMENTS.map((t) => (
              <IconButton
                key={t.id}
                icon={t.icon}
                label={t.label}
                shortcut={t.key}
                pressed={tools.isOn(t.id)}
                onClick={() => toggleInstrument(t.id)}
              />
            ))}
          </div>
          {/* The plot tools make, select and erase plot objects. One is active at a time. */}
          <div class="toolbar-group" role="group" aria-labelledby="toolbar-plot">
            <span id="toolbar-plot" class="t-label toolbar-label">
              PLOT
            </span>
            {TOOLS.map((t) => (
              <IconButton
                key={t.id}
                icon={t.icon}
                label={t.label}
                shortcut={t.key}
                pressed={tool === t.id}
                onClick={() => chooseTool(t.id)}
              />
            ))}
          </div>
          <span class="toolbar-rule" aria-hidden="true" />
          <IconButton icon="undo" label="Undo" shortcut="Control+Z" onClick={doUndo} />
          <IconButton icon="redo" label="Redo" shortcut="Control+Shift+Z" onClick={doRedo} />
          <span class="toolbar-rule" aria-hidden="true" />
          <IconButton icon="zoom-in" label="Zoom in" shortcut="+" onClick={() => sheetRef.current?.zoomIn()} />
          <IconButton icon="zoom-out" label="Zoom out" shortcut="-" onClick={() => sheetRef.current?.zoomOut()} />
          <IconButton icon="expand" label="Fit sheet" shortcut="0" onClick={() => sheetRef.current?.fit()} />
          <IconButton
            icon="help"
            label="Show construction"
            shortcut="L"
            pressed={settings.showConstruction}
            onClick={() => change({ showConstruction: !settings.showConstruction })}
          />
        </nav>
        <div class="sheet-area" inert={overlay || undefined}>
          <ToolOptionsBar
            tool={tool}
            options={options}
            onChange={(patch) => setOptions((o) => ({ ...o, ...patch }))}
            instrument={tools.focused}
            plotter={tools.plotter}
            dividers={tools.dividers}
            measure={tools.measure}
            onPlotterCourse={tools.setPlotterCourse}
            onDividersSpread={tools.setDividersSpread}
            onStepDividers={tools.stepDividers}
            onPlotterToRose={tools.plotterToRose}
          />
          <Sheet
            ref={sheetRef}
            setup={sheet.setup}
            showConstruction={settings.showConstruction}
            onPointerPosition={setCursor}
            onScaleChange={setScale}
            drawing={tool !== 'pan'}
            fingerPans={settings.fingerPans}
            onDraw={tools.onDraw}
            grabs={tools.grabs}
            onTap={tools.onTap}
            renderOverlay={tools.renderOverlay}
          />
          <div class="readout-bar">
            <Readout
              label="CURSOR"
              testId="cursor-readout"
              value={
                cursor
                  ? `${formatLat(cursor.lat, settings.angleFormat)}  ${formatLon(cursor.lon, settings.angleFormat)}`
                  : '--° --.-′ -  ---° --.-′ -'
              }
            />
            <Readout label="SCALE" value={`${(10 / ((scale * 25.4) / 96)).toFixed(scale > 20 ? 2 : 1)}′ / 10 mm`} />
          </div>
        </div>
        {showPanel && (
          <GlossaryContext.Provider value={showTerm}>
            <aside class="side-panel" aria-labelledby="panel-title">
            <div class="side-head">
              <div>
                <p class="t-label eyebrow">VOYAGE · SHEET</p>
                <h2 id="panel-title" class="t-h3">
                  {formatDegreeLabel(sheet.setup.midLat, 'lat')} · {formatDegreeLabel(sheet.setup.centralLon, 'lon')}
                </h2>
              </div>
              {!wide && <IconButton icon="close" label="Close panel" onClick={() => setPanelOpen(false)} />}
            </div>
            <div class="panel-tabs" role="tablist" aria-label="Panel">
              {(['plot', 'wizards', 'learn', 'sheet'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  id={`tab-${t}`}
                  aria-selected={tab === t}
                  aria-controls={`tabpanel-${t}`}
                  class="panel-tab"
                  onClick={() => setTab(t)}
                >
                  {TAB_LABELS[t]}
                </button>
              ))}
            </div>
            <div role="tabpanel" id={`tabpanel-${tab}`} aria-labelledby={`tab-${tab}`}>
              {tab === 'wizards' && (
                <WizardPanel
                  wizards={ALL_WIZARDS}
                  setup={sheet.setup}
                  selectedPosition={selectedPosition}
                  learning={settings.learning}
                  onPlot={plotWizard}
                  open={openWizard}
                />
              )}
              {tab === 'learn' && <LearnPanel focusTerm={focusTerm} onOpenExample={openExample} />}
              {tab === 'plot' ? (
                <PlotPanel
                  objects={sheet.objects}
                  selectedId={selectedId}
                  angleFormat={settings.angleFormat}
                  saveState={saveState}
                  onSelect={select}
                  onUpdate={updateObject}
                  onErase={erase}
                  onEraseMany={eraseMany}
                  onExport={onExport}
                  onImport={onImport}
                >
                  <SightLog sights={voyage.sights} onExport={onSightCsv} />
                </PlotPanel>
              ) : tab === 'sheet' ? (
                <SheetPanel
                  sheets={voyage.sheets.map((sh, i) => ({
                    id: sh.id,
                    label: `Sheet ${i + 1} · ${formatDegreeLabel(sh.setup.midLat, 'lat')} ${formatDegreeLabel(sh.setup.centralLon, 'lon')}`,
                  }))}
                  currentSheet={voyage.currentSheet}
                  selectedPoint={selected?.type === 'point' ? selected.pos : null}
                  onSwitchSheet={(id) => {
                    setHistory((h) => push(h, switchSheet(h.present, id)));
                    setSelectedId(null);
                  }}
                  onNewSheet={newSheet}
                  setup={sheet.setup}
                  showConstruction={settings.showConstruction}
                  saveState={saveState}
                  onChange={onSetup}
                  onToggleConstruction={(on) => change({ showConstruction: on })}
                >
                  <PrintSection
                    paper={paper}
                    busy={pdfBusy}
                    onPaper={setPaper}
                    onPrint={() => printSheet(exportInput(), paper)}
                    onSvg={onSvg}
                    onPdf={onPdf}
                  />
                </SheetPanel>
              ) : null}
            </div>
            </aside>
          </GlossaryContext.Provider>
        )}
      </main>

      <Dialog
        open={settingsOpen}
        title="Settings"
        onClose={() => setSettingsOpen(false)}
        footer={
          <Button variant="secondary" onClick={() => setSettingsOpen(false)}>
            Close settings
          </Button>
        }
      >
        <SegmentedControl
          legend="THEME"
          name="theme"
          options={THEME_CHOICES}
          value={settings.theme}
          onChange={(theme) => change({ theme })}
        />
        <p class="t-small muted">Helm is a red theme for night work. It keeps your eyes adapted to the dark.</p>
        <SegmentedControl
          legend="POSITION FORMAT"
          name="angle-format"
          options={[
            { value: 'dm', label: 'Deg, min' },
            { value: 'dms', label: 'Deg, min, sec' },
          ]}
          value={settings.angleFormat}
          onChange={(angleFormat) => change({ angleFormat })}
        />
        <SegmentedControl
          legend="FINGER ON THE SHEET"
          name="finger"
          options={[
            { value: 'draw', label: 'Draws' },
            { value: 'pan', label: 'Pans' },
          ]}
          value={settings.fingerPans ? 'pan' : 'draw'}
          onChange={(v) => change({ fingerPans: v === 'pan' })}
        />
        <p class="t-small muted">
          A mouse or a stylus always draws with the current tool. Two fingers always pan and zoom. Select Pans if you use a stylus and
          want one finger to pan.
        </p>
        <SegmentedControl
          legend="LEARNING MODE"
          name="learning"
          options={[
            { value: 'on', label: 'On' },
            { value: 'off', label: 'Off' },
          ]}
          value={settings.learning ? 'on' : 'off'}
          onChange={(v) => change({ learning: v === 'on' })}
        />
        <p class="t-small muted">Learning mode shows the paper method with each wizard step.</p>
      </Dialog>

      <Dialog
        open={pendingImport !== null}
        title="Replace the voyage"
        onClose={() => setPendingImport(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPendingImport(null)}>
              Keep current voyage
            </Button>
            <Button variant="primary" onClick={confirmImport}>
              Replace voyage
            </Button>
          </>
        }
      >
        <p class="t-body">
          The imported voyage replaces the voyage on this device. Undo restores the current voyage. To keep a copy, export the
          current voyage first.
        </p>
      </Dialog>

      <Dialog open={aboutOpen} title={`About ${APP_NAME}`} onClose={() => setAboutOpen(false)}>
        <p class="t-body">
          A digital universal plotting sheet for celestial and traditional navigation. All work on the sheet follows the
          pen-and-paper method.
        </p>
        <dl class="figures">
          <dt class="t-label">VERSION</dt>
          <dd class="t-data" data-testid="app-version">
            {__APP_VERSION__}
          </dd>
          <dt class="t-label">COMMIT</dt>
          <dd class="t-data">{__APP_COMMIT__.slice(0, 12)}</dd>
          <dt class="t-label">LICENSE</dt>
          <dd class="t-data">GPL-3.0</dd>
        </dl>
      </Dialog>
    </div>
  );
}
