import { FilamentProfile, ParameterValues, ProcessProfile } from '../types/orca';

export interface OrcaParseResult {
  patch: ParameterValues;
  matchedKeys: string[];
  metaName?: string;
}

function unwrapOrcaValue(raw: unknown): unknown {
  if (Array.isArray(raw)) {
    return raw.length > 0 ? raw[0] : undefined;
  }
  return raw;
}

function parseOrcaNumber(raw: unknown): number | undefined {
  const val = unwrapOrcaValue(raw);
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(/%$/, '').replace(/,/g, '.');
    if (cleaned === '' || cleaned.toLowerCase() === 'nil' || cleaned.toLowerCase() === 'default') {
      return undefined;
    }
    const num = Number(cleaned);
    if (Number.isFinite(num)) return num;
  }
  return undefined;
}

function parseOrcaString(raw: unknown): string | undefined {
  const val = unwrapOrcaValue(raw);
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed === '' || trimmed.toLowerCase() === 'nil' ? undefined : trimmed;
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    return String(val);
  }
  return undefined;
}

function parseOrcaBoolean(raw: unknown): boolean | undefined {
  const val = unwrapOrcaValue(raw);
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    if (lower === '1' || lower === 'true' || lower === 'yes') return true;
    if (lower === '0' || lower === 'false' || lower === 'no') return false;
  }
  return undefined;
}

function safeParseJsonObject(text: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Plik JSON musi zawierać obiekt z parametrami OrcaSlicer.');
  }
  return parsed as Record<string, unknown>;
}

function normalizeWallOrder(raw: string): string | undefined {
  const lower = raw.toLowerCase();
  if (lower.includes('inner/outer/inner') || lower.includes('inner-outer-inner')) {
    return 'inner/outer/inner';
  }
  if (lower.includes('outer') && lower.indexOf('outer') < lower.indexOf('inner')) {
    return 'outer/inner';
  }
  if (lower.includes('inner') && lower.includes('outer')) {
    return 'inner/outer';
  }
  return undefined;
}

function normalizeSupportType(raw: string): string | undefined {
  const lower = raw.toLowerCase().replace(/\s+/g, '');
  if (lower === 'tree(auto)' || lower === 'tree_auto') return 'tree_auto';
  if (lower === 'tree(manual)' || lower === 'tree_manual') return 'tree_manual';
  if (lower === 'normal(auto)' || lower === 'normal_auto') return 'normal_auto';
  if (lower === 'normal(manual)' || lower === 'normal_manual') return 'normal_manual';
  return undefined;
}

function normalizeIroningType(raw: string): string | undefined {
  const lower = raw.toLowerCase().trim();
  if (lower === 'no ironing' || lower === 'no_ironing' || lower === 'none') return 'no_ironing';
  if (lower === 'topmost') return 'topmost';
  if (lower === 'top') return 'top';
  if (lower === 'solid') return 'solid';
  return undefined;
}

function normalizeScarfSeam(raw: string): string | undefined {
  const lower = raw.toLowerCase().trim();
  if (lower === 'none' || lower === '0') return 'none';
  if (lower.includes('hole') || lower === 'all') return 'contour_and_hole';
  if (lower.includes('contour')) return 'contour';
  return undefined;
}

function normalizeSeamPosition(raw: string): string | undefined {
  const lower = raw.toLowerCase().trim();
  if (lower === 'aligned' || lower === 'nearest' || lower === 'back' || lower === 'random') {
    return lower;
  }
  return undefined;
}

function normalizeBrimType(raw: string): string | undefined {
  const lower = raw.toLowerCase().trim();
  if (['no_brim', 'outer_only', 'inner_only', 'outer_and_inner', 'auto_brim'].includes(lower)) {
    return lower;
  }
  return undefined;
}

function normalizeInfillPattern(raw: string): string | undefined {
  const lower = raw.toLowerCase().replace(/[\s_-]+/g, '');
  const map: Record<string, string> = {
    gyroid: 'gyroid',
    crosshatch: 'crosshatch',
    cubic: 'cubic',
    adaptivecubic: 'adaptivecubic',
    grid: 'grid',
    rectilinear: 'rectilinear',
    honeycomb: 'honeycomb',
    lightning: 'lightning',
  };
  return map[lower];
}

function normalizeSurfacePattern(raw: string): string | undefined {
  const lower = raw.toLowerCase().replace(/[\s_-]+/g, '');
  const map: Record<string, string> = {
    monotonicline: 'monotonicline',
    monotonic: 'monotonic',
    rectilinear: 'rectilinear',
    concentric: 'concentric',
    hilbertcurve: 'hilbertcurve',
  };
  return map[lower];
}

