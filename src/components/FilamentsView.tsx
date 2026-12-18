import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Copy,
  FileJson,
  FileUp,
  Flame,
  PackagePlus,
  Plus,
  Printer,
  Sparkles,
  Terminal,
  Trash2,
} from 'lucide-react';
import { FILAMENT_SCHEMA, FILAMENT_SECTIONS } from '../data/schema';
import { DependencyImpact, evaluateRule } from '../data/rulesEngine';
import {
  CalibrationHistoryEntry,
  FilamentProfile,
  HardwareSettings,
  ParameterValues,
  ProcessProfile,
  TempTowerData,
} from '../types/orca';
import {
  buildFilamentOrcaJson,
  copyTextSafely,
  parseOrcaFilamentJson,
} from '../utils/orcaPreset';
import { suggestFilamentName } from '../utils/nameGenerator';
import { SchemaForm } from './SchemaForm';
import { TempTowerAnalyzer } from './TempTowerAnalyzer';
import { CalibrationHistorySection } from './CalibrationHistorySection';
import { PressureAdvanceCornerSvg } from './visuals/PressureAdvanceCornerSvg';
import { KlipperCommandsModal } from './KlipperCommandsModal';
import { StarterPackModal } from './StarterPackModal';

export type FilamentSubTab = 'params' | 'tower' | 'history' | 'processes';

interface FilamentsViewProps {
  filaments: FilamentProfile[];
  processes: ProcessProfile[];
  settings: HardwareSettings;
  selectedId: string | null;
  subTab: FilamentSubTab;
  openSections: Record<string, boolean>;
  highlightedKey: string | null;
  onSelectFilament: (id: string) => void;
  onChangeSubTab: (tab: FilamentSubTab) => void;
  onToggleSection: (sectionId: string) => void;
  onUpdateField: (id: string, key: string, value: string | number | boolean) => void;
  onUpdateTower: (id: string, tower: TempTowerData) => void;
  onApplyNozzleTemp: (id: string, temp: number, firstLayerOffset: number | null) => void;
  onAddFilament: () => void;
  onDuplicateFilament: (id: string) => void;
  onDeleteFilament: (id: string) => void;
  onOpenSummary: () => void;
  onOpenProcess: (processId: string) => void;
  onCreateProcessForFilament: (filamentId: string) => void;
  onAddHistoryEntry: (filamentId: string, entry: CalibrationHistoryEntry) => void;
  onDeleteHistoryEntry: (filamentId: string, entryId: string) => void;
  onApplyHistoryEntry: (filamentId: string, entry: CalibrationHistoryEntry) => void;
  onApplyBatchFields: (filamentId: string, patch: ParameterValues, message: string) => void;
  onLoadStarterPack: () => void;
  onNotify: (text: string, tone?: 'ok' | 'error') => void;
}

