import React, { useMemo, useRef, useState } from 'react';
import { Copy, FileJson, FileUp, Plus, Printer, Sparkles, Trash2 } from 'lucide-react';
import { PROCESS_SCHEMA, PROCESS_SECTIONS } from '../data/schema';
import {
  DependencyImpact,
  evaluateRule,
  getLockedProcessFields,
} from '../data/rulesEngine';
import { FilamentProfile, ParameterValues, ProcessProfile } from '../types/orca';
import {
  buildProcessOrcaJson,
  copyTextSafely,
  parseOrcaProcessJson,
} from '../utils/orcaPreset';
import { PROCESS_GOAL_TAGS, suggestProcessName } from '../utils/nameGenerator';
import { SchemaForm } from './SchemaForm';
import { LayerCrossSectionSvg } from './visuals/LayerCrossSectionSvg';
import { WallOrderSvg } from './visuals/WallOrderSvg';
import { SupportZDistanceSvg } from './visuals/SupportZDistanceSvg';

interface ProcessesViewProps {
  processes: ProcessProfile[];
  filaments: FilamentProfile[];
  selectedId: string | null;
  openSections: Record<string, boolean>;
  highlightedKey: string | null;
  onSelectProcess: (id: string) => void;
  onToggleSection: (sectionId: string) => void;
  onEnsureSectionOpen: (sectionId: string) => void;
  onHighlightKey: (key: string, domId: string) => void;
  onUpdateMeta: (
    id: string,
    patch: Partial<Pick<ProcessProfile, 'name' | 'description' | 'isTemplate' | 'filamentId'>>
  ) => void;
  onUpdateField: (id: string, key: string, value: string | number | boolean) => void;
  onApplyBatchFields: (id: string, patch: ParameterValues, summaryMessage: string) => void;
  onAddProcess: () => void;
  onDuplicateProcess: (id: string) => void;
  onDeleteProcess: (id: string) => void;
  onOpenSummary: () => void;
  onNotify: (text: string, tone?: 'ok' | 'error') => void;
}