export function parseOrcaFilamentJson(text: string): OrcaParseResult {
  const raw = safeParseJsonObject(text);
  const patch: ParameterValues = {};
  const matchedKeys: string[] = [];

  const setField = (targetKey: string, sourceKey: string, value: string | number | boolean | undefined) => {
    if (value !== undefined) {
      patch[targetKey] = value;
      matchedKeys.push(sourceKey);
    }
  };

  // Basic metadata
  const name = parseOrcaString(raw.name) ?? parseOrcaString(raw.filament_settings_id);
  if (name) {
    setField('name', raw.name !== undefined ? 'name' : 'filament_settings_id', name);
  }
  setField('brand', 'filament_vendor', parseOrcaString(raw.filament_vendor));
  setField('material', 'filament_type', parseOrcaString(raw.filament_type));
  const color = parseOrcaString(raw.filament_colour);
  if (color && /^#[0-9a-fA-F]{6}$/.test(color)) {
    setField('colorHex', 'filament_colour', color);
  }
  setField('diameter', 'filament_diameter', parseOrcaNumber(raw.filament_diameter));

  // Temperatures
  setField(
    'nozzleFirstLayer',
    'nozzle_temperature_initial_layer',
    parseOrcaNumber(raw.nozzle_temperature_initial_layer)
  );
  setField('nozzleOtherLayers', 'nozzle_temperature', parseOrcaNumber(raw.nozzle_temperature));

  // Bed temperature fallback order: hot_plate_temp -> textured_plate_temp -> cool_plate_temp
  const bedFirstSource =
    raw.hot_plate_temp_initial_layer !== undefined
      ? 'hot_plate_temp_initial_layer'
      : raw.textured_plate_temp_initial_layer !== undefined
        ? 'textured_plate_temp_initial_layer'
        : 'cool_plate_temp_initial_layer';
  setField('bedFirstLayer', bedFirstSource, parseOrcaNumber(raw[bedFirstSource]));

  const bedOtherSource =
    raw.hot_plate_temp !== undefined
      ? 'hot_plate_temp'
      : raw.textured_plate_temp !== undefined
        ? 'textured_plate_temp'
        : 'cool_plate_temp';
  setField('bedOtherLayers', bedOtherSource, parseOrcaNumber(raw[bedOtherSource]));

  // Calibration
  setField('flowRatio', 'filament_flow_ratio', parseOrcaNumber(raw.filament_flow_ratio));
  setField('pressureAdvance', 'pressure_advance', parseOrcaNumber(raw.pressure_advance));
  setField(
    'maxVolumetricSpeed',
    'filament_max_volumetric_speed',
    parseOrcaNumber(raw.filament_max_volumetric_speed)
  );

  const retrLenSource =
    raw.filament_retraction_length !== undefined ? 'filament_retraction_length' : 'retraction_length';
  setField('retractionLength', retrLenSource, parseOrcaNumber(raw[retrLenSource]));

  const retrSpeedSource =
    raw.filament_retraction_speed !== undefined ? 'filament_retraction_speed' : 'retraction_speed';
  setField('retractionSpeed', retrSpeedSource, parseOrcaNumber(raw[retrSpeedSource]));

  const zHopSource = raw.filament_z_hop !== undefined ? 'filament_z_hop' : 'z_hop';
  setField('zHop', zHopSource, parseOrcaNumber(raw[zHopSource]));

  return { patch, matchedKeys, metaName: name };
}

