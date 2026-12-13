/** Voyage export, import and migrations (DAT-04, DAT-07). */
import { SCHEMA_VERSION, type Voyage } from './model';

export const FILE_FORMAT = 'universal-plotting-app.voyage';

export class VoyageFormatError extends Error {}

type Migration = (v: Record<string, unknown>) => Record<string, unknown>;

/**
 * Migrations, by the schema version that they start from. To change the
 * schema: increase SCHEMA_VERSION and add a migration here (VER-02).
 */
const MIGRATIONS: Record<number, Migration> = {};

export function migrate(raw: unknown): Voyage {
  if (typeof raw !== 'object' || raw === null) throw new VoyageFormatError('The file is not a voyage.');
  let v = raw as Record<string, unknown>;
  let version = typeof v.schemaVersion === 'number' ? v.schemaVersion : NaN;
  if (!Number.isInteger(version) || version < 1) throw new VoyageFormatError('The voyage has no schema version.');
  if (version > SCHEMA_VERSION) {
    throw new VoyageFormatError(`The voyage has schema version ${version}. This app reads version ${SCHEMA_VERSION} or older. Update the app.`);
  }
  while (version < SCHEMA_VERSION) {
    const m = MIGRATIONS[version];
    if (!m) throw new VoyageFormatError(`No migration from schema version ${version}.`);
    v = m(v);
    version += 1;
    v.schemaVersion = version;
  }
  const voyage = v as unknown as Voyage;
  if (!Array.isArray(voyage.sheets) || voyage.sheets.length === 0) throw new VoyageFormatError('The voyage has no sheets.');
  if (!voyage.sheets.some((s) => s.id === voyage.currentSheet)) voyage.currentSheet = voyage.sheets[0]!.id;
  return voyage;
}

export function exportVoyage(v: Voyage): string {
  return JSON.stringify({ format: FILE_FORMAT, ...v }, null, 2);
}

export function importVoyage(text: string): Voyage {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new VoyageFormatError('The file is not valid JSON.');
  }
  if (typeof raw === 'object' && raw !== null && (raw as { format?: unknown }).format !== FILE_FORMAT) {
    throw new VoyageFormatError('The file is not a voyage from this app.');
  }
  const rest: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  delete rest.format;
  return migrate(rest);
}
