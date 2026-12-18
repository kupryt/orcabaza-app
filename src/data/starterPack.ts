import { FILAMENT_SCHEMA, buildDefaultValues } from './schema';
import { FilamentProfile, HardwareSettings } from '../types/orca';
import { createDefaultTempTower, createId } from '../utils/storage';

export interface StarterTemplateSpec {
  name: string;
  brand: string;
  material: string;
  colorName: string;
  colorHex: string;
  nozzleFirstLayer: number;
  nozzleOtherLayers: number;
  bedFirstLayer: number;
  bedOtherLayers: number;
  flowRatio: number;
  pressureAdvance: number;
  retractionLength: number;
  retractionSpeed: number;
  maxVolumetricSpeed: number;
  zHop: number;
  extraNote?: string;
}

export const STARTER_PACK_TEMPLATES: StarterTemplateSpec[] = [
  // --- SUNLU ---
  {
    name: 'Sunlu PLA+ — Startowy (stal 0.4)',
    brand: 'Sunlu',
    material: 'PLA+',
    colorName: 'Czarny',
    colorHex: '#1e293b',
    nozzleFirstLayer: 220,
    nozzleOtherLayers: 215,
    bedFirstLayer: 65,
    bedOtherLayers: 60,
    flowRatio: 0.96,
    pressureAdvance: 0.036,
    retractionLength: 0.8,
    retractionSpeed: 40,
    maxVolumetricSpeed: 18,
    zHop: 0.2,
  },
  {
    name: 'Sunlu PLA Matte — Startowy (stal 0.4)',
    brand: 'Sunlu',
    material: 'PLA Matte',
    colorName: 'Szary mat',
    colorHex: '#64748b',
    nozzleFirstLayer: 218,
    nozzleOtherLayers: 212,
    bedFirstLayer: 65,
    bedOtherLayers: 60,
    flowRatio: 0.97,
    pressureAdvance: 0.038,
    retractionLength: 0.9,
    retractionSpeed: 40,
    maxVolumetricSpeed: 15,
    zHop: 0.2,
  },
  {
    name: 'Sunlu Silk PLA — Startowy (stal 0.4)',
    brand: 'Sunlu',
    material: 'Silk PLA',
    colorName: 'Złoty jedwab',
    colorHex: '#d4a017',
    nozzleFirstLayer: 225,
    nozzleOtherLayers: 220,
    bedFirstLayer: 65,
    bedOtherLayers: 60,
    flowRatio: 0.96,
    pressureAdvance: 0.042,
    retractionLength: 0.9,
    retractionSpeed: 38,
    maxVolumetricSpeed: 12,
    zHop: 0.2,
    extraNote: 'Obrys zewnętrzny 40–60 mm/s dla maksymalnego połysku.',
  },
  {
    name: 'Sunlu PETG — Startowy (stal 0.4)',
    brand: 'Sunlu',
    material: 'PETG',
    colorName: 'Biały',
    colorHex: '#e2e8f0',
    nozzleFirstLayer: 245,
    nozzleOtherLayers: 240,
    bedFirstLayer: 85,
    bedOtherLayers: 80,
    flowRatio: 0.95,
    pressureAdvance: 0.046,
    retractionLength: 1.0,
    retractionSpeed: 35,
    maxVolumetricSpeed: 13,
    zHop: 0.25,
  },

  // --- JAYO ---
  {
    name: 'JAYO PLA+ — Startowy (stal 0.4)',
    brand: 'JAYO',
    material: 'PLA+',
    colorName: 'Granatowy',
    colorHex: '#1d4ed8',
    nozzleFirstLayer: 220,
    nozzleOtherLayers: 215,
    bedFirstLayer: 65,
    bedOtherLayers: 60,
    flowRatio: 0.96,
    pressureAdvance: 0.036,
    retractionLength: 0.8,
    retractionSpeed: 40,
    maxVolumetricSpeed: 18,
    zHop: 0.2,
  },
  {
    name: 'JAYO High Speed PETG — Startowy (stal 0.4)',
    brand: 'JAYO',
    material: 'High Speed PETG',
    colorName: 'Grafitowy',
    colorHex: '#334155',
    nozzleFirstLayer: 250,
    nozzleOtherLayers: 245,
    bedFirstLayer: 85,
    bedOtherLayers: 80,
    flowRatio: 0.96,
    pressureAdvance: 0.042,
    retractionLength: 0.9,
    retractionSpeed: 40,
    maxVolumetricSpeed: 20,
    zHop: 0.2,
  },

  // --- ROSA3D ---
  {
    name: 'Rosa3D PLA Starter — Startowy (stal 0.4)',
    brand: 'Rosa3D',
    material: 'PLA',
    colorName: 'Antracyt',
    colorHex: '#374151',
    nozzleFirstLayer: 218,
    nozzleOtherLayers: 210,
    bedFirstLayer: 65,
    bedOtherLayers: 60,
    flowRatio: 0.98,
    pressureAdvance: 0.035,
    retractionLength: 0.8,
    retractionSpeed: 40,
    maxVolumetricSpeed: 16,
    zHop: 0.2,
  },
  {
    name: 'Rosa3D PLA+ — Startowy (stal 0.4)',
    brand: 'Rosa3D',
    material: 'PLA+',
    colorName: 'Zielony',
    colorHex: '#15803d',
    nozzleFirstLayer: 222,
    nozzleOtherLayers: 215,
    bedFirstLayer: 65,
    bedOtherLayers: 60,
    flowRatio: 0.97,
    pressureAdvance: 0.036,
    retractionLength: 0.8,
    retractionSpeed: 40,
    maxVolumetricSpeed: 17,
    zHop: 0.2,
  },
  {
    name: 'Rosa3D PETG — Startowy (stal 0.4)',
    brand: 'Rosa3D',
    material: 'PETG',
    colorName: 'Pomarańczowy',
    colorHex: '#ea580c',
    nozzleFirstLayer: 245,
    nozzleOtherLayers: 240,
    bedFirstLayer: 85,
    bedOtherLayers: 80,
    flowRatio: 0.95,
    pressureAdvance: 0.048,
    retractionLength: 1.1,
    retractionSpeed: 35,
    maxVolumetricSpeed: 13,
    zHop: 0.25,
  },

  // --- SMARTFIL ---
  {
    name: 'Smartfil PLA — Startowy (stal 0.4)',
    brand: 'Smartfil',
    material: 'PLA',
    colorName: 'Kość słoniowa',
    colorHex: '#e7e5e4',
    nozzleFirstLayer: 218,
    nozzleOtherLayers: 212,
    bedFirstLayer: 65,
    bedOtherLayers: 60,
    flowRatio: 0.98,
    pressureAdvance: 0.034,
    retractionLength: 0.8,
    retractionSpeed: 40,
    maxVolumetricSpeed: 16,
    zHop: 0.2,
  },
  {
    name: 'Smartfil PETG — Startowy (stal 0.4)',
    brand: 'Smartfil',
    material: 'PETG',
    colorName: 'Ciemnoszary',
    colorHex: '#475569',
    nozzleFirstLayer: 248,
    nozzleOtherLayers: 242,
    bedFirstLayer: 85,
    bedOtherLayers: 80,
    flowRatio: 0.96,
    pressureAdvance: 0.045,
    retractionLength: 1.0,
    retractionSpeed: 35,
    maxVolumetricSpeed: 14,
    zHop: 0.25,
  },

  // --- PROFESSIONAL LAB ---
  {
    name: 'Professional Lab PETG — Startowy (stal 0.4)',
    brand: 'Professional Lab',
    material: 'PETG',
    colorName: 'Niebieski',
    colorHex: '#0284c7',
    nozzleFirstLayer: 248,
    nozzleOtherLayers: 242,
    bedFirstLayer: 85,
    bedOtherLayers: 80,
    flowRatio: 0.96,
    pressureAdvance: 0.046,
    retractionLength: 1.0,
    retractionSpeed: 35,
    maxVolumetricSpeed: 13,
    zHop: 0.25,
  },
  {
    name: 'Professional Lab PETG Transparent — Startowy (stal 0.4)',
    brand: 'Professional Lab',
    material: 'PETG',
    colorName: 'Transparentny',
    colorHex: '#bae6fd',
    nozzleFirstLayer: 252,
    nozzleOtherLayers: 245,
    bedFirstLayer: 85,
    bedOtherLayers: 80,
    flowRatio: 0.98,
    pressureAdvance: 0.048,
    retractionLength: 1.1,
    retractionSpeed: 35,
    maxVolumetricSpeed: 11,
    zHop: 0.25,
    extraNote: 'Do efektu szkła: 100% Aligned Rectilinear, chłodzenie 0–10%, wolno 20–40 mm/s.',
  },
];