export function parseOrcaProcessJson(text: string): OrcaParseResult {
  const raw = safeParseJsonObject(text);
  const patch: ParameterValues = {};
  const matchedKeys: string[] = [];

  const setField = (targetKey: string, sourceKey: string, value: string | number | boolean | undefined) => {
    if (value !== undefined) {
      patch[targetKey] = value;
      matchedKeys.push(sourceKey);
    }
  };

  const metaName = parseOrcaString(raw.name) ?? parseOrcaString(raw.print_settings_id);

  // Quality — layers & line widths
  setField('layerHeight', 'layer_height', parseOrcaNumber(raw.layer_height));
  setField('initialLayerHeight', 'initial_layer_print_height', parseOrcaNumber(raw.initial_layer_print_height));
  setField('lineWidthDefault', 'line_width', parseOrcaNumber(raw.line_width));
  setField('lineWidthInitialLayer', 'initial_layer_line_width', parseOrcaNumber(raw.initial_layer_line_width));
  setField('lineWidthOuterWall', 'outer_wall_line_width', parseOrcaNumber(raw.outer_wall_line_width));
  setField('lineWidthInnerWall', 'inner_wall_line_width', parseOrcaNumber(raw.inner_wall_line_width));
  setField('lineWidthSparseInfill', 'sparse_infill_line_width', parseOrcaNumber(raw.sparse_infill_line_width));
  setField('lineWidthTopSurface', 'top_surface_line_width', parseOrcaNumber(raw.top_surface_line_width));
  setField('lineWidthSupport', 'support_line_width', parseOrcaNumber(raw.support_line_width));

  // Walls & Seam
  const wallGen = parseOrcaString(raw.wall_generator)?.toLowerCase();
  if (wallGen === 'arachne' || wallGen === 'classic') {
    setField('wallGenerator', 'wall_generator', wallGen);
  }
  const wallSeq = parseOrcaString(raw.wall_sequence);
  if (wallSeq) {
    setField('wallOrder', 'wall_sequence', normalizeWallOrder(wallSeq));
  }
  const seamPos = parseOrcaString(raw.seam_position);
  if (seamPos) {
    setField('seamPosition', 'seam_position', normalizeSeamPosition(seamPos));
  }
  setField('seamGap', 'seam_gap', parseOrcaString(raw.seam_gap));
  setField('detectThinWall', 'detect_thin_wall', parseOrcaBoolean(raw.detect_thin_wall));

  const scarfRaw = parseOrcaString(raw.seam_slope_type);
  if (scarfRaw) {
    setField('scarfSeam', 'seam_slope_type', normalizeScarfSeam(scarfRaw));
  }

  // Elephant foot & Ironing (OrcaSlicer spells it "elefant_foot_compensation")
  const elephantKey =
    raw.elefant_foot_compensation !== undefined ? 'elefant_foot_compensation' : 'elephant_foot_compensation';
  setField('elephantFootCompensation', elephantKey, parseOrcaNumber(raw[elephantKey]));

  const ironingRaw = parseOrcaString(raw.ironing_type);
  if (ironingRaw) {
    setField('ironingType', 'ironing_type', normalizeIroningType(ironingRaw));
  }
  setField('ironingFlow', 'ironing_flow', parseOrcaNumber(raw.ironing_flow));
  setField('ironingSpeed', 'ironing_speed', parseOrcaNumber(raw.ironing_speed));

  // Strength
  setField('wallLoops', 'wall_loops', parseOrcaNumber(raw.wall_loops));
  setField('topShellLayers', 'top_shell_layers', parseOrcaNumber(raw.top_shell_layers));
  setField('bottomShellLayers', 'bottom_shell_layers', parseOrcaNumber(raw.bottom_shell_layers));
  setField('infillDensity', 'sparse_infill_density', parseOrcaNumber(raw.sparse_infill_density));

  const infillPat = parseOrcaString(raw.sparse_infill_pattern);
  if (infillPat) {
    setField('infillPattern', 'sparse_infill_pattern', normalizeInfillPattern(infillPat));
  }
  const topPat = parseOrcaString(raw.top_surface_pattern);
  if (topPat) {
    setField('topSurfacePattern', 'top_surface_pattern', normalizeSurfacePattern(topPat));
  }
  const bottomPat = parseOrcaString(raw.bottom_surface_pattern);
  if (bottomPat) {
    setField('bottomSurfacePattern', 'bottom_surface_pattern', normalizeSurfacePattern(bottomPat));
  }

  // Speed
  setField('speedInitialLayer', 'initial_layer_speed', parseOrcaNumber(raw.initial_layer_speed));
  setField(
    'speedInitialLayerInfill',
    'initial_layer_infill_speed',
    parseOrcaNumber(raw.initial_layer_infill_speed)
  );
  setField('speedOuterWall', 'outer_wall_speed', parseOrcaNumber(raw.outer_wall_speed));
  setField('speedInnerWall', 'inner_wall_speed', parseOrcaNumber(raw.inner_wall_speed));
  setField('speedSparseInfill', 'sparse_infill_speed', parseOrcaNumber(raw.sparse_infill_speed));
  setField(
    'speedInternalSolidInfill',
    'internal_solid_infill_speed',
    parseOrcaNumber(raw.internal_solid_infill_speed)
  );
  setField('speedTopSurface', 'top_surface_speed', parseOrcaNumber(raw.top_surface_speed));
  setField('speedSupport', 'support_speed', parseOrcaNumber(raw.support_speed));
  setField('speedTravel', 'travel_speed', parseOrcaNumber(raw.travel_speed));
  setField('speedBridge', 'bridge_speed', parseOrcaNumber(raw.bridge_speed));
  setField('speedOverhang10_25', 'overhang_1_4_speed', parseOrcaNumber(raw.overhang_1_4_speed));
  setField('speedOverhang25_50', 'overhang_2_4_speed', parseOrcaNumber(raw.overhang_2_4_speed));
  setField('speedOverhang50_75', 'overhang_3_4_speed', parseOrcaNumber(raw.overhang_3_4_speed));
  setField('speedOverhang75_100', 'overhang_4_4_speed', parseOrcaNumber(raw.overhang_4_4_speed));

  // Acceleration
  setField('accelNormal', 'default_acceleration', parseOrcaNumber(raw.default_acceleration));
  setField('accelOuterWall', 'outer_wall_acceleration', parseOrcaNumber(raw.outer_wall_acceleration));
  setField('accelInnerWall', 'inner_wall_acceleration', parseOrcaNumber(raw.inner_wall_acceleration));
  setField('accelInitialLayer', 'initial_layer_acceleration', parseOrcaNumber(raw.initial_layer_acceleration));
  setField('accelTravel', 'travel_acceleration', parseOrcaNumber(raw.travel_acceleration));

  // Cooling
  setField('fanMinSpeed', 'fan_min_speed', parseOrcaNumber(raw.fan_min_speed));
  setField('fanMaxSpeed', 'fan_max_speed', parseOrcaNumber(raw.fan_max_speed));
  setField('fanOffFirstLayers', 'close_fan_the_first_x_layers', parseOrcaNumber(raw.close_fan_the_first_x_layers));
  setField('slowDownLayerTime', 'slow_down_layer_time', parseOrcaNumber(raw.slow_down_layer_time));

  // Support & Brim
  setField('supportEnabled', 'enable_support', parseOrcaBoolean(raw.enable_support));
  const supType = parseOrcaString(raw.support_type);
  if (supType) {
    setField('supportType', 'support_type', normalizeSupportType(supType));
  }
  setField('supportThresholdAngle', 'support_threshold_angle', parseOrcaNumber(raw.support_threshold_angle));
  setField('supportTopZDistance', 'support_top_z_distance', parseOrcaNumber(raw.support_top_z_distance));
  setField('supportBottomZDistance', 'support_bottom_z_distance', parseOrcaNumber(raw.support_bottom_z_distance));

  const brim = parseOrcaString(raw.brim_type);
  if (brim) {
    setField('brimType', 'brim_type', normalizeBrimType(brim));
  }
  setField('brimWidth', 'brim_width', parseOrcaNumber(raw.brim_width));

  return { patch, matchedKeys, metaName };
}

