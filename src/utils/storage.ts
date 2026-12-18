import {
  FILAMENT_SCHEMA,
  FILAMENT_SECTIONS,
  PROCESS_SCHEMA,
  PROCESS_SECTIONS,
  buildDefaultValues,
  formatFieldValue,
} from '../data/schema';
import { DATABASE_VERSION, SEED_DATABASE, STORAGE_KEY } from '../data/seed';
import {
  FilamentProfile,
  HardwareSettings,
  OrcaDatabase,
  ProcessProfile,
  TempTowerBlock,
  TempTowerData,
} from '../types/orca';

export function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function generateTempTowerBlocks(
  minTemp: number,
  maxTemp: number,
  stepTemp: number,
  baseHeightMm: number,
  stepHeightMm: number,
  existingBlocks: TempTowerBlock[] = []
): TempTowerBlock[] {
  const safeMin = Math.max(150, Math.min(minTemp, maxTemp));
  const safeMax = Math.min(350, Math.max(minTemp, maxTemp));
  const safeStep = Math.max(1, Math.min(25, stepTemp));
  const existingByTemp = new Map(existingBlocks.map((b) => [b.temp, b]));

  const blocks: TempTowerBlock[] = [];
  let currentHeight = Number(baseHeightMm.toFixed(2));

  // OrcaSlicer standard: highest temp at bottom (closest to bed), lowest at top
  for (let temp = safeMax; temp >= safeMin; temp -= safeStep) {
    const heightTo = Number((currentHeight + stepHeightMm).toFixed(2));
    const prev = existingByTemp.get(temp);
    blocks.push({
      id: prev?.id || createId(`tw-${temp}`),
      temp,
      heightFromMm: currentHeight,
      heightToMm: heightTo,
      rating: prev?.rating || 'none',
      stringing: prev?.stringing || 'none',
      overhang: prev?.overhang || 'clean',
      finish: prev?.finish || 'satin',
      note: prev?.note || '',
    });
    currentHeight = heightTo;
  }

  return blocks;
}

export function createDefaultTempTower(material?: string): TempTowerData {
  const isPetg = (material || '').toLowerCase().includes('petg');
  const minTemp = isPetg ? 225 : 195;
  const maxTemp = isPetg ? 255 : 225;
  return {
    baseHeightMm: 1.4,
    stepHeightMm: 10,
    minTemp,
    maxTemp,
    stepTemp: 5,
    selectedTemp: null,
    summaryNote: '',
    blocks: generateTempTowerBlocks(minTemp, maxTemp, 5, 1.4, 10),
  };
}

export function loadDatabase(): OrcaDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(SEED_DATABASE);
    const parsed = JSON.parse(raw) as Partial<OrcaDatabase>;
    return normalizeDatabase(parsed);
  } catch {
    return structuredClone(SEED_DATABASE);
  }
}

export function saveDatabase(db: OrcaDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function normalizeDatabase(raw: Partial<OrcaDatabase>): OrcaDatabase {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Plik JSON nie zawiera prawidłowej struktury bazy OrcaBaza.');
  }

  const defaultSettings = SEED_DATABASE.settings;
  const settings: HardwareSettings = {
    printerName: String(raw.settings?.printerName || defaultSettings.printerName),
    hotend: String(raw.settings?.hotend || defaultSettings.hotend),
    nozzleDiameter: Number(raw.settings?.nozzleDiameter ?? defaultSettings.nozzleDiameter) || 0.4,
    nozzleMaterial: String(raw.settings?.nozzleMaterial || defaultSettings.nozzleMaterial),
    ambientLocation: String(raw.settings?.ambientLocation || defaultSettings.ambientLocation),
    ambientTempC: Number(raw.settings?.ambientTempC ?? defaultSettings.ambientTempC),
    ambientCorrectionNote: String(
      raw.settings?.ambientCorrectionNote ?? defaultSettings.ambientCorrectionNote
    ),
    brands:
      Array.isArray(raw.settings?.brands) && raw.settings.brands.length > 0
        ? Array.from(new Set(raw.settings.brands.map((b) => String(b).trim()).filter(Boolean)))
        : [...defaultSettings.brands],
    materials:
      Array.isArray(raw.settings?.materials) && raw.settings.materials.length > 0
        ? Array.from(new Set(raw.settings.materials.map((m) => String(m).trim()).filter(Boolean)))
        : [...defaultSettings.materials],
  };

  const defaultFilValues = buildDefaultValues(FILAMENT_SCHEMA);
  const filaments: FilamentProfile[] = Array.isArray(raw.filaments)
    ? raw.filaments
        .filter((f) => f && typeof f === 'object')
        .map((f) => ({
          id: String(f.id || createId('fil')),
          createdAt: String(f.createdAt || new Date().toISOString()),
          updatedAt: String(f.updatedAt || new Date().toISOString()),
          values: { ...defaultFilValues, ...(f.values || {}) },
          tempTower: f.tempTower
            ? {
                baseHeightMm: Number(f.tempTower.baseHeightMm ?? 1.4),
                stepHeightMm: Number(f.tempTower.stepHeightMm ?? 10),
                minTemp: Number(f.tempTower.minTemp ?? 195),
                maxTemp: Number(f.tempTower.maxTemp ?? 225),
                stepTemp: Number(f.tempTower.stepTemp ?? 5),
                selectedTemp:
                  typeof f.tempTower.selectedTemp === 'number' ? f.tempTower.selectedTemp : null,
                summaryNote: String(f.tempTower.summaryNote || ''),
                blocks: Array.isArray(f.tempTower.blocks) ? f.tempTower.blocks : [],
              }
            : undefined,
          calibrationHistory: Array.isArray(f.calibrationHistory)
            ? f.calibrationHistory
            : [],
        }))
    : [];

  const defaultProcValues = buildDefaultValues(PROCESS_SCHEMA);
  const processes: ProcessProfile[] = Array.isArray(raw.processes)
    ? raw.processes
        .filter((p) => p && typeof p === 'object')
        .map((p) => ({
          id: String(p.id || createId('proc')),
          name: String(p.name || 'Profil procesu'),
          description: String(p.description || ''),
          isTemplate: Boolean(p.isTemplate),
          filamentId: p.filamentId ? String(p.filamentId) : null,
          createdAt: String(p.createdAt || new Date().toISOString()),
          updatedAt: String(p.updatedAt || new Date().toISOString()),
          values: { ...defaultProcValues, ...(p.values || {}) },
        }))
    : [];

  return {
    schemaVersion: DATABASE_VERSION,
    settings,
    filaments,
    processes,
  };
}

