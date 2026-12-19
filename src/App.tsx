import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Calculator,
  Check,
  Download,
  GitCompareArrows,
  Layers,
  Menu,
  Plus,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Upload,
  X,
} from 'lucide-react';
import {
  FILAMENT_SCHEMA,
  FILAMENT_SECTIONS,
  PROCESS_SCHEMA,
  PROCESS_SECTIONS,
  buildDefaultValues,
} from './data/schema';
import { SEED_DATABASE } from './data/seed';
import { buildStarterPackFilaments } from './data/starterPack';
import {
  ActiveTab,
  CalibrationHistoryEntry,
  FilamentProfile,
  HardwareSettings,
  OrcaDatabase,
  ParameterValues,
  ProcessProfile,
  SearchResultItem,
  TempTowerData,
} from './types/orca';
import {
  buildFilamentSummaryText,
  buildProcessSummaryText,
  createDefaultTempTower,
  createId,
  exportDatabaseToJson,
  loadDatabase,
  normalizeDatabase,
  saveDatabase,
} from './utils/storage';
import { GlobalSearchBar } from './components/GlobalSearchBar';
import { FilamentsView, FilamentSubTab } from './components/FilamentsView';
import { ProcessesView } from './components/ProcessesView';
import { CompareView } from './components/CompareView';
import { CalculatorsView } from './components/CalculatorsView';
import { DiagnosticsView } from './components/DiagnosticsView';
import { EffectsGuideView } from './components/EffectsGuideView';
import { KlipperFluiddView } from './components/KlipperFluiddView';
import { SettingsView } from './components/SettingsView';
import { SummaryModal } from './components/SummaryModal';
import { ImportModal } from './components/ImportModal';

function makeInitialOpenMap(sections: { id: string; defaultOpen?: boolean }[]) {
  const map: Record<string, boolean> = {};
  for (const s of sections) {
    map[s.id] = Boolean(s.defaultOpen);
  }
  return map;
}

