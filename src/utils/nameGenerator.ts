import { ParameterValues } from '../types/orca';

export interface ProcessGoalTag {
  id: 'fast' | 'quality' | 'strength';
  slug: string;
  label: string;
}

export const PROCESS_GOAL_TAGS: ProcessGoalTag[] = [
  { id: 'fast', slug: 'Szybki', label: 'Szybki prototyp' },
  { id: 'quality', slug: 'Jakosc', label: 'Jakość / Figurka' },
  { id: 'strength', slug: 'Wytrzymaly', label: 'Część wytrzymała' },
];

const INFILL_SLUG_MAP: Record<string, string> = {
  gyroid: 'Gyroid',
  crosshatch: 'CrossHatch',
  cubic: 'Cubic',
  adaptivecubic: 'AdaptiveCubic',
  grid: 'Grid',
  rectilinear: 'Rectilinear',
  honeycomb: 'Honeycomb',
  lightning: 'Lightning',
};

export function suggestFilamentName(
  values: ParameterValues,
  nozzleDiameter = 0.4
): string {
  const material = String(values.material || 'PLA').trim();
  const brand = String(values.brand || 'Generic').trim();
  const color = String(values.colorName || '').trim() || 'Standard';
  const tempRaw = values.nozzleOtherLayers ?? values.nozzleFirstLayer ?? 205;
  const temp = Number.isFinite(Number(tempRaw)) ? Math.round(Number(tempRaw)) : 205;
  const flowRaw = Number(values.flowRatio ?? 0.98);
  const flow = Number.isFinite(flowRaw) ? String(Number(flowRaw.toFixed(4))) : '0.98';
  const paRaw = Number(values.pressureAdvance ?? 0.04);
  const pa = Number.isFinite(paRaw) ? String(Number(paRaw.toFixed(4))) : '0.04';
  const nozzle = Number.isFinite(nozzleDiameter) ? nozzleDiameter : 0.4;

  return `${material} ${brand} - ${color} (D${nozzle} | ${temp}°C | F${flow} | PA${pa})`;
}

export function inferProcessGoalSlug(values: ParameterValues): string {
  const lh = Number(values.layerHeight ?? 0.2);
  const loops = Number(values.wallLoops ?? 3);
  const outerSpeed = Number(values.speedOuterWall ?? 120);

  if (loops >= 4) return 'Wytrzymaly';
  if (lh <= 0.16) return 'Jakosc';
  if (lh >= 0.24 || outerSpeed >= 180) return 'Szybki';
  return 'Standard';
}

export function suggestProcessName(
  values: ParameterValues,
  explicitGoalSlug?: string
): string {
  const goalSlug = explicitGoalSlug || inferProcessGoalSlug(values);
  const lhRaw = Number(values.layerHeight ?? 0.2);
  const lh = Number.isFinite(lhRaw) ? lhRaw.toFixed(2) : '0.20';
  const loopsRaw = Number(values.wallLoops ?? 3);
  const loops = Number.isFinite(loopsRaw) ? Math.max(1, Math.round(loopsRaw)) : 3;
  const infillKey = String(values.infillPattern || 'gyroid').toLowerCase();
  const infillSlug =
    INFILL_SLUG_MAP[infillKey] ||
    infillKey.charAt(0).toUpperCase() + infillKey.slice(1);
  const speedRaw = Number(values.speedOuterWall ?? 120);
  const speed = Number.isFinite(speedRaw) ? Math.round(speedRaw) : 120;

  return `${goalSlug}_${lh}mm_${loops}W_${infillSlug}_${speed}mms`;
}
