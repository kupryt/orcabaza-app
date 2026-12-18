import {
  FILAMENT_SCHEMA,
  FILAMENT_SECTIONS,
  PROCESS_SCHEMA,
  PROCESS_SECTIONS,
  formatFieldValue,
} from '../data/schema';
import { getRuleSummaryForKey } from '../data/rulesEngine';
import {
  FilamentProfile,
  ProcessProfile,
  SearchResultItem,
} from '../types/orca';

/** Normalizes Polish diacritics and case for forgiving live search */
export function normalizeQuery(input: string): string {
  return input
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

const sectionMap = new Map<string, string>(
  [...FILAMENT_SECTIONS, ...PROCESS_SECTIONS].map((s) => [s.id, s.label])
);

function scoreFieldMatch(
  terms: string[],
  labelNorm: string,
  enLabelNorm: string,
  keyNorm: string,
  categoryNorm: string,
  synonymsNorm: string[],
  valueNorm: string,
  profileNorm: string
): number {
  let totalScore = 0;

  for (const term of terms) {
    let termScore = 0;
    if (labelNorm === term || enLabelNorm === term || synonymsNorm.includes(term)) {
      termScore = 100;
    } else if (labelNorm.includes(term)) {
      termScore = 75;
    } else if (enLabelNorm.includes(term)) {
      termScore = 70;
    } else if (synonymsNorm.some((s) => s.includes(term))) {
      termScore = 60;
    } else if (keyNorm.includes(term)) {
      termScore = 45;
    } else if (categoryNorm.includes(term)) {
      termScore = 35;
    } else if (valueNorm.includes(term)) {
      termScore = 30;
    } else if (profileNorm.includes(term)) {
      termScore = 20;
    }

    if (termScore === 0) {
      return 0;
    }
    totalScore += termScore;
  }

  return totalScore;
}

export function searchAllParameters(
  query: string,
  filaments: FilamentProfile[],
  processes: ProcessProfile[],
  scopeFilter: 'all' | 'filament' | 'process' = 'all'
): SearchResultItem[] {
  const normalized = normalizeQuery(query);
  if (!normalized) return [];

  const terms = normalized.split(/\s+/).filter(Boolean);
  const results: SearchResultItem[] = [];
  const filamentById = new Map(filaments.map((f) => [f.id, f]));

  if (scopeFilter === 'all' || scopeFilter === 'filament') {
    for (const filament of filaments) {
      const profileName = String(filament.values.name || 'Bez nazwy');
      const brand = String(filament.values.brand || '');
      const material = String(filament.values.material || '');
      const profileMeta = [brand, material].filter(Boolean).join(' · ') || 'Filament';
      const profileNorm = normalizeQuery(`${profileName} ${brand} ${material}`);

      for (const field of FILAMENT_SCHEMA) {
        if (field.searchable === false) continue;
        const rawValue = filament.values[field.key];
        const formattedValue = formatFieldValue(field, rawValue);
        const categoryLabel = sectionMap.get(field.category) || field.category;

        const score = scoreFieldMatch(
          terms,
          normalizeQuery(field.label),
          normalizeQuery(field.enLabel),
          normalizeQuery(field.key),
          normalizeQuery(categoryLabel),
          field.synonyms.map(normalizeQuery),
          normalizeQuery(formattedValue),
          profileNorm
        );

        if (score > 0) {
          results.push({
            id: `fil:${filament.id}:${field.key}`,
            scope: 'filament',
            profileId: filament.id,
            profileName,
            profileMeta,
            swatchColor: String(filament.values.colorHex || '#64748b'),
            field,
            categoryLabel,
            formattedValue,
            rawValue: rawValue ?? '',
            matchScore: score,
            relatedRule: getRuleSummaryForKey(field.key),
          });
        }
      }
    }
  }

  if (scopeFilter === 'all' || scopeFilter === 'process') {
    for (const process of processes) {
      const linkedFilament = process.filamentId
        ? filamentById.get(process.filamentId)
        : undefined;
      const profileMeta = linkedFilament
        ? `Przypisany · ${String(linkedFilament.values.name || 'Filament')}`
        : process.isTemplate
        ? 'Szablon ogólny'
        : 'Proces';
      const profileNorm = normalizeQuery(
        `${process.name} ${process.description} ${linkedFilament ? String(linkedFilament.values.name || '') : ''}`
      );

      for (const field of PROCESS_SCHEMA) {
        if (field.searchable === false) continue;
        const rawValue = process.values[field.key];
        const formattedValue = formatFieldValue(field, rawValue);
        const categoryLabel = sectionMap.get(field.category) || field.category;

        const score = scoreFieldMatch(
          terms,
          normalizeQuery(field.label),
          normalizeQuery(field.enLabel),
          normalizeQuery(field.key),
          normalizeQuery(categoryLabel),
          field.synonyms.map(normalizeQuery),
          normalizeQuery(formattedValue),
          profileNorm
        );

        if (score > 0) {
          results.push({
            id: `proc:${process.id}:${field.key}`,
            scope: 'process',
            profileId: process.id,
            profileName: process.name,
            profileMeta,
            swatchColor: linkedFilament
              ? String(linkedFilament.values.colorHex || '#f59e0b')
              : undefined,
            field,
            categoryLabel,
            formattedValue,
            rawValue: rawValue ?? '',
            matchScore: score,
            relatedRule: getRuleSummaryForKey(field.key),
          });
        }
      }
    }
  }

  return results.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    if (a.field.label !== b.field.label) return a.field.label.localeCompare(b.field.label, 'pl');
    return a.profileName.localeCompare(b.profileName, 'pl');
  });
}