export function buildFilamentOrcaJson(filament: FilamentProfile): string {
  const v = filament.values;
  const payload = {
    type: 'filament',
    from: 'OrcaBaza',
    name: String(v.name || 'Filament'),
    filament_vendor: [String(v.brand || '')],
    filament_type: [String(v.material || 'PLA')],
    filament_colour: [String(v.colorHex || '#64748b')],
    filament_diameter: [String(v.diameter ?? 1.75)],
    nozzle_temperature_initial_layer: [String(v.nozzleFirstLayer ?? 215)],
    nozzle_temperature: [String(v.nozzleOtherLayers ?? 205)],
    hot_plate_temp_initial_layer: [String(v.bedFirstLayer ?? 65)],
    hot_plate_temp: [String(v.bedOtherLayers ?? 60)],
    filament_flow_ratio: [String(v.flowRatio ?? 0.98)],
    pressure_advance: [String(v.pressureAdvance ?? 0.04)],
    filament_max_volumetric_speed: [String(v.maxVolumetricSpeed ?? 16)],
    filament_retraction_length: [String(v.retractionLength ?? 0.8)],
    filament_retraction_speed: [String(v.retractionSpeed ?? 40)],
    filament_z_hop: [String(v.zHop ?? 0.2)],
  };
  return JSON.stringify(payload, null, 2);
}