export default function App() {
  const [db, setDb] = useState<OrcaDatabase>(() => loadDatabase());
  const [activeTab, setActiveTab] = useState<ActiveTab>('filaments');
  const [selectedFilamentId, setSelectedFilamentId] = useState<string | null>(
    () => loadDatabase().filaments[0]?.id ?? null
  );
  const [selectedProcessId, setSelectedProcessId] = useState<string | null>(
    () => loadDatabase().processes[0]?.id ?? null
  );
  const [filamentSubTab, setFilamentSubTab] = useState<FilamentSubTab>('params');

  const [filOpenSections, setFilOpenSections] = useState<Record<string, boolean>>(() =>
    makeInitialOpenMap(FILAMENT_SECTIONS)
  );
  const [procOpenSections, setProcOpenSections] = useState<Record<string, boolean>>(() =>
    makeInitialOpenMap(PROCESS_SECTIONS)
  );

  const [highlightedKey, setHighlightedKey] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [importState, setImportState] = useState<{
    db: OrcaDatabase;
    fileName: string;
  } | null>(null);
  const [toast, setToast] = useState<{ text: string; tone?: 'ok' | 'error' } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  const showToast = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Filament CRUD
  const handleAddFilament = () => {
    const defaults = buildDefaultValues(FILAMENT_SCHEMA);
    const defaultBrand = db.settings.brands[0] || 'Rosa3D';
    const defaultMaterial = db.settings.materials[0] || 'PLA';
    const newFilament: FilamentProfile = {
      id: createId('fil'),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      values: {
        ...defaults,
        name: `Nowy ${defaultMaterial} — ${defaultBrand}`,
        brand: defaultBrand,
        material: defaultMaterial,
        ambientTempOffset: `${db.settings.ambientLocation} (${db.settings.ambientTempC}°C)`,
      },
      tempTower: createDefaultTempTower(defaultMaterial),
    };
    setDb((prev) => ({ ...prev, filaments: [newFilament, ...prev.filaments] }));
    setSelectedFilamentId(newFilament.id);
    setFilamentSubTab('params');
    setActiveTab('filaments');
    showToast('Dodano nowy profil filamentu');
  };

  const handleLoadStarterPack = () => {
    const { added, skippedCount, newBrands, newMaterials } = buildStarterPackFilaments(
      db.filaments,
      db.settings
    );
    if (added.length === 0) {
      showToast('Wszystkie szablony z paczki startowej są już w bazie');
      return;
    }
    setDb((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        brands: [...prev.settings.brands, ...newBrands],
        materials: [...prev.settings.materials, ...newMaterials],
      },
      filaments: [...prev.filaments, ...added],
    }));
    if (!selectedFilamentId || !db.filaments.some((f) => f.id === selectedFilamentId)) {
      setSelectedFilamentId(added[0].id);
    }
    showToast(
      `Dodano ${added.length} szablonów startowych${skippedCount > 0 ? ` (pominięto ${skippedCount} istniejących)` : ''}`
    );
  };

  const handleDuplicateFilament = (id: string) => {
    const source = db.filaments.find((f) => f.id === id);
    if (!source) return;
    const copy: FilamentProfile = {
      ...structuredClone(source),
      id: createId('fil'),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      values: {
        ...source.values,
        name: `${String(source.values.name || 'Filament')} (kopia)`,
      },
    };
    setDb((prev) => ({ ...prev, filaments: [copy, ...prev.filaments] }));
    setSelectedFilamentId(copy.id);
    showToast('Zduplikowano profil filamentu');
  };

  const handleDeleteFilament = (id: string) => {
    setDb((prev) => {
      const remaining = prev.filaments.filter((f) => f.id !== id);
      const updatedProcesses = prev.processes.map((p) =>
        p.filamentId === id ? { ...p, filamentId: null, isTemplate: true } : p
      );
      if (selectedFilamentId === id) {
        setSelectedFilamentId(remaining[0]?.id ?? null);
      }
      return { ...prev, filaments: remaining, processes: updatedProcesses };
    });
    showToast('Usunięto profil filamentu');
  };

  const handleUpdateFilamentField = (
    id: string,
    key: string,
    value: string | number | boolean
  ) => {
    setDb((prev) => ({
      ...prev,
      filaments: prev.filaments.map((f) =>
        f.id === id
          ? {
              ...f,
              updatedAt: new Date().toISOString(),
              values: { ...f.values, [key]: value },
            }
          : f
      ),
    }));
  };

  const handleUpdateFilamentTower = (id: string, tower: TempTowerData) => {
    setDb((prev) => ({
      ...prev,
      filaments: prev.filaments.map((f) =>
        f.id === id
          ? {
              ...f,
              updatedAt: new Date().toISOString(),
              tempTower: tower,
            }
          : f
      ),
    }));
  };

  const handleApplyNozzleTemp = (
    id: string,
    temp: number,
    firstLayerOffset: number | null
  ) => {
    setDb((prev) => ({
      ...prev,
      filaments: prev.filaments.map((f) => {
        if (f.id !== id) return f;
        const nextValues = {
          ...f.values,
          nozzleOtherLayers: temp,
          tempTowerResult: temp,
          ...(firstLayerOffset !== null
            ? { nozzleFirstLayer: temp + firstLayerOffset }
            : {}),
        };
        return {
          ...f,
          updatedAt: new Date().toISOString(),
          values: nextValues,
          tempTower: f.tempTower
            ? { ...f.tempTower, selectedTemp: temp }
            : undefined,
        };
      }),
    }));
    showToast(
      firstLayerOffset !== null
        ? `Ustawiono dyszę: ${temp}°C (1. warstwa: ${temp + firstLayerOffset}°C)`
        : `Ustawiono temperaturę dyszy: ${temp}°C`
    );
  };

  const handleAddHistoryEntry = (filamentId: string, entry: CalibrationHistoryEntry) => {
    setDb((prev) => ({
      ...prev,
      filaments: prev.filaments.map((f) =>
        f.id === filamentId
          ? {
              ...f,
              updatedAt: new Date().toISOString(),
              calibrationHistory: [entry, ...(f.calibrationHistory || [])],
            }
          : f
      ),
    }));
    showToast('Dodano wpis do historii kalibracji');
  };

  const handleDeleteHistoryEntry = (filamentId: string, entryId: string) => {
    setDb((prev) => ({
      ...prev,
      filaments: prev.filaments.map((f) =>
        f.id === filamentId
          ? {
              ...f,
              updatedAt: new Date().toISOString(),
              calibrationHistory: (f.calibrationHistory || []).filter((e) => e.id !== entryId),
            }
          : f
      ),
    }));
    showToast('Usunięto wpis z historii kalibracji');
  };

  const handleApplyHistoryEntry = (filamentId: string, entry: CalibrationHistoryEntry) => {
    setDb((prev) => ({
      ...prev,
      filaments: prev.filaments.map((f) => {
        if (f.id !== filamentId) return f;
        const nextValues: ParameterValues = { ...f.values };
        for (const [key, value] of Object.entries(entry.appliedValues)) {
          if (value !== undefined) {
            nextValues[key] = value;
          }
        }
        const towerTemp =
          typeof entry.appliedValues.tempTowerResult === 'number'
            ? entry.appliedValues.tempTowerResult
            : typeof entry.appliedValues.nozzleOtherLayers === 'number'
              ? entry.appliedValues.nozzleOtherLayers
              : null;
        return {
          ...f,
          updatedAt: new Date().toISOString(),
          values: nextValues,
          tempTower:
            f.tempTower && towerTemp !== null
              ? { ...f.tempTower, selectedTemp: towerTemp }
              : f.tempTower,
        };
      }),
    }));
    showToast('Zastosowano wartości z historii do aktywnego profilu');
  };

  const handleApplyFilamentBatchFields = (
    id: string,
    patch: ParameterValues,
    summaryMessage: string
  ) => {
    setDb((prev) => ({
      ...prev,
      filaments: prev.filaments.map((f) => {
        if (f.id !== id) return f;
        const nextValues: ParameterValues = { ...f.values };
        for (const [key, value] of Object.entries(patch)) {
          if (value !== undefined) {
            nextValues[key] = value;
          }
        }
        return {
          ...f,
          updatedAt: new Date().toISOString(),
          values: nextValues,
        };
      }),
    }));
    showToast(summaryMessage);
  };

  // Process CRUD
  const handleAddProcess = (filamentId: string | null = null) => {
    const newProc: ProcessProfile = {
      id: createId('proc'),
      name: filamentId ? 'Nowy profil dla szpuli' : 'Nowy szablon procesu',
      description: '',
      isTemplate: !filamentId,
      filamentId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      values: buildDefaultValues(PROCESS_SCHEMA),
    };
    setDb((prev) => ({ ...prev, processes: [newProc, ...prev.processes] }));
    setSelectedProcessId(newProc.id);
    setActiveTab('processes');
    showToast('Dodano nowy profil procesu');
  };

  const handleDuplicateProcess = (id: string) => {
    const source = db.processes.find((p) => p.id === id);
    if (!source) return;
    const copy: ProcessProfile = {
      ...structuredClone(source),
      id: createId('proc'),
      name: `${source.name} (kopia)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setDb((prev) => ({ ...prev, processes: [copy, ...prev.processes] }));
    setSelectedProcessId(copy.id);
    showToast('Zduplikowano profil procesu');
  };

  const handleDeleteProcess = (id: string) => {
    setDb((prev) => {
      const remaining = prev.processes.filter((p) => p.id !== id);
      if (selectedProcessId === id) {
        setSelectedProcessId(remaining[0]?.id ?? null);
      }
      return { ...prev, processes: remaining };
    });
    showToast('Usunięto profil procesu');
  };

  const handleUpdateProcessMeta = (
    id: string,
    patch: Partial<Pick<ProcessProfile, 'name' | 'description' | 'isTemplate' | 'filamentId'>>
  ) => {
    setDb((prev) => ({
      ...prev,
      processes: prev.processes.map((p) =>
        p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
      ),
    }));
  };

  const handleUpdateProcessField = (
    id: string,
    key: string,
    value: string | number | boolean
  ) => {
    setDb((prev) => ({
      ...prev,
      processes: prev.processes.map((p) =>
        p.id === id
          ? {
              ...p,
              updatedAt: new Date().toISOString(),
              values: { ...p.values, [key]: value },
            }
          : p
      ),
    }));
  };

  const handleApplyProcessBatchFields = (
    id: string,
    patch: ParameterValues,
    summaryMessage: string
  ) => {
    setDb((prev) => ({
      ...prev,
      processes: prev.processes.map((p) =>
        p.id === id
          ? {
              ...p,
              updatedAt: new Date().toISOString(),
              values: { ...p.values, ...patch },
            }
          : p
      ),
    }));
    showToast(summaryMessage);
  };

  const handleHighlightKey = (key: string, domId: string) => {
    setHighlightedKey(key);
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => setHighlightedKey(null), 2100);
    window.setTimeout(() => {
      const el = document.getElementById(domId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 90);
  };

  // Settings
  const handleUpdateSettings = (patch: Partial<HardwareSettings>) => {
    setDb((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  };

  const handleResetDemoData = () => {
    const fresh = structuredClone(SEED_DATABASE);
    setDb(fresh);
    setSelectedFilamentId(fresh.filaments[0]?.id ?? null);
    setSelectedProcessId(fresh.processes[0]?.id ?? null);
    showToast('Przywrócono przykładową bazę startową');
  };

  // Export / Import
  const handleExport = () => {
    exportDatabaseToJson(db);
    showToast('Wyeksportowano bazę do pliku JSON');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const normalized = normalizeDatabase(parsed);
        setImportState({ db: normalized, fileName: file.name });
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Nie udało się odczytać pliku JSON',
          'error'
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImportReplace = () => {
    if (!importState) return;
    setDb(importState.db);
    setSelectedFilamentId(importState.db.filaments[0]?.id ?? null);
    setSelectedProcessId(importState.db.processes[0]?.id ?? null);
    setImportState(null);
    showToast('Zastąpiono bazę danymi z pliku JSON');
  };

  const handleImportMerge = () => {
    if (!importState) return;
    const incoming = importState.db;
    setDb((prev) => {
      const existingFilIds = new Set(prev.filaments.map((f) => f.id));
      const existingProcIds = new Set(prev.processes.map((p) => p.id));

      const addedFils = incoming.filaments.map((f) =>
        existingFilIds.has(f.id) ? { ...f, id: createId('fil') } : f
      );
      const addedProcs = incoming.processes.map((p) =>
        existingProcIds.has(p.id) ? { ...p, id: createId('proc') } : p
      );

      return {
        ...prev,
        settings: {
          ...prev.settings,
          brands: Array.from(new Set([...prev.settings.brands, ...incoming.settings.brands])),
          materials: Array.from(
            new Set([...prev.settings.materials, ...incoming.settings.materials])
          ),
        },
        filaments: [...addedFils, ...prev.filaments],
        processes: [...addedProcs, ...prev.processes],
      };
    });
    setImportState(null);
    showToast('Połączono profile z pliku JSON');
  };

  // Global search click-to-jump
  const handleJumpToSearchResult = (item: SearchResultItem) => {
    if (item.scope === 'filament') {
      setActiveTab('filaments');
      setSelectedFilamentId(item.profileId);
      setFilamentSubTab('params');
      setFilOpenSections((prev) => ({ ...prev, [item.field.category]: true }));
    } else {
      setActiveTab('processes');
      setSelectedProcessId(item.profileId);
      setProcOpenSections((prev) => ({ ...prev, [item.field.category]: true }));
    }

    setHighlightedKey(item.field.key);
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => setHighlightedKey(null), 2100);

    const domId =
      item.scope === 'filament'
        ? `fil-${item.profileId}-${item.field.key}`
        : `proc-${item.profileId}-${item.field.key}`;

    window.setTimeout(() => {
      const el = document.getElementById(domId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 90);
  };

  // Summary modal text
  const summaryData = useMemo(() => {
    if (activeTab === 'processes') {
      const proc = db.processes.find((p) => p.id === selectedProcessId) || db.processes[0];
      if (!proc) return null;
      const linked = proc.filamentId
        ? db.filaments.find((f) => f.id === proc.filamentId)
        : undefined;
      return {
        title: proc.name,
        subtitle: `Profil procesu OrcaSlicer · ${db.settings.printerName}`,
        text: buildProcessSummaryText(proc, db.settings, linked),
      };
    }

    const fil = db.filaments.find((f) => f.id === selectedFilamentId) || db.filaments[0];
    if (!fil) return null;
    const assigned = db.processes.filter((p) => p.filamentId === fil.id);
    return {
      title: String(fil.values.name || 'Filament'),
      subtitle: `${String(fil.values.brand || '')} · ${String(fil.values.material || '')} · ${db.settings.printerName}`,
      text: buildFilamentSummaryText(fil, db.settings, assigned),
      filament: fil,
    };
  }, [activeTab, db, selectedFilamentId, selectedProcessId]);

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode; count?: number }[] = [
    {
      id: 'filaments',
      label: 'Baza Filamentów',
      icon: <Layers className="w-4 h-4 shrink-0" />,
      count: db.filaments.length,
    },
    {
      id: 'processes',
      label: 'Profile Procesów',
      icon: <SlidersHorizontal className="w-4 h-4 shrink-0" />,
      count: db.processes.length,
    },
    {
      id: 'compare',
      label: 'Porównaj profile',
      icon: <GitCompareArrows className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'calculators',
      label: 'Kalkulatory',
      icon: <Calculator className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'diagnostics',
      label: 'Diagnostyka na żywo',
      icon: <Activity className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'effects',
      label: 'Poradnik efektów',
      icon: <Sparkles className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'klipper',
      label: 'Klipper & Fluidd (G-code)',
      icon: <Terminal className="w-4 h-4 shrink-0" />,
    },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand Zone */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#232d3f] shrink-0">
        <span className="text-lg font-bold tracking-tight text-[#eef2f6] font-display whitespace-nowrap">
          OrcaBaza
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Zamknij menu"
          className="lg:hidden p-1.5 text-[#9aa6b8] hover:text-[#eef2f6] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="p-3 space-y-1 flex-1 overflow-y-auto" aria-label="Główna nawigacja">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#171e2b] text-amber-300'
                  : 'text-[#9aa6b8] hover:bg-[#141a25] hover:text-[#eef2f6]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                {item.icon}
                {item.label}
              </span>
              {typeof item.count === 'number' && (
                <span className="text-xs font-mono tabular-nums text-[#6f7e94]">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
        <div className="pt-3 mt-3 border-t border-[#232d3f]">
          <button
            type="button"
            onClick={() => {
              setActiveTab('settings');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-[#171e2b] text-amber-300'
                : 'text-[#9aa6b8] hover:bg-[#141a25] hover:text-[#eef2f6]'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            Ustawienia
          </button>
        </div>
      </nav>

      {/* Hardware Context */}
      <div className="p-4 border-t border-[#232d3f] space-y-1 bg-[#0d1118]">
        <div className="text-xs font-medium text-[#c5d0df] truncate">
          {db.settings.printerName}
        </div>
        <div className="text-[11px] text-[#6f7e94] font-mono tabular-nums leading-snug">
          {db.settings.hotend} · {db.settings.nozzleDiameter} mm
        </div>
        <div className="text-[11px] text-[#6f7e94] leading-snug">
          {db.settings.ambientLocation} · ok. {db.settings.ambientTempC}°C
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0b0e14] text-[#eef2f6] flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex w-[252px] shrink-0 border-r border-[#232d3f] bg-[#111620] sticky top-0 h-screen flex-col">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#111620] border-r border-[#232d3f] h-full shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Priority Bar with Global Parameter Search */}
        <header className="no-print sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-[#232d3f] bg-[#111620]/95 backdrop-blur flex items-center justify-between gap-3 sm:gap-5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Otwórz menu"
            className="lg:hidden p-2 -ml-1 rounded-md text-[#9aa6b8] hover:text-[#eef2f6] hover:bg-[#171e2b] cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          <GlobalSearchBar
            filaments={db.filaments}
            processes={db.processes}
            onJumpToResult={handleJumpToSearchResult}
          />

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative group shrink-0">
              <button
                type="button"
                onClick={handleExport}
                title="Eksport JSON — pobierz kopię bazy"
                aria-label="Eksport JSON"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-medium rounded-md border border-[#2a3549] bg-[#141a25] text-[#c5d0df] hover:border-amber-500/50 hover:text-[#eef2f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Eksport JSON</span>
              </button>
              <span
                role="tooltip"
                className="sm:hidden pointer-events-none absolute right-0 top-full mt-1.5 z-40 rounded-md border border-[#313f57] bg-[#171e2b] px-2.5 py-1 text-[11px] font-medium text-[#eef2f6] shadow-xl whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity"
              >
                Eksport JSON
              </span>
            </div>
            <div className="relative group shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Import JSON — wczytaj bazę z pliku"
                aria-label="Import JSON"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-medium rounded-md border border-[#2a3549] bg-[#141a25] text-[#c5d0df] hover:border-amber-500/50 hover:text-[#eef2f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Import JSON</span>
              </button>
              <span
                role="tooltip"
                className="sm:hidden pointer-events-none absolute right-0 top-full mt-1.5 z-40 rounded-md border border-[#313f57] bg-[#171e2b] px-2.5 py-1 text-[11px] font-medium text-[#eef2f6] shadow-xl whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity"
              >
                Import JSON
              </span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            {activeTab === 'processes' ? (
              <button
                type="button"
                onClick={() => handleAddProcess(null)}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-md bg-amber-500 text-[#0b0e14] text-xs font-semibold hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Nowy proces</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleAddFilament}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-md bg-amber-500 text-[#0b0e14] text-xs font-semibold hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Nowy filament</span>
              </button>
            )}
          </div>
        </header>

        {/* Active View */}
        <div className="flex-1 min-w-0 no-print">
          {activeTab === 'filaments' && (
            <FilamentsView
              filaments={db.filaments}
              processes={db.processes}
              settings={db.settings}
              selectedId={selectedFilamentId}
              subTab={filamentSubTab}
              openSections={filOpenSections}
              highlightedKey={highlightedKey}
              onSelectFilament={setSelectedFilamentId}
              onChangeSubTab={setFilamentSubTab}
              onToggleSection={(sectionId) =>
                setFilOpenSections((prev) => ({ ...prev, [sectionId]: !prev[sectionId] }))
              }
              onUpdateField={handleUpdateFilamentField}
              onUpdateTower={handleUpdateFilamentTower}
              onApplyNozzleTemp={handleApplyNozzleTemp}
              onAddFilament={handleAddFilament}
              onDuplicateFilament={handleDuplicateFilament}
              onDeleteFilament={handleDeleteFilament}
              onOpenSummary={() => setSummaryOpen(true)}
              onOpenProcess={(procId) => {
                setSelectedProcessId(procId);
                setActiveTab('processes');
              }}
              onCreateProcessForFilament={(filId) => handleAddProcess(filId)}
              onAddHistoryEntry={handleAddHistoryEntry}
              onDeleteHistoryEntry={handleDeleteHistoryEntry}
              onApplyHistoryEntry={handleApplyHistoryEntry}
              onApplyBatchFields={handleApplyFilamentBatchFields}
              onLoadStarterPack={handleLoadStarterPack}
              onNotify={showToast}
            />
          )}

          {activeTab === 'processes' && (
            <ProcessesView
              processes={db.processes}
              filaments={db.filaments}
              selectedId={selectedProcessId}
              openSections={procOpenSections}
              highlightedKey={highlightedKey}
              onSelectProcess={setSelectedProcessId}
              onToggleSection={(sectionId) =>
                setProcOpenSections((prev) => ({ ...prev, [sectionId]: !prev[sectionId] }))
              }
              onEnsureSectionOpen={(sectionId) =>
                setProcOpenSections((prev) => ({ ...prev, [sectionId]: true }))
              }
              onHighlightKey={handleHighlightKey}
              onUpdateMeta={handleUpdateProcessMeta}
              onUpdateField={handleUpdateProcessField}
              onApplyBatchFields={handleApplyProcessBatchFields}
              onAddProcess={() => handleAddProcess(null)}
              onDuplicateProcess={handleDuplicateProcess}
              onDeleteProcess={handleDeleteProcess}
              onOpenSummary={() => setSummaryOpen(true)}
              onNotify={showToast}
            />
          )}

          {activeTab === 'compare' && (
            <CompareView filaments={db.filaments} processes={db.processes} />
          )}

          {activeTab === 'calculators' && (
            <CalculatorsView
              filaments={db.filaments}
              processes={db.processes}
              settings={db.settings}
              selectedFilamentId={selectedFilamentId}
              selectedProcessId={selectedProcessId}
              onApplyFilamentFlow={(filamentId, newFlow) => {
                handleUpdateFilamentField(filamentId, 'flowRatio', newFlow);
                showToast(`Zapisano Flow Ratio: ${newFlow.toFixed(4)}`);
              }}
              onApplyProcessFields={handleApplyProcessBatchFields}
            />
          )}

          {activeTab === 'diagnostics' && (
            <DiagnosticsView
              filaments={db.filaments}
              settings={db.settings}
              selectedFilamentId={selectedFilamentId}
            />
          )}

          {activeTab === 'effects' && (
            <EffectsGuideView
              processes={db.processes}
              settings={db.settings}
              selectedProcessId={selectedProcessId}
              onApplyProcessSuggestion={handleApplyProcessBatchFields}
              onNotify={showToast}
            />
          )}

          {activeTab === 'klipper' && (
            <KlipperFluiddView
              processes={db.processes}
              settings={db.settings}
              selectedProcessId={selectedProcessId}
              onApplyProcessAccels={handleApplyProcessBatchFields}
              onNotify={showToast}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={db.settings}
              filamentCount={db.filaments.length}
              processCount={db.processes.length}
              onUpdateSettings={handleUpdateSettings}
              onResetDemoData={handleResetDemoData}
            />
          )}
        </div>
      </div>

      {/* Print / Copy Summary Modal */}
      {summaryOpen && summaryData && (
        <SummaryModal
          title={summaryData.title}
          subtitle={summaryData.subtitle}
          summaryText={summaryData.text}
          filament={'filament' in summaryData ? summaryData.filament : undefined}
          settings={db.settings}
          onClose={() => setSummaryOpen(false)}
          onCopied={() => showToast('Skopiowano podsumowanie do schowka')}
        />
      )}

      {/* Import JSON Confirmation Modal */}
      {importState && (() => {
        const currentFilIds = new Set(db.filaments.map((f) => f.id));
        const currentFilNames = new Set(
          db.filaments
            .map((f) => String(f.values.name || '').trim().toLowerCase())
            .filter(Boolean)
        );
        const currentProcIds = new Set(db.processes.map((p) => p.id));
        const currentProcNames = new Set(
          db.processes.map((p) => p.name.trim().toLowerCase()).filter(Boolean)
        );

        const matchingFilamentCount = importState.db.filaments.filter((f) => {
          const filName = String(f.values.name || '').trim().toLowerCase();
          return currentFilIds.has(f.id) || (filName.length > 0 && currentFilNames.has(filName));
        }).length;
        const matchingProcessCount = importState.db.processes.filter((p) => {
          const procName = p.name.trim().toLowerCase();
          return currentProcIds.has(p.id) || (procName.length > 0 && currentProcNames.has(procName));
        }).length;

        return (
          <ImportModal
            pendingDb={importState.db}
            fileName={importState.fileName}
            currentFilamentCount={db.filaments.length}
            currentProcessCount={db.processes.length}
            matchingFilamentCount={matchingFilamentCount}
            matchingProcessCount={matchingProcessCount}
            onMerge={handleImportMerge}
            onReplace={handleImportReplace}
            onClose={() => setImportState(null)}
          />
        );
      })()}

      {/* Subtle Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-medium shadow-xl ${
            toast.tone === 'error'
              ? 'bg-rose-950/95 border-rose-500/40 text-rose-200'
              : 'bg-[#171e2b] border-[#313f57] text-[#eef2f6]'
          }`}
        >
          {toast.tone !== 'error' && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