export function exportDatabaseToJson(db: OrcaDatabase): void {
  const payload: OrcaDatabase = {
    ...db,
    schemaVersion: DATABASE_VERSION,
    exportedAt: new Date().toISOString(),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const datePart = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.download = `orcabaza-backup-${datePart}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildFilamentSummaryText(
  filament: FilamentProfile,
  settings: HardwareSettings,
  assignedProcesses: ProcessProfile[]
): string {
  const lines: string[] = [];
  lines.push(`=== ${String(filament.values.name || 'Filament')} ===`);
  lines.push(
    `Drukarka: ${settings.printerName} | Hotend: ${settings.hotend} | Dysza: ${settings.nozzleDiameter} mm (${settings.nozzleMaterial})`
  );
  lines.push(`Środowisko: ${settings.ambientLocation} (${settings.ambientTempC}°C)`);
  lines.push('');

  for (const section of FILAMENT_SECTIONS) {
    const fields = FILAMENT_SCHEMA.filter((f) => f.category === section.id);
    lines.push(`[${section.label}]`);
    for (const field of fields) {
      const formatted = formatFieldValue(field, filament.values[field.key]);
      lines.push(`- ${field.label}: ${formatted}`);
    }
    lines.push('');
  }

  if (filament.tempTower && filament.tempTower.blocks.length > 0) {
    lines.push('[Wieża temperatur]');
    if (filament.tempTower.selectedTemp !== null) {
      lines.push(`- Wybrana optymalna temperatura: ${filament.tempTower.selectedTemp} °C`);
    }
    if (filament.tempTower.summaryNote) {
      lines.push(`- Podsumowanie: ${filament.tempTower.summaryNote}`);
    }
    for (const block of filament.tempTower.blocks) {
      if (block.rating !== 'none' || block.note) {
        const ratingMap = { best: 'Najlepsza', good: 'Dobra', poor: 'Słaba', none: '' };
        lines.push(
          `  • ${block.temp}°C (${block.heightFromMm}–${block.heightToMm} mm)${
            block.rating !== 'none' ? ` [${ratingMap[block.rating]}]` : ''
          }: ${block.note || 'bez notatki'}`
        );
      }
    }
    lines.push('');
  }

  if (assignedProcesses.length > 0) {
    lines.push('[Przypisane profile procesów]');
    for (const proc of assignedProcesses) {
      lines.push(`- ${proc.name} (warstwa ${proc.values.layerHeight} mm, obrysy ${proc.values.wallLoops}, wypełnienie ${proc.values.infillDensity}% ${proc.values.infillPattern})`);
    }
  }

  return lines.join('\n').trim();
}

export function buildProcessSummaryText(
  process: ProcessProfile,
  settings: HardwareSettings,
  linkedFilament?: FilamentProfile
): string {
  const lines: string[] = [];
  lines.push(`=== Proces: ${process.name} ===`);
  if (process.description) lines.push(process.description);
  lines.push(
    `Typ: ${process.isTemplate ? 'Szablon ogólny' : 'Profil przypisany'}${
      linkedFilament ? ` | Filament: ${String(linkedFilament.values.name || '')}` : ''
    }`
  );
  lines.push(`Drukarka: ${settings.printerName} (${settings.nozzleDiameter} mm ${settings.nozzleMaterial})`);
  lines.push('');

  for (const section of PROCESS_SECTIONS) {
    const fields = PROCESS_SCHEMA.filter((f) => f.category === section.id);
    lines.push(`[${section.label}]`);
    for (const field of fields) {
      const formatted = formatFieldValue(field, process.values[field.key]);
      lines.push(`- ${field.label}: ${formatted}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}