export function ProcessesView({
  processes,
  filaments,
  selectedId,
  openSections,
  highlightedKey,
  onSelectProcess,
  onToggleSection,
  onEnsureSectionOpen,
  onHighlightKey,
  onUpdateMeta,
  onUpdateField,
  onApplyBatchFields,
  onAddProcess,
  onDuplicateProcess,
  onDeleteProcess,
  onOpenSummary,
  onNotify,
}: ProcessesViewProps) {
  const orcaFileInputRef = useRef<HTMLInputElement>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'templates' | 'assigned'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [impact, setImpact] = useState<DependencyImpact | null>(null);
  const [activeGoalSlug, setActiveGoalSlug] = useState<string | undefined>(undefined);

  const filamentById = useMemo(
    () => new Map(filaments.map((f) => [f.id, f])),
    [filaments]
  );

  const fieldCategoryByKey = useMemo(
    () => new Map(PROCESS_SCHEMA.map((f) => [f.key, f.category])),
    []
  );

  const filteredProcesses = useMemo(() => {
    return processes.filter((p) => {
      if (filterMode === 'templates') return p.isTemplate || !p.filamentId;
      if (filterMode === 'assigned') return Boolean(p.filamentId);
      return true;
    });
  }, [processes, filterMode]);

  const activeProcess =
    processes.find((p) => p.id === selectedId) || filteredProcesses[0] || processes[0] || null;

  const activeLinkedFilament = useMemo(() => {
    if (!activeProcess?.filamentId) return undefined;
    return filamentById.get(activeProcess.filamentId);
  }, [activeProcess, filamentById]);

  const lockedKeys = useMemo(() => {
    if (!activeProcess) return {};
    return getLockedProcessFields(activeProcess.values);
  }, [activeProcess]);

  const handleFieldChange = (proc: ProcessProfile, key: string, value: string | number | boolean) => {
    const prevValue = proc.values[key];
    onUpdateField(proc.id, key, value);
    if (String(prevValue) !== String(value)) {
      const nextValues = { ...proc.values, [key]: value };
      const evaluated = evaluateRule(
        key,
        prevValue,
        value,
        nextValues,
        activeLinkedFilament
      );
      setImpact(evaluated);
    }
  };

  const handleApplySuggestions = () => {
    if (!activeProcess || !impact || impact.suggestedChanges.length === 0) return;
    const patch: ParameterValues = {};
    for (const change of impact.suggestedChanges) {
      patch[change.key] = change.value;
    }
    const count = impact.suggestedChanges.length;
    onApplyBatchFields(
      activeProcess.id,
      patch,
      `Zastosowano sugerowane zmiany (${count} ${count === 1 ? 'parametr' : count >= 2 && count <= 4 ? 'parametry' : 'parametrów'})`
    );
    setImpact((prev) => (prev ? { ...prev, suggestedChanges: [] } : null));
  };

  const handleFocusField = (key: string) => {
    if (!activeProcess) return;
    const category = fieldCategoryByKey.get(key);
    if (category) {
      onEnsureSectionOpen(category);
    }
    onHighlightKey(key, `proc-${activeProcess.id}-${key}`);
  };

  if (processes.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-6 py-20 text-center space-y-4">
        <h2 className="text-xl font-semibold text-[#eef2f6]">
          Brak zapisanych profili procesów
        </h2>
        <p className="text-sm text-[#9aa6b8]">
          Utwórz szablon ogólny (np. Szybki prototyp, Jakość / Figurka) albo profil przypisany do konkretnego filamentu.
        </p>
        <button
          type="button"
          onClick={onAddProcess}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-amber-500 text-[#0b0e14] text-sm font-semibold hover:bg-amber-400 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Utwórz pierwszy profil procesu
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[320px_minmax(0,1fr)] min-h-[calc(100vh-4rem)]">
      {/* Left List Column */}
      <aside className="border-b xl:border-b-0 xl:border-r border-[#232d3f] bg-[#0e131c] flex flex-col">
        <div className="p-4 border-b border-[#232d3f] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#eef2f6]">
              Profile procesów
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#6f7e94]">
              {filteredProcesses.length}/{processes.length}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1 p-0.5 rounded-md bg-[#171e2b] border border-[#232d3f]">
            {(
              [
                { id: 'all', label: 'Wszystkie' },
                { id: 'templates', label: 'Szablony' },
                { id: 'assigned', label: 'Szpule' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`py-1 px-2 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  filterMode === tab.id
                    ? 'bg-amber-500 text-[#0b0e14]'
                    : 'text-[#9aa6b8] hover:text-[#eef2f6]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[#1b2333] overflow-y-auto xl:max-h-[calc(100vh-11rem)]">
          {filteredProcesses.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#6f7e94]">
              Brak profili w tej kategorii.
            </div>
          ) : (
            filteredProcesses.map((proc) => {
              const isSelected = activeProcess?.id === proc.id;
              const linked = proc.filamentId ? filamentById.get(proc.filamentId) : undefined;
              return (
                <button
                  key={proc.id}
                  type="button"
                  onClick={() => {
                    onSelectProcess(proc.id);
                    setConfirmDeleteId(null);
                    setImpact(null);
                  }}
                  className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#171e2b]' : 'hover:bg-[#131924]'
                  }`}
                >
                  <div
                    className={`text-sm font-medium truncate ${
                      isSelected ? 'text-amber-300' : 'text-[#eef2f6]'
                    }`}
                  >
                    {proc.name}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-[#9aa6b8] mt-1 truncate">
                    {linked ? (
                      <>
                        <span
                          className="w-2 h-2 rounded-sm shrink-0"
                          style={{
                            backgroundColor: String(linked.values.colorHex || '#64748b'),
                          }}
                        />
                        <span className="truncate">{String(linked.values.name)}</span>
                      </>
                    ) : (
                      <span>Szablon ogólny</span>
                    )}
                  </div>
                  <div className="mt-1.5 text-[11px] font-mono tabular-nums text-[#6f7e94]">
                    {String(proc.values.layerHeight)} mm · {String(proc.values.wallLoops)} obrysy ·{' '}
                    {String(proc.values.infillDensity)}% {String(proc.values.infillPattern)}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Editor Column */}
      {activeProcess && (
        <main className="min-w-0 flex flex-col">
          <div className="px-5 sm:px-6 pt-6 pb-5 border-b border-[#232d3f] bg-[#111620] space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="text"
                    value={activeProcess.name}
                    aria-label="Nazwa profilu procesu"
                    onChange={(e) => onUpdateMeta(activeProcess.id, { name: e.target.value })}
                    className="flex-1 min-w-[220px] max-w-2xl bg-transparent text-xl sm:text-2xl font-semibold text-[#eef2f6] border-b border-transparent hover:border-[#313f57] focus:border-amber-500 focus:outline-none pb-0.5 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const suggested = suggestProcessName(activeProcess.values, activeGoalSlug);
                      onUpdateMeta(activeProcess.id, { name: suggested });
                      onNotify(`Ustawiono sugerowaną nazwę: ${suggested}`);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 hover:border-amber-500/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 shrink-0" />
                    Zaproponuj nazwę
                  </button>
                </div>

                {/* Clickable Process Goal Tags */}
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="text-[#6f7e94]">Cel procesu:</span>
                  {PROCESS_GOAL_TAGS.map((tag) => {
                    const isSelected = activeGoalSlug === tag.slug;
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => {
                          setActiveGoalSlug(tag.slug);
                          const suggested = suggestProcessName(activeProcess.values, tag.slug);
                          onUpdateMeta(activeProcess.id, { name: suggested });
                          onNotify(`Nazwa dla celu „${tag.label}”: ${suggested}`);
                        }}
                        className={`px-2 py-0.5 rounded border transition-colors whitespace-nowrap cursor-pointer ${
                          isSelected
                            ? 'border-amber-500/70 bg-amber-500/15 text-amber-300 font-medium'
                            : 'border-[#2a3549] bg-[#141a25] text-[#9aa6b8] hover:border-[#313f57] hover:text-[#eef2f6]'
                        }`}
                      >
                        {tag.label}
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={activeProcess.description}
                  placeholder="Krótki opis zastosowania (np. figurki, obudowy techniczne, szybki prototyp)..."
                  onChange={(e) =>
                    onUpdateMeta(activeProcess.id, { description: e.target.value })
                  }
                  className="w-full max-w-2xl bg-transparent text-xs sm:text-sm text-[#9aa6b8] placeholder:text-[#6f7e94] border-b border-transparent hover:border-[#313f57] focus:border-amber-500 focus:outline-none pb-0.5 transition-colors"
                />
              </div>

              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={() => onDuplicateProcess(activeProcess.id)}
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
                {confirmDeleteId === activeProcess.id ? (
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
                        onDeleteProcess(activeProcess.id);
                        setConfirmDeleteId(null);
                        setImpact(null);
                      }}
                      className="px-3 py-2 text-xs font-semibold rounded-md bg-rose-600 text-white hover:bg-rose-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Usuń teraz
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(activeProcess.id)}
                    aria-label="Usuń profil procesu"
                    className="p-2 rounded-md border border-[#313f57] text-[#9aa6b8] hover:border-rose-500/60 hover:text-rose-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* OrcaSlicer JSON Import / Copy Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-[#232d3f]/70">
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
                  const ok = await copyTextSafely(buildProcessOrcaJson(activeProcess));
                  if (ok) {
                    onNotify('Skopiowano kluczowe wartości procesu jako JSON');
                  } else {
                    onNotify('Nie udało się skopiować do schowka', 'error');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#313f57] bg-[#171e2b] text-[#c5d0df] hover:border-amber-500/50 hover:text-[#eef2f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5 shrink-0" />
                Kopiuj kluczowe wartości jako JSON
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
                      const result = parseOrcaProcessJson(String(reader.result || ''));
                      if (result.matchedKeys.length === 0) {
                        onNotify(
                          'Nie znaleziono rozpoznanych kluczy procesu OrcaSlicer w tym pliku',
                          'error'
                        );
                        return;
                      }
                      if (result.metaName) {
                        onUpdateMeta(activeProcess.id, { name: result.metaName });
                      }
                      onApplyBatchFields(
                        activeProcess.id,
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

            {/* Assignment row */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-4 border-t border-[#232d3f]">
              <div className="flex items-center gap-2.5">
                <label
                  htmlFor="proc-assignment-select"
                  className="text-xs font-medium text-[#9aa6b8] whitespace-nowrap"
                >
                  Przypisanie:
                </label>
                <select
                  id="proc-assignment-select"
                  value={activeProcess.filamentId || ''}
                  onChange={(e) => {
                    const nextId = e.target.value || null;
                    onUpdateMeta(activeProcess.id, {
                      filamentId: nextId,
                      isTemplate: !nextId,
                    });
                  }}
                  className="rounded-md bg-[#171e2b] border border-[#232d3f] px-3 py-1.5 text-xs text-[#eef2f6] focus:border-amber-500 focus:outline-none cursor-pointer max-w-xs"
                >
                  <option value="" className="bg-[#111620]">
                    Szablon ogólny (nieprzypisany)
                  </option>
                  {filaments.map((f) => (
                    <option key={f.id} value={f.id} className="bg-[#111620]">
                      {String(f.values.name || 'Filament')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-[#6f7e94] sm:ml-auto">
                <span>Warstwa {String(activeProcess.values.layerHeight)} mm</span>
                <span aria-hidden="true">·</span>
                <span>Zew. ściana {String(activeProcess.values.speedOuterWall)} mm/s</span>
                <span aria-hidden="true">·</span>
                <span>Accel {String(activeProcess.values.accelNormal)} mm/s²</span>
              </div>
            </div>
          </div>

          <SchemaForm
            sections={PROCESS_SECTIONS}
            schema={PROCESS_SCHEMA}
            values={activeProcess.values}
            openSections={openSections}
            onToggleSection={onToggleSection}
            onChangeField={(key, value) => handleFieldChange(activeProcess, key, value)}
            highlightedKey={highlightedKey}
            lockedKeys={lockedKeys}
            inlineImpact={impact}
            onApplySuggestions={handleApplySuggestions}
            onFocusField={handleFocusField}
            onDismissImpact={() => setImpact(null)}
            renderAfterField={(field, vals) => {
              if (field.key === 'initialLayerHeight') {
                return (
                  <LayerCrossSectionSvg
                    layerHeight={Number(vals.layerHeight ?? 0.2)}
                    lineWidth={Number(vals.lineWidthDefault ?? 0.42)}
                    speed={Number(vals.speedSparseInfill ?? 180)}
                    maxVolumetricSpeed={Number(
                      activeLinkedFilament?.values.maxVolumetricSpeed ?? 16
                    )}
                    title={`Przekrój warstwy i linii domyślnej (${
                      activeLinkedFilament
                        ? `limit ${String(activeLinkedFilament.values.maxVolumetricSpeed ?? 16)} mm³/s`
                        : 'limit domyślny 16 mm³/s'
                    })`}
                  />
                );
              }
              if (field.key === 'wallOrder') {
                return <WallOrderSvg wallOrder={String(vals.wallOrder ?? 'inner/outer')} />;
              }
              if (field.key === 'supportTopZDistance') {
                return (
                  <SupportZDistanceSvg
                    topZDistance={Number(vals.supportTopZDistance ?? 0.2)}
                    layerHeight={Number(vals.layerHeight ?? 0.2)}
                    material={
                      activeLinkedFilament
                        ? String(activeLinkedFilament.values.material || '')
                        : undefined
                    }
                  />
                );
              }
              return null;
            }}
            idPrefix={`proc-${activeProcess.id}`}
          />
        </main>
      )}
    </div>
  );
}
