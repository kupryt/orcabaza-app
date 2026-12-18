export type FieldType =
  | 'text'
  | 'number'
  | 'select'
  | 'textarea'
  | 'color'
  | 'date'
  | 'boolean'
  | 'brand-select'
  | 'material-select';

export interface FieldOption {
  value: string;
  label: string;
  enLabel?: string;
}

export interface SchemaSection {
  id: string;
  label: string;
  enLabel: string;
  description: string;
  defaultOpen?: boolean;
}

export interface FieldDefinition {
  key: string;
  label: string;
  enLabel: string;
  category: string;
  subGroup?: string;
  type: FieldType;
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  placeholder?: string;
  description?: string;
  options?: FieldOption[];
  synonyms: string[];
  defaultValue: string | number | boolean;
  searchable?: boolean;
  fullWidth?: boolean;
}

export type ParameterValues = Record<string, string | number | boolean>;

export type TowerRating = 'best' | 'good' | 'poor' | 'none';
export type TowerStringing = 'none' | 'low' | 'medium' | 'high';
export type TowerOverhang = 'clean' | 'slight' | 'droop';
export type TowerFinish = 'matte' | 'satin' | 'glossy';

export interface TempTowerBlock {
  id: string;
  temp: number;
  heightFromMm: number;
  heightToMm: number;
  rating: TowerRating;
  stringing: TowerStringing;
  overhang: TowerOverhang;
  finish: TowerFinish;
  note: string;
}

export interface TempTowerData {
  baseHeightMm: number;
  stepHeightMm: number;
  minTemp: number;
  maxTemp: number;
  stepTemp: number;
  selectedTemp: number | null;
  blocks: TempTowerBlock[];
  summaryNote: string;
}

export type CalibrationTestType =
  | 'Flow Ratio'
  | 'Pressure Advance'
  | 'Wieża temperatur'
  | 'Retrakcja i Z-hop'
  | 'Max Volumetric Speed'
  | 'Pełna kalibracja';

export interface CalibrationHistoryEntry {
  id: string;
  date: string;
  testType: CalibrationTestType;
  rating: 1 | 2 | 3 | 4 | 5;
  note: string;
  appliedValues: Partial<Record<string, string | number | boolean>>;
}

export interface FilamentProfile {
  id: string;
  createdAt: string;
  updatedAt: string;
  values: ParameterValues;
  tempTower?: TempTowerData;
  calibrationHistory?: CalibrationHistoryEntry[];
}

export interface ProcessProfile {
  id: string;
  name: string;
  description: string;
  isTemplate: boolean;
  /** Empty / null means general template (not tied to a single filament) */
  filamentId: string | null;
  createdAt: string;
  updatedAt: string;
  values: ParameterValues;
}

export interface HardwareSettings {
  printerName: string;
  hotend: string;
  nozzleDiameter: number;
  nozzleMaterial: string;
  ambientLocation: string;
  ambientTempC: number;
  ambientCorrectionNote: string;
  brands: string[];
  materials: string[];
}

export interface OrcaDatabase {
  schemaVersion: number;
  exportedAt?: string;
  settings: HardwareSettings;
  filaments: FilamentProfile[];
  processes: ProcessProfile[];
}

export type ActiveTab =
  | 'filaments'
  | 'processes'
  | 'compare'
  | 'calculators'
  | 'diagnostics'
  | 'effects'
  | 'klipper'
  | 'settings';

export interface SearchResultItem {
  id: string;
  scope: 'filament' | 'process';
  profileId: string;
  profileName: string;
  profileMeta: string;
  swatchColor?: string;
  field: FieldDefinition;
  categoryLabel: string;
  formattedValue: string;
  rawValue: string | number | boolean;
  matchScore: number;
  relatedRule?: string;
}
