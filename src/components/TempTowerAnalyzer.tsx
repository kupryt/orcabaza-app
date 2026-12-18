import React, { useMemo, useState } from 'react';
import {
  Check,
  Flame,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  FilamentProfile,
  TempTowerBlock,
  TempTowerData,
  TowerFinish,
  TowerOverhang,
  TowerRating,
  TowerStringing,
} from '../types/orca';
import {
  createDefaultTempTower,
  createId,
  generateTempTowerBlocks,
} from '../utils/storage';

interface TempTowerAnalyzerProps {
  filament: FilamentProfile;
  onUpdateTower: (tower: TempTowerData) => void;
  onApplyNozzleTemp: (temp: number, firstLayerOffset: number | null) => void;
}

const RATING_LABELS: Record<TowerRating, string> = {
  best: 'Najlepsza',
  good: 'Dobra',
  poor: 'Słaba',
  none: 'Bez oceny',
};

const STRINGING_LABELS: Record<TowerStringing, string> = {
  none: 'Brak',
  low: 'Minimalne',
  medium: 'Średnie',
  high: 'Silne',
};

const OVERHANG_LABELS: Record<TowerOverhang, string> = {
  clean: 'Czyste',
  slight: 'Lekkie ugięcie',
  droop: 'Opadanie',
};

const FINISH_LABELS: Record<TowerFinish, string> = {
  matte: 'Mat',
  satin: 'Satyna',
  glossy: 'Połysk',
};