export function FilamentsView({
  filaments,
  processes,
  settings,
  selectedId,
  subTab,
  openSections,
  highlightedKey,
  onSelectFilament,
  onChangeSubTab,
  onToggleSection,
  onUpdateField,
  onUpdateTower,
  onApplyNozzleTemp,
  onAddFilament,
  onDuplicateFilament,
  onDeleteFilament,
  onOpenSummary,
  onOpenProcess,
  onCreateProcessForFilament,
  onAddHistoryEntry,
  onDeleteHistoryEntry,
  onApplyHistoryEntry,
  onApplyBatchFields,
  onLoadStarterPack,
  onNotify,
}: FilamentsViewProps) {
  const orcaFileInputRef = useRef<HTMLInputElement>(null);
  const [materialFilter, setMaterialFilter] = useState<string>('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [groupBy, setGroupBy] = useState<'none' | 'brand' | 'material' | 'status'>('none');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [klipperModalOpen, setKlipperModalOpen] = useState(false);
  const [starterPackOpen, setStarterPackOpen] = useState(false);
  const [filamentImpact, setFilamentImpact] = useState<DependencyImpact | null>(null);

  const STATUS_LABELS: Record<string, string> = {
    dry: 'Suchy',
    needs_drying: 'Wymaga suszenia',
    low: 'Końcówka <200g',
  };

  const getStatusLabel = (raw: unknown): string => {
    const key = String(raw || 'dry');
    return STATUS_LABELS[key] || key;
  };

  const filteredFilaments = useMemo(() => {
    return filaments.filter((f) => {
      if (materialFilter !== 'all' && String(f.values.material) !== materialFilter) {
        return false;
      }
      if (brandFilter !== 'all' && String(f.values.brand) !== brandFilter) {
        return false;
      }
      if (statusFilter !== 'all' && String(f.values.spoolStatus || 'dry') !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [filaments, materialFilter, brandFilter, statusFilter]);

  const groupedFilaments = useMemo(() => {
    if (groupBy === 'none') {
      return [{ label: null as string | null, items: filteredFilaments }];
    }
    const groups = new Map<string, FilamentProfile[]>();
    for (const fil of filteredFilaments) {
      let keyLabel = 'Inne';
      if (groupBy === 'brand') keyLabel = String(fil.values.brand || 'Bez marki');
      else if (groupBy === 'material') keyLabel = String(fil.values.material || 'Inny materiał');
      else if (groupBy === 'status') keyLabel = getStatusLabel(fil.values.spoolStatus);
      const bucket = groups.get(keyLabel);
      if (bucket) bucket.push(fil);
      else groups.set(keyLabel, [fil]);
    }
    return Array.from(groups.entries())
      .sort(([a], [b]) => a.localeCompare(b, 'pl'))
      .map(([label, items]) => ({ label, items }));
  }, [filteredFilaments, groupBy]);

  const activeFilament =
    filaments.find((f) => f.id === selectedId) || filteredFilaments[0] || filaments[0] || null;

  const assignedProcesses = useMemo(() => {
    if (!activeFilament) return [];
    return processes.filter((p) => p.filamentId === activeFilament.id);
  }, [processes, activeFilament]);

  const usedMaterials = useMemo(
    () => Array.from(new Set(filaments.map((f) => String(f.values.material || '')).filter(Boolean))),
    [filaments]
  );

  const usedBrands = useMemo(
    () => Array.from(new Set(filaments.map((f) => String(f.values.brand || '')).filter(Boolean))),
    [filaments]
  );

  if (filaments.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-6 py-20 text-center space-y-4">
        <h2 className="text-xl font-semibold text-[#eef2f6]">
          Twoja baza filamentów jest pusta
        </h2>
        <p className="text-sm text-[#9aa6b8]">
          Dodaj pierwszą szpulę, aby zapisywać wyniki kalibracji OrcaSlicer, temperatury oraz analizę wieży temperatur.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onAddFilament}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-amber-500 text-[#0b0e14] text-sm font-semibold hover:bg-amber-400 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Dodaj pierwszy filament
          </button>
          <button
            type="button"
            onClick={() => setStarterPackOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-amber-500/40 bg-amber-500/10 text-amber-300 text-sm font-medium hover:bg-amber-500/20 transition-colors cursor-pointer"
          >
            <PackagePlus className="w-4 h-4" />
            Wgraj paczkę startową (Moje marki)
          </button>
        </div>
        {starterPackOpen && (
          <StarterPackModal
            existingFilaments={filaments}
            settings={settings}
            onConfirm={onLoadStarterPack}
            onClose={() => setStarterPackOpen(false)}
          />
        )}
      </div>
    );
  }

  const renderFilamentRow = (fil: FilamentProfile) => {
    const isSelected = activeFilament?.id === fil.id;
    const initial = Number(fil.values.initialWeightG || 1000);
    const remaining = Number(fil.values.remainingWeightG ?? 0);
    const pct = initial > 0 ? Math.max(0, Math.min(100, (remaining / initial) * 100)) : 0;
    const statusKey = String(fil.values.spoolStatus || 'dry');
    const isLow = remaining < 200 || statusKey === 'low';
    const needsDry = statusKey === 'needs_drying';
    const linkedCount = processes.filter((p) => p.filamentId === fil.id).length;

    return (
      <button
        key={fil.id}
        type="button"
        onClick={() => {
          onSelectFilament(fil.id);
          setConfirmDeleteId(null);
        }}
        className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
          isSelected ? 'bg-[#171e2b]' : 'hover:bg-[#131924]'
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className="w-3.5 h-3.5 rounded-sm border border-white/20 shrink-0 mt-1"
            style={{ backgroundColor: String(fil.values.colorHex || '#64748b') }}
            title={String(fil.values.colorName || '')}
          />
          <div className="min-w-0 flex-1">
            <div
              className={`text-sm font-medium truncate ${
                isSelected ? 'text-amber-300' : 'text-[#eef2f6]'
              }`}
            >
              {String(fil.values.name || 'Bez nazwy')}
            </div>
            <div className="text-xs text-[#9aa6b8] mt-0.5 truncate">
              {String(fil.values.brand || '—')} · {String(fil.values.material || '—')} ·{' '}
              <span className="font-mono tabular-nums">
                {String(fil.values.nozzleOtherLayers || '—')}°C
              </span>
            </div>

            <div className="text-[11px] mt-1 truncate flex items-center gap-1.5">
              <span
                className={
                  needsDry
                    ? 'text-amber-400'
                    : isLow
                    ? 'text-rose-400'
                    : 'text-[#6f7e94]'
                }
              >
                {getStatusLabel(statusKey)}
              </span>
              {fil.values.projectGroup && (
                <>
                  <span className="text-[#4f5c70]" aria-hidden="true">·</span>
                  <span className="text-[#6f7e94] truncate">
                    {String(fil.values.projectGroup)}
                  </span>
                </>
              )}
            </div>

            {/* Remaining weight subtle bar */}
            <div className="mt-2 flex items-center gap-2.5">
              <div className="flex-1 h-1 rounded-full bg-[#232d3f] overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    isLow ? 'bg-amber-500' : 'bg-[#6f7e94]'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span
                className={`text-[11px] font-mono tabular-nums shrink-0 ${
                  isLow ? 'text-amber-400' : 'text-[#6f7e94]'
                }`}
              >
                {remaining} g
              </span>
            </div>

            <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#6f7e94] font-mono tabular-nums">
              <span>Flow {String(fil.values.flowRatio ?? '—')}</span>
              <span aria-hidden="true">·</span>
              <span>PA {String(fil.values.pressureAdvance ?? '—')}</span>
              {linkedCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans">{linkedCount} proc.</span>
                </>
              )}
            </div>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[320px_minmax(0,1fr)] min-h-[calc(100vh-4rem)]">
      {/* Left List Column */}
      <aside className="border-b xl:border-b-0 xl:border-r border-[#232d3f] bg-[#0e131c] flex flex-col">
        <div className="p-4 border-b border-[#232d3f] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#eef2f6]">
              Szpule i profile
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#6f7e94]">
              {filteredFilaments.length}/{filaments.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setStarterPackOpen(true)}
            className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md border border-amber-500/35 bg-amber-500/10 text-amber-300 text-[11px] font-medium hover:bg-amber-500/20 hover:border-amber-500/60 transition-colors whitespace-nowrap cursor-pointer"
          >
            <PackagePlus className="w-3.5 h-3.5 shrink-0" />
            Wgraj paczkę startową (Moje marki)
          </button>

          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Filtruj po marce"
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="rounded-md bg-[#171e2b] border border-[#232d3f] px-2.5 py-1.5 text-xs text-[#c5d0df] focus:border-amber-500 focus:outline-none cursor-pointer"
            >
              <option value="all">Marka: wszystkie</option>
              {usedBrands.map((b) => (
                <option key={b} value={b} className="bg-[#111620]">
                  {b}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtruj po materiale"
              value={materialFilter}
              onChange={(e) => setMaterialFilter(e.target.value)}
              className="rounded-md bg-[#171e2b] border border-[#232d3f] px-2.5 py-1.5 text-xs text-[#c5d0df] focus:border-amber-500 focus:outline-none cursor-pointer"
            >
              <option value="all">Mat.: wszystkie</option>
              {usedMaterials.map((m) => (
                <option key={m} value={m} className="bg-[#111620]">
                  {m}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtruj po statusie"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md bg-[#171e2b] border border-[#232d3f] px-2.5 py-1.5 text-xs text-[#c5d0df] focus:border-amber-500 focus:outline-none cursor-pointer"
            >
              <option value="all">Status: wszystkie</option>
              <option value="dry" className="bg-[#111620]">Suchy</option>
              <option value="needs_drying" className="bg-[#111620]">Wymaga suszenia</option>
              <option value="low" className="bg-[#111620]">Końcówka &lt;200g</option>
            </select>
            <select
              aria-label="Grupuj szpule"
              value={groupBy}
              onChange={(e) =>
                setGroupBy(e.target.value as 'none' | 'brand' | 'material' | 'status')
              }
              className="rounded-md bg-[#171e2b] border border-[#232d3f] px-2.5 py-1.5 text-xs text-[#c5d0df] focus:border-amber-500 focus:outline-none cursor-pointer"
            >
              <option value="none">Grupuj: brak</option>
              <option value="brand" className="bg-[#111620]">Grupuj: Marka</option>
              <option value="material" className="bg-[#111620]">Grupuj: Materiał</option>
              <option value="status" className="bg-[#111620]">Grupuj: Status</option>
            </select>
          </div>
        </div>

        <div className="divide-y divide-[#1b2333] overflow-y-auto xl:max-h-[calc(100vh-12.5rem)]">
          {filteredFilaments.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#6f7e94]">
              Brak szpul spełniających wybrane filtry.
            </div>
          ) : (
            groupedFilaments.map((group) => (
              <div key={group.label ?? 'ungrouped'} className="divide-y divide-[#1b2333]">
                {group.label && (
                  <div className="px-4 py-2 bg-[#141a25] border-b border-[#232d3f] flex items-center justify-between text-[11px] font-medium text-[#9aa6b8]">
                    <span className="truncate">{group.label}</span>
                    <span className="font-mono tabular-nums text-[#6f7e94]">
                      {group.items.length}
                    </span>
                  </div>
                )}
                {group.items.map(renderFilamentRow)}
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Right Detail Column */}
      {activeFilament && (
        <main className="min-w-0 flex flex-col">
          {/* Profile Header */}
          <div className="px-5 sm:px-6 pt-6 pb-5 border-b border-[#232d3f] bg-[#111620]">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  className="w-10 h-10 rounded-md border border-white/15 shrink-0 mt-0.5"
                  style={{
                    backgroundColor: String(activeFilament.values.colorHex || '#64748b'),
                  }}
                />
                <div className="min-w-0">
                  <h1 className="text-xl sm:text-2xl font-semibold text-[#eef2f6] truncate">
                    {String(activeFilament.values.name || 'Bez nazwy')}
                  </h1>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9aa6b8] mt-1">
                    <span>{String(activeFilament.values.brand || '—')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{String(activeFilament.values.material || '—')}</span>
                    {activeFilament.values.projectGroup && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{String(activeFilament.values.projectGroup)}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        activeFilament.values.spoolStatus === 'needs_drying'
                          ? 'text-amber-400'
                          : activeFilament.values.spoolStatus === 'low'
                          ? 'text-rose-400'
                          : 'text-[#c5d0df]'
                      }
                    >
                      {getStatusLabel(activeFilament.values.spoolStatus)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {String(activeFilament.values.diameter ?? 1.75)} mm
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {settings.ambientLocation} {settings.ambientTempC}°C
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={() => onDuplicateFilament(activeFilament.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#313f57] text-[#c5d0df] hover:bg-[#171e2b] hover:text-[#eef2f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Duplikuj profil
                </button>
                <button
                  type="button"
                  onClick={onOpenSummary}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#313f57] text-[#c5d0df] hover:bg-[#171e2b] hover:text-[#eef2f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Podsumowanie / Drukuj
                </button>
                {confirmDeleteId === activeFilament.id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-2 text-xs font-medium rounded-md text-[#9aa6b8] hover:text-[#eef2f6] cursor-pointer"
                    >
                      Anuluj
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteFilament(activeFilament.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-3 py-2 text-xs font-semibold rounded-md bg-rose-600 text-white hover:bg-rose-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Usuń teraz
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(activeFilament.id)}
                    aria-label="Usuń profil filamentu"
                    className="p-2 rounded-md border border-[#313f57] text-[#9aa6b8] hover:border-rose-500/60 hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* OrcaSlicer JSON Import / Copy Actions */}
            <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-[#232d3f]/70">
              <button
                type="button"
                onClick={() => orcaFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 hover:border-amber-500/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5 shrink-0" />
                Importuj profil OrcaSlicer (.json)
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyTextSafely(buildFilamentOrcaJson(activeFilament));
                  if (ok) {
                    onNotify('Skopiowano kluczowe wartości filamentu jako JSON');
                  } else {
                    onNotify('Nie udało się skopiować do schowka', 'error');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#313f57] bg-[#171e2b] text-[#c5d0df] hover:border-amber-500/50 hover:text-[#eef2f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5 shrink-0" />
                Kopiuj kluczowe wartości jako JSON
              </button>
              <button
                type="button"
                onClick={() => setKlipperModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#313f57] bg-[#171e2b] text-[#c5d0df] hover:border-amber-500/50 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Terminal className="w-3.5 h-3.5 shrink-0" />
                Kopiuj komendy Klipper
              </button>
              <input
                ref={orcaFileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    try {
                      const result = parseOrcaFilamentJson(String(reader.result || ''));
                      if (result.matchedKeys.length === 0) {
                        onNotify(
                          'Nie znaleziono rozpoznanych kluczy filamentu OrcaSlicer w tym pliku',
                          'error'
                        );
                        return;
                      }
                      onApplyBatchFields(
                        activeFilament.id,
                        result.patch,
                        `Zaimportowano z OrcaSlicer (${result.matchedKeys.length} pól: ${result.matchedKeys.slice(0, 4).join(', ')}${result.matchedKeys.length > 4 ? '…' : ''})`
                      );
                    } catch (err) {
                      onNotify(
                        err instanceof Error ? err.message : 'Błąd odczytu pliku JSON',
                        'error'
                      );
                    }
                  };
                  reader.readAsText(file, 'utf-8');
                  e.target.value = '';
                }}
              />
            </div>

            {/* Key Calibration Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-x-6 gap-y-3 mt-4 pt-4 border-t border-[#232d3f]">
              <div>
                <div className="text-[11px] text-[#6f7e94]">Dysza (1. / kolejne)</div>
                <div className="text-sm font-mono font-medium tabular-nums text-[#eef2f6] mt-0.5">
                  {String(activeFilament.values.nozzleFirstLayer ?? '—')} /{' '}
                  {String(activeFilament.values.nozzleOtherLayers ?? '—')} °C
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#6f7e94]">Stół (1. / kolejne)</div>
                <div className="text-sm font-mono font-medium tabular-nums text-[#eef2f6] mt-0.5">
                  {String(activeFilament.values.bedFirstLayer ?? '—')} /{' '}
                  {String(activeFilament.values.bedOtherLayers ?? '—')} °C
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#6f7e94]">Flow Ratio</div>
                <div className="text-sm font-mono font-medium tabular-nums text-[#eef2f6] mt-0.5">
                  {String(activeFilament.values.flowRatio ?? '—')}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#6f7e94]">Klipper PA</div>
                <div className="text-sm font-mono font-medium tabular-nums text-[#eef2f6] mt-0.5">
                  {String(activeFilament.values.pressureAdvance ?? '—')}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#6f7e94]">Retrakcja</div>
                <div className="text-sm font-mono font-medium tabular-nums text-[#eef2f6] mt-0.5">
                  {String(activeFilament.values.retractionLength ?? '—')} mm @{' '}
                  {String(activeFilament.values.retractionSpeed ?? '—')}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#6f7e94]">Max Volumetric</div>
                <div className="text-sm font-mono font-medium tabular-nums text-[#eef2f6] mt-0.5">
                  {String(activeFilament.values.maxVolumetricSpeed ?? '—')} mm³/s
                </div>
              </div>
            </div>

            {/* Sub-tab Navigation */}
            <div className="flex items-center gap-1 mt-5 -mb-5 overflow-x-auto">
              {(
                [
                  { id: 'params', label: 'Parametry i kalibracja' },
                  { id: 'tower', label: 'Wieża temperatur' },
                  {
                    id: 'history',
                    label: `Historia kalibracji (${(activeFilament.calibrationHistory || []).length})`,
                  },
                  { id: 'processes', label: `Przypisane procesy (${assignedProcesses.length})` },
                ] as const
              ).map((tab) => {
                const active = subTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onChangeSubTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-amber-500 text-amber-300'
                        : 'border-transparent text-[#9aa6b8] hover:text-[#eef2f6]'
                    }`}
                  >
                    {tab.id === 'tower' && <Flame className="w-3.5 h-3.5" />}
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sub-tab Content */}
          {subTab === 'params' && (
            <SchemaForm
              sections={FILAMENT_SECTIONS}
              schema={FILAMENT_SCHEMA}
              values={activeFilament.values}
              openSections={openSections}
              onToggleSection={onToggleSection}
              onChangeField={(key, value) => {
                const prevValue = activeFilament.values[key];
                onUpdateField(activeFilament.id, key, value);
                if (key === 'zHop' && String(prevValue) !== String(value)) {
                  setFilamentImpact(
                    evaluateRule(key, prevValue, value, {
                      ...activeFilament.values,
                      [key]: value,
                    })
                  );
                }
              }}
              brands={settings.brands}
              materials={settings.materials}
              highlightedKey={highlightedKey}
              inlineImpact={filamentImpact}
              onDismissImpact={() => setFilamentImpact(null)}
              renderLabelAction={(field, vals) => {
                if (field.key === 'name') {
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        const suggested = suggestFilamentName(vals, settings.nozzleDiameter);
                        onUpdateField(activeFilament.id, 'name', suggested);
                        onNotify(`Ustawiono sugerowaną nazwę: ${suggested}`);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 hover:border-amber-500/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 shrink-0" />
                      Zaproponuj nazwę
                    </button>
                  );
                }
                return null;
              }}
              renderAfterField={(field, vals) => {
                if (field.key === 'maxVolumetricSpeed') {
                  return (
                    <PressureAdvanceCornerSvg
                      currentPa={
                        typeof vals.pressureAdvance === 'boolean'
                          ? undefined
                          : vals.pressureAdvance
                      }
                      material={String(vals.material || '')}
                    />
                  );
                }
                return null;
              }}
              idPrefix={`fil-${activeFilament.id}`}
            />
          )}

          {subTab === 'tower' && (
            <TempTowerAnalyzer
              key={activeFilament.id}
              filament={activeFilament}
              onUpdateTower={(tower) => onUpdateTower(activeFilament.id, tower)}
              onApplyNozzleTemp={(temp, offset) =>
                onApplyNozzleTemp(activeFilament.id, temp, offset)
              }
            />
          )}

          {subTab === 'history' && (
            <CalibrationHistorySection
              key={activeFilament.id}
              filament={activeFilament}
              onAddEntry={(entry) => onAddHistoryEntry(activeFilament.id, entry)}
              onDeleteEntry={(entryId) => onDeleteHistoryEntry(activeFilament.id, entryId)}
              onApplyEntry={(entry) => onApplyHistoryEntry(activeFilament.id, entry)}
            />
          )}

          {subTab === 'processes' && (
            <div className="p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-[#eef2f6]">
                    Profile procesów przypisane do tej szpuli
                  </h3>
                  <p className="text-xs text-[#9aa6b8] mt-0.5">
                    Szybki podgląd lub utworzenie nowego profilu procesu powiązanego z tym filamentem.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onCreateProcessForFilament(activeFilament.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-amber-500 text-[#0b0e14] text-xs font-semibold hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nowy proces dla szpuli
                </button>
              </div>

              {assignedProcesses.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#313f57] p-8 text-center">
                  <p className="text-sm text-[#eef2f6]">
                    Brak procesów przypisanych wyłącznie do tego filamentu.
                  </p>
                  <p className="text-xs text-[#6f7e94] mt-1">
                    Możesz używać szablonów ogólnych w zakładce „Profile procesów” albo utworzyć dedykowany profil powyżej.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#232d3f] border-y border-[#232d3f]">
                  {assignedProcesses.map((proc) => (
                    <div
                      key={proc.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-[#eef2f6]">
                          {proc.name}
                        </h4>
                        {proc.description && (
                          <p className="text-xs text-[#9aa6b8] mt-0.5">
                            {proc.description}
                          </p>
                        )}
                        <div className="text-xs font-mono tabular-nums text-[#6f7e94] mt-1.5">
                          Warstwa {String(proc.values.layerHeight)} mm · Obrysy{' '}
                          {String(proc.values.wallLoops)} · Wypełnienie{' '}
                          {String(proc.values.infillDensity)}% ({String(proc.values.infillPattern)}) ·
                          Zew. ściana {String(proc.values.speedOuterWall)} mm/s
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenProcess(proc.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#313f57] text-[#c5d0df] hover:border-amber-500/60 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Otwórz proces
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      )}

      {klipperModalOpen && activeFilament && (
        <KlipperCommandsModal
          filament={activeFilament}
          onClose={() => setKlipperModalOpen(false)}
          onNotify={onNotify}
        />
      )}

      {starterPackOpen && (
        <StarterPackModal
          existingFilaments={filaments}
          settings={settings}
          onConfirm={onLoadStarterPack}
          onClose={() => setStarterPackOpen(false)}
        />
      )}
    </div>
  );
}
