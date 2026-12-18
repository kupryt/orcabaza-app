import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, CheckCircle2 } from 'lucide-react';
import {
  FILAMENT_SCHEMA,
  FILAMENT_SECTIONS,
  PROCESS_SCHEMA,
  PROCESS_SECTIONS,
  formatFieldValue,
} from '../data/schema';
import { FilamentProfile, ProcessProfile } from '../types/orca';

type CompareMode = 'filaments' | 'processes';

interface CompareViewProps {
  filaments: FilamentProfile[];
  processes: ProcessProfile[];
}

function areValuesDifferent(
  rawA: string | number | boolean | undefined,
  rawB: string | number | boolean | undefined
): boolean {
  const norm = (v: string | number | boolean | undefined): string => {
    if (v === undefined || v === null) return '';
    if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    return v.trim();
  };
  return norm(rawA) !== norm(rawB);
}

export function CompareView({ filaments, processes }: CompareViewProps) {
  const [mode, setMode] = useState<CompareMode>(() =>
    filaments.length >= 2 || processes.length < 2 ? 'filaments' : 'processes'
  );
  const [filAId, setFilAId] = useState<string>(filaments[0]?.id || '');
  const [filBId, setFilBId] = useState<string>(filaments[1]?.id || filaments[0]?.id || '');
  const [procAId, setProcAId] = useState<string>(processes[0]?.id || '');
  const [procBId, setProcBId] = useState<string>(processes[1]?.id || processes[0]?.id || '');
  const [onlyDifferences, setOnlyDifferences] = useState<boolean>(false);

  const items = mode === 'filaments' ? filaments : processes;
  const sections = mode === 'filaments' ? FILAMENT_SECTIONS : PROCESS_SECTIONS;
  const schema = mode === 'filaments' ? FILAMENT_SCHEMA : PROCESS_SCHEMA;

  const selectedAId = mode === 'filaments' ? filAId : procAId;
  const selectedBId = mode === 'filaments' ? filBId : procBId;

  const profileA = useMemo(
    () => items.find((i) => i.id === selectedAId) || items[0] || null,
    [items, selectedAId]
  );
  const profileB = useMemo(
    () => items.find((i) => i.id === selectedBId) || items[1] || items[0] || null,
    [items, selectedBId]
  );

  const getItemName = (item: FilamentProfile | ProcessProfile | null): string => {
    if (!item) return '—';
    if ('name' in item) return item.name || 'Proces';
    return String(item.values.name || 'Filament');
  };

  const setA = (id: string) => {
    if (mode === 'filaments') setFilAId(id);
    else setProcAId(id);
  };

  const setB = (id: string) => {
    if (mode === 'filaments') setFilBId(id);
    else setProcBId(id);
  };

  const handleSwap = () => {
    if (!profileA || !profileB) return;
    if (mode === 'filaments') {
      setFilAId(profileB.id);
      setFilBId(profileA.id);
    } else {
      setProcAId(profileB.id);
      setProcBId(profileA.id);
    }
  };

  const groupedRows = useMemo(() => {
    let totalCount = 0;
    let diffCount = 0;

    const groups = sections
      .map((section) => {
        const rows = schema
          .filter((field) => field.category === section.id)
          .map((field) => {
            const rawA = profileA?.values[field.key];
            const rawB = profileB?.values[field.key];
            const isDifferent = areValuesDifferent(rawA, rawB);
            totalCount += 1;
            if (isDifferent) diffCount += 1;

            return {
              field,
              formattedA: formatFieldValue(field, rawA),
              formattedB: formatFieldValue(field, rawB),
              rawA,
              rawB,
              isDifferent,
            };
          })
          .filter((row) => (onlyDifferences ? row.isDifferent : true));

        return { section, rows };
      })
      .filter((g) => g.rows.length > 0);

    return { groups, totalCount, diffCount };
  }, [sections, schema, profileA, profileB, onlyDifferences]);

  const selectClass =
    'w-full rounded-md bg-[#171e2b] border border-[#232d3f] px-3 py-2 text-xs sm:text-sm text-[#eef2f6] focus:border-amber-500 focus:outline-none cursor-pointer';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#232d3f] pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-[#eef2f6]">
            Porównaj profile
          </h1>
          <p className="text-sm text-[#9aa6b8] mt-1">
            Zestaw dwa dowolne filamenty lub dwa profile procesów, aby szybko wychwycić różnice w ustawieniach.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="inline-grid grid-cols-2 gap-1 p-1 rounded-md bg-[#171e2b] border border-[#232d3f] shrink-0 self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setMode('filaments')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'filaments'
                ? 'bg-amber-500 text-[#0b0e14] font-semibold'
                : 'text-[#9aa6b8] hover:text-[#eef2f6]'
            }`}
          >
            Filamenty ({filaments.length})
          </button>
          <button
            type="button"
            onClick={() => setMode('processes')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'processes'
                ? 'bg-amber-500 text-[#0b0e14] font-semibold'
                : 'text-[#9aa6b8] hover:text-[#eef2f6]'
            }`}
          >
            Profile Procesów ({processes.length})
          </button>
        </div>
      </div>

      {/* Empty Guard */}
      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#313f57] p-12 text-center space-y-2">
          <p className="text-sm font-medium text-[#eef2f6]">
            Brak zapisanych profili do porównania.
          </p>
          <p className="text-xs text-[#6f7e94]">
            Dodaj przynajmniej dwa profile w wybranej kategorii.
          </p>
        </div>
      ) : (
        <>
          {/* Profile Selectors + Filter Toggle */}
          <div className="rounded-lg border border-[#232d3f] bg-[#111620] p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-end">
              <div className="flex flex-col gap-1.5 min-w-0">
                <label htmlFor="compare-select-a" className="text-xs font-medium text-[#c5d0df]">
                  Profil A
                </label>
                <select
                  id="compare-select-a"
                  value={profileA?.id || ''}
                  onChange={(e) => setA(e.target.value)}
                  className={selectClass}
                >
                  {items.map((item) => (
                    <option key={item.id} value={item.id} className="bg-[#111620]">
                      {getItemName(item)}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleSwap}
                title="Zamień Profil A i Profil B"
                aria-label="Zamień Profil A i Profil B"
                className="inline-flex items-center justify-center p-2.5 rounded-md border border-[#313f57] bg-[#171e2b] text-[#9aa6b8] hover:border-amber-500/60 hover:text-amber-300 transition-colors cursor-pointer self-center md:self-end"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>

              <div className="flex flex-col gap-1.5 min-w-0">
                <label htmlFor="compare-select-b" className="text-xs font-medium text-[#c5d0df]">
                  Profil B
                </label>
                <select
                  id="compare-select-b"
                  value={profileB?.id || ''}
                  onChange={(e) => setB(e.target.value)}
                  className={selectClass}
                >
                  {items.map((item) => (
                    <option key={item.id} value={item.id} className="bg-[#111620]">
                      {getItemName(item)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#232d3f]">
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <button
                  type="button"
                  role="switch"
                  aria-checked={onlyDifferences}
                  onClick={() => setOnlyDifferences((prev) => !prev)}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    onlyDifferences
                      ? 'bg-amber-500 border-amber-400'
                      : 'bg-[#171e2b] border-[#313f57]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                      onlyDifferences
                        ? 'translate-x-4 bg-[#0b0e14]'
                        : 'translate-x-0.5 bg-[#9aa6b8]'
                    }`}
                  />
                </button>
                <span className="text-xs font-medium text-[#eef2f6]">
                  Pokaż tylko różnice
                </span>
              </label>

              <div className="text-xs font-mono tabular-nums text-[#9aa6b8]">
                Różnice:{' '}
                <span
                  className={
                    groupedRows.diffCount > 0 ? 'text-amber-300 font-semibold' : 'text-emerald-400'
                  }
                >
                  {groupedRows.diffCount}
                </span>{' '}
                / {groupedRows.totalCount} parametrów
              </div>
            </div>
          </div>

          {/* Comparison Table */}
          {groupedRows.groups.length === 0 ? (
            <div className="rounded-lg border border-[#232d3f] bg-[#111620] p-12 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
              <p className="text-sm font-medium text-[#eef2f6]">
                Brak różnic między wybranymi profilami.
              </p>
              <p className="text-xs text-[#6f7e94]">
                Oba profile mają identyczne wartości wszystkich porównywanych parametrów.
              </p>
            </div>
          ) : (
            <div className="rounded-lg border border-[#232d3f] bg-[#111620] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="border-b border-[#232d3f] bg-[#141a25] text-[11px] font-semibold text-[#9aa6b8]">
                      <th className="py-3 px-4 w-[36%]">Parametr</th>
                      <th className="py-3 px-4 w-[32%] text-[#eef2f6]">
                        <span className="text-[#6f7e94] font-normal mr-1.5">A:</span>
                        {getItemName(profileA)}
                      </th>
                      <th className="py-3 px-4 w-[32%] text-[#eef2f6]">
                        <span className="text-[#6f7e94] font-normal mr-1.5">B:</span>
                        {getItemName(profileB)}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupedRows.groups.map(({ section, rows }) => (
                      <React.Fragment key={section.id}>
                        <tr className="border-y border-[#232d3f] bg-[#0e131c]">
                          <td
                            colSpan={3}
                            className="py-2 px-4 text-[11px] font-semibold text-[#9aa6b8]"
                          >
                            {section.label}{' '}
                            <span className="text-[#6f7e94] font-normal">· {section.enLabel}</span>
                          </td>
                        </tr>
                        {rows.map(({ field, formattedA, formattedB, rawA, rawB, isDifferent }) => (
                          <tr
                            key={field.key}
                            className={`border-b border-[#1b2333] last:border-b-0 transition-colors ${
                              isDifferent
                                ? 'bg-amber-500/[0.08] shadow-[inset_0_1px_0_rgba(245,158,11,0.22),inset_0_-1px_0_rgba(245,158,11,0.22)]'
                                : 'hover:bg-[#141a25]/60'
                            }`}
                          >
                            <td className="py-2.5 px-4 align-top">
                              <div
                                className={`text-xs font-medium ${
                                  isDifferent ? 'text-amber-200' : 'text-[#c5d0df]'
                                }`}
                              >
                                {field.label}
                              </div>
                              <div className="text-[11px] text-[#6f7e94]">{field.enLabel}</div>
                            </td>

                            <td className="py-2.5 px-4 align-top">
                              {field.type === 'color' ? (
                                <span className="inline-flex items-center gap-2 font-mono text-xs tabular-nums text-[#eef2f6]">
                                  <span
                                    className="w-3.5 h-3.5 rounded-sm border border-white/20 shrink-0"
                                    style={{ backgroundColor: String(rawA || '#64748b') }}
                                  />
                                  {formattedA}
                                </span>
                              ) : (
                                <span
                                  className={`text-xs font-mono tabular-nums break-words ${
                                    isDifferent
                                      ? 'text-amber-300 font-semibold'
                                      : 'text-[#c5d0df]'
                                  }`}
                                >
                                  {formattedA}
                                </span>
                              )}
                            </td>

                            <td className="py-2.5 px-4 align-top">
                              {field.type === 'color' ? (
                                <span className="inline-flex items-center gap-2 font-mono text-xs tabular-nums text-[#eef2f6]">
                                  <span
                                    className="w-3.5 h-3.5 rounded-sm border border-white/20 shrink-0"
                                    style={{ backgroundColor: String(rawB || '#64748b') }}
                                  />
                                  {formattedB}
                                </span>
                              ) : (
                                <span
                                  className={`text-xs font-mono tabular-nums break-words ${
                                    isDifferent
                                      ? 'text-amber-300 font-semibold'
                                      : 'text-[#c5d0df]'
                                  }`}
                                >
                                  {formattedB}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