function getThermalColor(temp: number, minTemp: number, maxTemp: number): string {
  const span = Math.max(1, maxTemp - minTemp);
  const ratio = Math.max(0, Math.min(1, (temp - minTemp) / span));
  // Subtle industrial thermal scale: cool slate-blue -> neutral amber -> hot terracotta
  const stops = [
    [59, 130, 246],  // cool
    [148, 163, 184], // mid-cool
    [245, 158, 11],  // warm amber
    [234, 88, 12],   // hot orange-red
  ];
  const scaled = ratio * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(scaled));
  const t = scaled - i;
  const r = Math.round(stops[i][0] + (stops[i + 1][0] - stops[i][0]) * t);
  const g = Math.round(stops[i][1] + (stops[i + 1][1] - stops[i][1]) * t);
  const b = Math.round(stops[i][2] + (stops[i + 1][2] - stops[i][2]) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

export function TempTowerAnalyzer({
  filament,
  onUpdateTower,
  onApplyNozzleTemp,
}: TempTowerAnalyzerProps) {
  const tower = useMemo(
    () =>
      filament.tempTower && filament.tempTower.blocks.length > 0
        ? filament.tempTower
        : createDefaultTempTower(String(filament.values.material || 'PLA')),
    [filament.tempTower, filament.values.material]
  );

  const [selectedBlockId, setSelectedBlockId] = useState<string>(() => {
    const preferred = tower.blocks.find((b) => b.temp === tower.selectedTemp);
    return preferred?.id || tower.blocks[Math.floor(tower.blocks.length / 2)]?.id || tower.blocks[0]?.id || '';
  });

  const [showGenerator, setShowGenerator] = useState(false);
  const [genMin, setGenMin] = useState(tower.minTemp);
  const [genMax, setGenMax] = useState(tower.maxTemp);
  const [genStep, setGenStep] = useState(tower.stepTemp);
  const [genBase, setGenBase] = useState(tower.baseHeightMm);
  const [genHeight, setGenHeight] = useState(tower.stepHeightMm);
  const [firstLayerOffset, setFirstLayerOffset] = useState<number>(
    String(filament.values.material || '').toLowerCase().includes('petg') ? 10 : 10
  );
  const [updateFirstLayer, setUpdateFirstLayer] = useState(true);

  const activeBlock =
    tower.blocks.find((b) => b.id === selectedBlockId) || tower.blocks[0];

  // Display top-to-bottom visually like a real physical printed tower (coolest at top, hottest at bottom)
  const displayBlocks = useMemo(
    () => [...tower.blocks].sort((a, b) => b.heightToMm - a.heightToMm),
    [tower.blocks]
  );

  const minTemp = useMemo(
    () => Math.min(...tower.blocks.map((b) => b.temp)),
    [tower.blocks]
  );
  const maxTemp = useMemo(
    () => Math.max(...tower.blocks.map((b) => b.temp)),
    [tower.blocks]
  );

  const currentNozzleOther = Number(filament.values.nozzleOtherLayers || 0);
  const currentNozzleFirst = Number(filament.values.nozzleFirstLayer || 0);
  const currentTowerResult = Number(filament.values.tempTowerResult || 0);

  const updateBlock = (blockId: string, patch: Partial<TempTowerBlock>) => {
    const nextBlocks = tower.blocks.map((b) =>
      b.id === blockId ? { ...b, ...patch } : b
    );
    const nextSelectedTemp =
      patch.rating === 'best'
        ? nextBlocks.find((b) => b.id === blockId)?.temp ?? tower.selectedTemp
        : tower.selectedTemp;

    onUpdateTower({
      ...tower,
      selectedTemp: nextSelectedTemp,
      blocks: nextBlocks,
    });
  };

  const handleRegenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const blocks = generateTempTowerBlocks(
      genMin,
      genMax,
      genStep,
      genBase,
      genHeight,
      tower.blocks
    );
    onUpdateTower({
      ...tower,
      minTemp: Math.min(genMin, genMax),
      maxTemp: Math.max(genMin, genMax),
      stepTemp: Math.max(1, genStep),
      baseHeightMm: genBase,
      stepHeightMm: genHeight,
      blocks,
    });
    if (blocks.length > 0) {
      setSelectedBlockId(blocks[Math.floor(blocks.length / 2)].id);
    }
    setShowGenerator(false);
  };

  const handleAddBlock = () => {
    const lowest = tower.blocks.reduce(
      (acc, b) => (b.temp < acc.temp ? b : acc),
      tower.blocks[0]
    );
    const highestZ = Math.max(...tower.blocks.map((b) => b.heightToMm), tower.baseHeightMm);
    const newTemp = lowest ? Math.max(150, lowest.temp - tower.stepTemp) : 200;
    const newBlock: TempTowerBlock = {
      id: createId(`tw-${newTemp}`),
      temp: newTemp,
      heightFromMm: Number(highestZ.toFixed(2)),
      heightToMm: Number((highestZ + tower.stepHeightMm).toFixed(2)),
      rating: 'none',
      stringing: 'none',
      overhang: 'clean',
      finish: 'satin',
      note: '',
    };
    onUpdateTower({
      ...tower,
      minTemp: Math.min(tower.minTemp, newTemp),
      blocks: [...tower.blocks, newBlock],
    });
    setSelectedBlockId(newBlock.id);
  };

  const handleDeleteBlock = (blockId: string) => {
    if (tower.blocks.length <= 1) return;
    const next = tower.blocks.filter((b) => b.id !== blockId);
    onUpdateTower({
      ...tower,
      blocks: next,
    });
    if (selectedBlockId === blockId) {
      setSelectedBlockId(next[0].id);
    }
  };

  const inputClass =
    'w-full rounded-md bg-[#171e2b] border border-[#232d3f] px-3 py-2 text-sm text-[#eef2f6] placeholder:text-[#6f7e94] transition-colors focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500/40';

  const isCurrentActive =
    activeBlock &&
    currentNozzleOther === activeBlock.temp &&
    currentTowerResult === activeBlock.temp;

  return (
    <div className="p-5 sm:p-6 space-y-6">
      {/* Header strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#232d3f] pb-4">
        <div>
          <h3 className="text-base font-semibold text-[#eef2f6]">
            Analiza wieży temperatur
          </h3>
          <p className="text-xs text-[#9aa6b8] mt-0.5 tabular-nums">
            Aktualnie w profilu: dysza {currentNozzleOther || '—'}°C (1. warstwa{' '}
            {currentNozzleFirst || '—'}°C) · wynik wieży {currentTowerResult || '—'}°C
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowGenerator((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#313f57] text-[#c5d0df] hover:bg-[#171e2b] hover:text-[#eef2f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Zakres pięter
          </button>
          <button
            type="button"
            onClick={handleAddBlock}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#313f57] text-[#c5d0df] hover:bg-[#171e2b] hover:text-[#eef2f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Dodaj piętro
          </button>
        </div>
      </div>

      {/* Collapsible range generator */}
      {showGenerator && (
        <form
          onSubmit={handleRegenerate}
          className="rounded-lg border border-[#232d3f] bg-[#141a25] p-4 space-y-4"
        >
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-[#9aa6b8]">Temp. min (°C)</label>
              <input
                type="number"
                value={genMin}
                onChange={(e) => setGenMin(Number(e.target.value))}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-[#9aa6b8]">Temp. max (°C)</label>
              <input
                type="number"
                value={genMax}
                onChange={(e) => setGenMax(Number(e.target.value))}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-[#9aa6b8]">Krok temp. (°C)</label>
              <input
                type="number"
                min={1}
                max={25}
                value={genStep}
                onChange={(e) => setGenStep(Number(e.target.value))}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-[#9aa6b8]">Podstawa (mm)</label>
              <input
                type="number"
                step={0.2}
                min={0}
                value={genBase}
                onChange={(e) => setGenBase(Number(e.target.value))}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-[#9aa6b8]">Wys. piętra (mm)</label>
              <input
                type="number"
                step={0.5}
                min={2}
                value={genHeight}
                onChange={(e) => setGenHeight(Number(e.target.value))}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="text-xs text-[#6f7e94]">
              Notatki dla pasujących temperatur zostaną zachowane.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowGenerator(false)}
                className="px-3 py-1.5 text-xs font-medium rounded-md text-[#9aa6b8] hover:text-[#eef2f6] transition-colors cursor-pointer"
              >
                Anuluj
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-amber-500 text-[#0b0e14] hover:bg-amber-400 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Przelicz piętra
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Main Split: Visual Tower Stack + Selected Tier Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Visual Tower Column */}
        <div className="lg:col-span-6 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-[#6f7e94] px-1">
            <span>Wysokość (Z mm)</span>
            <span>Piętra wieży (góra = najchłodniejsze)</span>
          </div>

          <div className="rounded-lg border border-[#232d3f] bg-[#0e131c] p-4 sm:p-5">
            <div className="flex flex-col">
              {displayBlocks.map((block, index) => {
                const isSelected = activeBlock?.id === block.id;
                const isProfileActive = currentNozzleOther === block.temp;
                const thermalColor = getThermalColor(block.temp, minTemp, maxTemp);

                return (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => setSelectedBlockId(block.id)}
                    className={`group relative flex items-stretch text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/70 ${
                      index > 0 ? 'border-t border-[#0b0e14]' : ''
                    } ${
                      isSelected
                        ? 'z-10 ring-1 ring-amber-400 bg-[#1b2333]'
                        : 'hover:bg-[#161e2c]'
                    }`}
                  >
                    {/* Height Ruler */}
                    <div className="w-20 sm:w-24 shrink-0 pr-3 py-3 flex flex-col justify-between items-end border-r border-[#232d3f] bg-[#0b0e14]/60">
                      <span className="text-[10px] font-mono tabular-nums text-[#6f7e94] leading-none">
                        {block.heightToMm.toFixed(1)}
                      </span>
                      <span className="text-[10px] font-mono tabular-nums text-[#4f5c70] leading-none">
                        {block.heightFromMm.toFixed(1)} mm
                      </span>
                    </div>

                    {/* Thermal Indicator Bar */}
                    <div
                      className="w-1.5 shrink-0"
                      style={{ backgroundColor: thermalColor }}
                      aria-hidden="true"
                    />

                    {/* Tower Tier Silhouette & Info */}
                    <div className="flex-1 px-3.5 py-3 flex items-center justify-between gap-3 min-w-0">
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2.5">
                          <span className="text-base font-mono font-semibold tabular-nums text-[#eef2f6]">
                            {block.temp}°C
                          </span>
                          {block.rating === 'best' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                              <Check className="w-3 h-3" />
                              Najlepsza
                            </span>
                          )}
                          {block.rating === 'good' && (
                            <span className="text-[11px] text-[#c5d0df]">Dobra</span>
                          )}
                          {block.rating === 'poor' && (
                            <span className="text-[11px] text-rose-400">Słaba</span>
                          )}
                        </div>

                        <div className="text-[11px] text-[#6f7e94] mt-0.5 truncate">
                          {block.note
                            ? block.note
                            : `Nitki: ${STRINGING_LABELS[block.stringing].toLowerCase()} · Nawisy: ${OVERHANG_LABELS[block.overhang].toLowerCase()}`}
                        </div>
                      </div>

                      {/* Mini bridge/overhang SVG icon echoing a real temp tower block */}
                      <div className="hidden sm:flex items-center gap-3 shrink-0">
                        {isProfileActive && (
                          <span className="text-[10px] font-mono text-amber-400 whitespace-nowrap">
                            Aktywna
                          </span>
                        )}
                        <svg
                          viewBox="0 0 64 24"
                          className="w-14 h-5 text-[#334155] group-hover:text-[#475569] transition-colors"
                          aria-hidden="true"
                        >
                          {/* Left pillar */}
                          <rect x="0" y="2" width="10" height="22" fill="currentColor" opacity="0.65" />
                          {/* Bridge span */}
                          <path
                            d={
                              block.overhang === 'droop'
                                ? 'M10 3 H44 V7 Q27 11 10 7 Z'
                                : block.overhang === 'slight'
                                ? 'M10 3 H44 V6 Q27 8 10 6 Z'
                                : 'M10 3 H44 V6 H10 Z'
                            }
                            fill={block.rating === 'best' ? '#10b981' : block.rating === 'poor' ? '#f43f5e' : thermalColor}
                            opacity="0.85"
                          />
                          {/* Right overhang slope */}
                          <path
                            d="M44 2 H54 L64 24 H44 Z"
                            fill="currentColor"
                            opacity="0.55"
                          />
                          {/* Stringing wisps */}
                          {block.stringing !== 'none' && (
                            <>
                              <line
                                x1="16"
                                y1="8"
                                x2="36"
                                y2="20"
                                stroke="#cbd5e1"
                                strokeWidth={block.stringing === 'high' ? '1.1' : '0.6'}
                                opacity={block.stringing === 'high' ? '0.85' : '0.45'}
                              />
                              {(block.stringing === 'medium' || block.stringing === 'high') && (
                                <line
                                  x1="24"
                                  y1="7"
                                  x2="42"
                                  y2="16"
                                  stroke="#cbd5e1"
                                  strokeWidth="0.7"
                                  opacity="0.6"
                                />
                              )}
                            </>
                          )}
                        </svg>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Build plate base */}
            <div className="mt-2 pt-2 border-t-2 border-[#313f57] flex items-center justify-between text-[11px] font-mono tabular-nums text-[#6f7e94]">
              <span>Podstawa (0.0 – {tower.baseHeightMm.toFixed(1)} mm)</span>
              <span>Stół PEI</span>
            </div>
          </div>
        </div>

        {/* Selected Block Inspector */}
        {activeBlock && (
          <div className="lg:col-span-6 rounded-lg border border-[#232d3f] bg-[#111620] p-5 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#232d3f] pb-4">
              <div>
                <div className="flex items-baseline gap-2.5">
                  <span
                    className="w-2.5 h-2.5 rounded-sm inline-block shrink-0"
                    style={{
                      backgroundColor: getThermalColor(activeBlock.temp, minTemp, maxTemp),
                    }}
                  />
                  <h4 className="text-xl font-mono font-semibold tabular-nums text-[#eef2f6]">
                    {activeBlock.temp}°C
                  </h4>
                  <span className="text-xs font-mono tabular-nums text-[#9aa6b8]">
                    {activeBlock.heightFromMm.toFixed(1)} – {activeBlock.heightToMm.toFixed(1)} mm
                  </span>
                </div>
                <p className="text-xs text-[#6f7e94] mt-1">
                  Edytuj zakres wysokości, obserwacje i zastosuj temperaturę w profilu.
                </p>
              </div>
              {tower.blocks.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleDeleteBlock(activeBlock.id)}
                  aria-label={`Usuń piętro ${activeBlock.temp}°C`}
                  className="p-2 text-[#6f7e94] hover:text-rose-400 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* One-Click Apply Action */}
            <div className="rounded-lg bg-[#171e2b] border border-[#232d3f] p-4 space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <label className="inline-flex items-center gap-2 text-xs text-[#c5d0df] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={updateFirstLayer}
                    onChange={(e) => setUpdateFirstLayer(e.target.checked)}
                    className="rounded border-[#313f57] bg-[#111620] accent-amber-500"
                  />
                  Zaktualizuj też 1. warstwę (+offset):
                </label>
                {updateFirstLayer && (
                  <div className="flex items-center gap-1">
                    {[0, 5, 10].map((offset) => (
                      <button
                        key={offset}
                        type="button"
                        onClick={() => setFirstLayerOffset(offset)}
                        className={`px-2 py-1 text-[11px] font-mono rounded border transition-colors cursor-pointer ${
                          firstLayerOffset === offset
                            ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                            : 'border-[#313f57] text-[#9aa6b8] hover:text-[#eef2f6]'
                        }`}
                      >
                        +{offset}°C
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  onApplyNozzleTemp(
                    activeBlock.temp,
                    updateFirstLayer ? firstLayerOffset : null
                  )
                }
                className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                  isCurrentActive
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/25'
                    : 'bg-amber-500 text-[#0b0e14] hover:bg-amber-400'
                }`}
              >
                {isCurrentActive ? (
                  <>
                    <Check className="w-4 h-4" />
                    {activeBlock.temp}°C jest już ustawione w profilu
                  </>
                ) : (
                  <>
                    <Flame className="w-4 h-4" />
                    Ustaw {activeBlock.temp}°C jako temperaturę dyszy
                    {updateFirstLayer ? ` (1. warstwa ${activeBlock.temp + firstLayerOffset}°C)` : ''}
                  </>
                )}
              </button>
            </div>

            {/* Temperature & Height Range inputs */}
            <div className="grid grid-cols-3 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium text-[#9aa6b8]">Temp. (°C)</label>
                <input
                  type="number"
                  value={activeBlock.temp}
                  onChange={(e) =>
                    updateBlock(activeBlock.id, { temp: Number(e.target.value) })
                  }
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium text-[#9aa6b8]">Od (mm)</label>
                <input
                  type="number"
                  step={0.1}
                  value={activeBlock.heightFromMm}
                  onChange={(e) =>
                    updateBlock(activeBlock.id, { heightFromMm: Number(e.target.value) })
                  }
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium text-[#9aa6b8]">Do (mm)</label>
                <input
                  type="number"
                  step={0.1}
                  value={activeBlock.heightToMm}
                  onChange={(e) =>
                    updateBlock(activeBlock.id, { heightToMm: Number(e.target.value) })
                  }
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
            </div>

            {/* Quality Rating Segmented Buttons */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#c5d0df]">Ocena piętra</label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['best', 'good', 'poor', 'none'] as TowerRating[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => updateBlock(activeBlock.id, { rating: r })}
                    className={`py-2 px-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                      activeBlock.rating === r
                        ? r === 'best'
                          ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
                          : r === 'poor'
                          ? 'bg-rose-500/20 border-rose-500/60 text-rose-300'
                          : r === 'good'
                          ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                          : 'bg-[#1c2433] border-[#3a4861] text-[#eef2f6]'
                        : 'bg-[#171e2b] border-[#232d3f] text-[#9aa6b8] hover:text-[#eef2f6]'
                    }`}
                  >
                    {RATING_LABELS[r]}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Defect Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium text-[#9aa6b8]">Nitkowanie</label>
                <select
                  value={activeBlock.stringing}
                  onChange={(e) =>
                    updateBlock(activeBlock.id, {
                      stringing: e.target.value as TowerStringing,
                    })
                  }
                  className={`${inputClass} cursor-pointer`}
                >
                  {(Object.keys(STRINGING_LABELS) as TowerStringing[]).map((k) => (
                    <option key={k} value={k} className="bg-[#111620]">
                      {STRINGING_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium text-[#9aa6b8]">Nawisy / mosty</label>
                <select
                  value={activeBlock.overhang}
                  onChange={(e) =>
                    updateBlock(activeBlock.id, {
                      overhang: e.target.value as TowerOverhang,
                    })
                  }
                  className={`${inputClass} cursor-pointer`}
                >
                  {(Object.keys(OVERHANG_LABELS) as TowerOverhang[]).map((k) => (
                    <option key={k} value={k} className="bg-[#111620]">
                      {OVERHANG_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium text-[#9aa6b8]">Wykończenie</label>
                <select
                  value={activeBlock.finish}
                  onChange={(e) =>
                    updateBlock(activeBlock.id, {
                      finish: e.target.value as TowerFinish,
                    })
                  }
                  className={`${inputClass} cursor-pointer`}
                >
                  {(Object.keys(FINISH_LABELS) as TowerFinish[]).map((k) => (
                    <option key={k} value={k} className="bg-[#111620]">
                      {FINISH_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Block Note */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-[#c5d0df]">
                Notatka dla {activeBlock.temp}°C ({activeBlock.heightFromMm.toFixed(1)}–{activeBlock.heightToMm.toFixed(1)} mm)
              </label>
              <textarea
                rows={3}
                value={activeBlock.note}
                placeholder="np. Czysty most, brak nitkowania, ostry stożek, lekki połysk..."
                onChange={(e) =>
                  updateBlock(activeBlock.id, { note: e.target.value })
                }
                className={`${inputClass} resize-y leading-relaxed`}
              />
            </div>

            {/* Overall Tower Summary Note */}
            <div className="pt-4 border-t border-[#232d3f] flex flex-col gap-1.5">
              <label className="text-xs font-medium text-[#9aa6b8]">
                Wnioski ogólne z całej wieży
              </label>
              <textarea
                rows={2}
                value={tower.summaryNote}
                placeholder="np. W chłodnym garażu (13°C) najlepszy kompromis wytrzymałości i detali..."
                onChange={(e) =>
                  onUpdateTower({ ...tower, summaryNote: e.target.value })
                }
                className={`${inputClass} resize-y leading-relaxed`}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