export function buildStarterPackFilaments(
  existingFilaments: FilamentProfile[],
  settings: HardwareSettings
): { added: FilamentProfile[]; skippedCount: number; newBrands: string[]; newMaterials: string[] } {
  const existingNames = new Set(
    existingFilaments.map((f) => String(f.values.name || '').trim().toLowerCase())
  );
  const defaults = buildDefaultValues(FILAMENT_SCHEMA);
  const now = new Date().toISOString();

  const added: FilamentProfile[] = [];
  let skippedCount = 0;

  for (const spec of STARTER_PACK_TEMPLATES) {
    if (existingNames.has(spec.name.trim().toLowerCase())) {
      skippedCount += 1;
      continue;
    }

    const noteParts = [
      'Wartość startowa – do dokładnej kalibracji.',
      `Założenia: ${settings.printerName}, dysza ${settings.nozzleDiameter} mm ${settings.nozzleMaterial.toLowerCase()}, ${settings.ambientLocation.toLowerCase()} ~${settings.ambientTempC}°C (+5°C korekta).`,
    ];
    if (spec.extraNote) noteParts.push(spec.extraNote);

    added.push({
      id: createId('fil'),
      createdAt: now,
      updatedAt: now,
      values: {
        ...defaults,
        name: spec.name,
        brand: spec.brand,
        material: spec.material,
        projectGroup: 'Paczka startowa',
        spoolStatus: 'dry',
        colorName: spec.colorName,
        colorHex: spec.colorHex,
        diameter: 1.75,
        initialWeightG: 1000,
        remainingWeightG: 1000,
        lastDriedDate: '',
        dryingNote: 'Szablon startowy — po otwarciu szpuli wpisz datę suszenia.',
        nozzleFirstLayer: spec.nozzleFirstLayer,
        nozzleOtherLayers: spec.nozzleOtherLayers,
        bedFirstLayer: spec.bedFirstLayer,
        bedOtherLayers: spec.bedOtherLayers,
        ambientTempOffset: `+5°C pod stal ${settings.nozzleDiameter} mm i ${settings.ambientLocation.toLowerCase()} ${settings.ambientTempC}°C`,
        flowRatio: spec.flowRatio,
        pressureAdvance: spec.pressureAdvance,
        maxVolumetricSpeed: spec.maxVolumetricSpeed,
        tempTowerResult: spec.nozzleOtherLayers,
        retractionLength: spec.retractionLength,
        retractionSpeed: spec.retractionSpeed,
        zHop: spec.zHop,
        testNotes: noteParts.join(' '),
      },
      tempTower: createDefaultTempTower(spec.material),
      calibrationHistory: [],
    });
  }

  const brandSet = new Set(settings.brands);
  const newBrands: string[] = [];
  for (const spec of STARTER_PACK_TEMPLATES) {
    if (!brandSet.has(spec.brand)) {
      brandSet.add(spec.brand);
      newBrands.push(spec.brand);
    }
  }

  const materialSet = new Set(settings.materials);
  const newMaterials: string[] = [];
  for (const spec of STARTER_PACK_TEMPLATES) {
    if (!materialSet.has(spec.material)) {
      materialSet.add(spec.material);
      newMaterials.push(spec.material);
    }
  }

  return { added, skippedCount, newBrands, newMaterials };
}
