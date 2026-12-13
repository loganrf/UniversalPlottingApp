import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';
import { formatLat, formatLon, type SheetSetup } from '../core/geo';
import { Sheet, type SheetHandle } from '../sheet/Sheet';
import { Dialog, IconButton, Notice, Readout, SegmentedControl, Button } from '../ui/components';
import themeColors from '../ui/theme-colors.json';
import { SheetPanel } from './SheetPanel';
import { THEME_CHOICES, loadSettings, resolveTheme, saveSettings, type Settings } from './settings';

const APP_NAME = 'Universal Plotting App';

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

export function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [saveState, setSaveState] = useState('Changes save automatically.');
  const [cursor, setCursor] = useState<{ lat: number; lon: number } | null>(null);
  const [scale, setScale] = useState(1);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [update, setUpdate] = useState<null | (() => void)>(null);
  const [offlineReady, setOfflineReady] = useState(false);
  const sheetRef = useRef<SheetHandle>(null);
  const systemDark = useMedia('(prefers-color-scheme: dark)');
  const wide = useMedia('(min-width: 1024px)');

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
      onOfflineReady: () => setOfflineReady(true),
    });
  }, []);

  const change = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      setSaveState(saveSettings(next) ? `Saved at ${timeNow()}.` : 'Not saved. The browser storage is not available.');
      return next;
    });
  }, []);

  const onSetup = useCallback((sheet: SheetSetup) => change({ sheet }), [change]);

  // UI-03: keyboard shortcuts on desktop.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, select, textarea, dialog')) return;
      if (e.key === 'l' || e.key === 'L') change({ showConstruction: !settings.showConstruction });
      if (e.key === 's' || e.key === 'S') setPanelOpen((o) => !o);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [change, settings.showConstruction]);

  const showPanel = wide || panelOpen;

  return (
    <div class={`app${showPanel ? ' has-panel' : ''}`}>
      <header class="app-header">
        <h1 class="t-h3 app-name">{APP_NAME}</h1>
        <div class="header-actions">
          {!wide && (
            <IconButton icon="chart" label="Sheet setup" pressed={panelOpen} onClick={() => setPanelOpen((o) => !o)} />
          )}
          <IconButton icon="settings" label="Settings" onClick={() => setSettingsOpen(true)} />
          <IconButton icon="info" label="About" onClick={() => setAboutOpen(true)} />
        </div>
      </header>

      {update && (
        <div class="notice-slot">
          <Notice
            level="note"
            message={`A new version is available. Reload to update.`}
            action={{ label: 'Reload', onClick: update }}
            onClose={() => setUpdate(null)}
          />
        </div>
      )}
      {offlineReady && !update && (
        <div class="notice-slot">
          <Notice level="done" message="The app is ready to work offline." onClose={() => setOfflineReady(false)} />
        </div>
      )}

      <main class="workspace">
        <nav class="toolbar" aria-label="Sheet tools">
          <IconButton icon="zoom-in" label="Zoom in" shortcut="+" onClick={() => sheetRef.current?.zoomIn()} />
          <IconButton icon="zoom-out" label="Zoom out" shortcut="-" onClick={() => sheetRef.current?.zoomOut()} />
          <IconButton icon="expand" label="Fit sheet" shortcut="0" onClick={() => sheetRef.current?.fit()} />
          <span class="toolbar-rule" aria-hidden="true" />
          <IconButton
            icon="help"
            label="Show construction"
            shortcut="L"
            pressed={settings.showConstruction}
            onClick={() => change({ showConstruction: !settings.showConstruction })}
          />
        </nav>
        <div class="sheet-area">
          <Sheet
            ref={sheetRef}
            setup={settings.sheet}
            showConstruction={settings.showConstruction}
            onPointerPosition={setCursor}
            onScaleChange={setScale}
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
          <SheetPanel
            setup={settings.sheet}
            showConstruction={settings.showConstruction}
            saveState={saveState}
            onChange={onSetup}
            onToggleConstruction={(on) => change({ showConstruction: on })}
            onClose={wide ? undefined : () => setPanelOpen(false)}
          />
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
        <p class="t-small muted state-line" role="status">
          {saveState}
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