export function buildProcessOrcaJson(process: ProcessProfile): string {
  const v = process.values;
  const wallOrderMap: Record<string, string> = {
    'inner/outer': 'inner wall/outer wall',
    'outer/inner': 'outer wall/inner wall',
    'inner/outer/inner': 'inner-outer-inner wall',
  };
  const supportTypeMap: Record<string, string> = {
    tree_auto: 'tree(auto)',
    tree_manual: 'tree(manual)',
    normal_auto: 'normal(auto)',
    normal_manual: 'normal(manual)',
  };

  const payload = {
    type: 'process',
    from: 'OrcaBaza',
    name: process.name,
    layer_height: String(v.layerHeight ?? 0.2),
    initial_layer_print_height: String(v.initialLayerHeight ?? 0.2),
    line_width: String(v.lineWidthDefault ?? 0.42),
    initial_layer_line_width: String(v.lineWidthInitialLayer ?? 0.5),
    outer_wall_line_width: String(v.lineWidthOuterWall ?? 0.42),
    inner_wall_line_width: String(v.lineWidthInnerWall ?? 0.45),
    sparse_infill_line_width: String(v.lineWidthSparseInfill ?? 0.45),
    top_surface_line_width: String(v.lineWidthTopSurface ?? 0.42),
    support_line_width: String(v.lineWidthSupport ?? 0.42),
    wall_generator: String(v.wallGenerator ?? 'arachne'),
    wall_sequence: wallOrderMap[String(v.wallOrder ?? 'inner/outer')] || 'inner wall/outer wall',
    seam_position: String(v.seamPosition ?? 'aligned'),
    seam_gap: String(v.seamGap ?? '10%'),
    detect_thin_wall: v.detectThinWall ? '1' : '0',
    seam_slope_type: String(v.scarfSeam ?? 'none'),
    elefant_foot_compensation: String(v.elephantFootCompensation ?? 0.15),
    ironing_type: String(v.ironingType ?? 'no_ironing'),
    ironing_flow: `${v.ironingFlow ?? 10}%`,
    ironing_speed: String(v.ironingSpeed ?? 30),
    wall_loops: String(v.wallLoops ?? 3),
    top_shell_layers: String(v.topShellLayers ?? 5),
    bottom_shell_layers: String(v.bottomShellLayers ?? 4),
    sparse_infill_density: `${v.infillDensity ?? 15}%`,
    sparse_infill_pattern: String(v.infillPattern ?? 'gyroid'),
    top_surface_pattern: String(v.topSurfacePattern ?? 'monotonicline'),
    bottom_surface_pattern: String(v.bottomSurfacePattern ?? 'monotonic'),
    initial_layer_speed: String(v.speedInitialLayer ?? 50),
    initial_layer_infill_speed: String(v.speedInitialLayerInfill ?? 85),
    outer_wall_speed: String(v.speedOuterWall ?? 160),
    inner_wall_speed: String(v.speedInnerWall ?? 220),
    sparse_infill_speed: String(v.speedSparseInfill ?? 250),
    internal_solid_infill_speed: String(v.speedInternalSolidInfill ?? 200),
    top_surface_speed: String(v.speedTopSurface ?? 150),
    support_speed: String(v.speedSupport ?? 150),
    travel_speed: String(v.speedTravel ?? 500),
    bridge_speed: String(v.speedBridge ?? 50),
    overhang_1_4_speed: String(v.speedOverhang10_25 ?? 0),
    overhang_2_4_speed: String(v.speedOverhang25_50 ?? 60),
    overhang_3_4_speed: String(v.speedOverhang50_75 ?? 30),
    overhang_4_4_speed: String(v.speedOverhang75_100 ?? 15),
    default_acceleration: String(v.accelNormal ?? 10000),
    outer_wall_acceleration: String(v.accelOuterWall ?? 5000),
    inner_wall_acceleration: String(v.accelInnerWall ?? 8000),
    initial_layer_acceleration: String(v.accelInitialLayer ?? 500),
    travel_acceleration: String(v.accelTravel ?? 12000),
    fan_min_speed: [String(v.fanMinSpeed ?? 80)],
    fan_max_speed: [String(v.fanMaxSpeed ?? 100)],
    close_fan_the_first_x_layers: [String(v.fanOffFirstLayers ?? 3)],
    slow_down_layer_time: [String(v.slowDownLayerTime ?? 8)],
    enable_support: v.supportEnabled ? '1' : '0',
    support_type: supportTypeMap[String(v.supportType ?? 'tree_auto')] || 'tree(auto)',
    support_threshold_angle: String(v.supportThresholdAngle ?? 30),
    support_top_z_distance: String(v.supportTopZDistance ?? 0.2),
    support_bottom_z_distance: String(v.supportBottomZDistance ?? 0.2),
    brim_type: String(v.brimType ?? 'no_brim'),
    brim_width: String(v.brimWidth ?? 5),
  };
  return JSON.stringify(payload, null, 2);
}

export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
