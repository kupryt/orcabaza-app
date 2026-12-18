import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Save } from 'lucide-react';
import {
  FilamentProfile,
  HardwareSettings,
  ParameterValues,
  ProcessProfile,
} from '../types/orca';
import { LayerCrossSectionSvg } from './visuals/LayerCrossSectionSvg';
import { SupportZDistanceSvg } from './visuals/SupportZDistanceSvg';
import { CalibrationChecklist } from './CalibrationChecklist';

interface CalculatorsViewProps {
  filaments: FilamentProfile[];
  processes: ProcessProfile[];
  settings: HardwareSettings;
  selectedFilamentId: string | null;
  selectedProcessId: string | null;
  onApplyFilamentFlow: (filamentId: string, newFlow: number) => void;
  onApplyProcessFields: (processId: string, patch: ParameterValues, message: string) => void;
}

export function CalculatorsView({
  filaments,
  processes,
  settings,
  selectedFilamentId,
  selectedProcessId,
  onApplyFilamentFlow,
  onApplyProcessFields,
}: CalculatorsViewProps) {
  const [filId, setFilId] = useState<string>(
    selectedFilamentId || filaments[0]?.id || ''
  );
  const [procId, setProcId] = useState<string>(
    selectedProcessId || processes[0]?.id || ''
  );

  const activeFilament = useMemo(
    () => filaments.find((f) => f.id === filId) || filaments[0],
    [filaments, filId]
  );

  const activeProcess = useMemo(
    () => processes.find((p) => p.id === procId) || processes[0],
    [processes, procId]
  );

  // 1. Flow Ratio state
  const [oldFlow, setOldFlow] = useState<number>(
    Number(activeFilament?.values.flowRatio ?? 0.98)
  );
  const [flowMod, setFlowMod] = useState<number>(-2);

  // 2. MVS state
  const [mvsLayerH, setMvsLayerH] = useState<number>(
    Number(activeProcess?.values.layerHeight ?? 0.2)
  );
  const [mvsLineW, setMvsLineW] = useState<number>(
    Number(activeProcess?.values.lineWidthSparseInfill ?? 0.45)
  );
  const [mvsSpeed, setMvsSpeed] = useState<number>(
    Number(activeProcess?.values.speedSparseInfill ?? 200)
  );

  // 3. Top/Bottom Shell layers state
  const [targetThickness, setTargetThickness] = useState<number>(1.0);
  const [shellLayerH, setShellLayerH] = useState<number>(
    Number(activeProcess?.values.layerHeight ?? 0.2)
  );

  // 4. Support Top Z distance state
  const [supportLayerH, setSupportLayerH] = useState<number>(
    Number(activeProcess?.values.layerHeight ?? 0.2)
  );
  const [supportMaterial, setSupportMaterial] = useState<'PLA' | 'PETG'>(() =>
    String(activeFilament?.values.material || '').toLowerCase().includes('petg')
      ? 'PETG'
      : 'PLA'
  );

  // Sync defaults when user switches filament selector
  useEffect(() => {
    if (!activeFilament) return;
    setOldFlow(Number(activeFilament.values.flowRatio ?? 0.98));
    setSupportMaterial(
      String(activeFilament.values.material || '').toLowerCase().includes('petg')
        ? 'PETG'
        : 'PLA'
    );
  }, [activeFilament?.id]);

  // Sync defaults when user switches process selector
  useEffect(() => {
    if (!activeProcess) return;
    const lh = Number(activeProcess.values.layerHeight ?? 0.2);
    setMvsLayerH(lh);
    setMvsLineW(Number(activeProcess.values.lineWidthSparseInfill ?? 0.45));
    setMvsSpeed(Number(activeProcess.values.speedSparseInfill ?? 200));
    setShellLayerH(lh);
    setSupportLayerH(lh);
  }, [activeProcess?.id]);

  // Live Calculations
  const newFlowRaw = (oldFlow * (100 + flowMod)) / 100;
  const newFlow = Number.isFinite(newFlowRaw) ? Number(newFlowRaw.toFixed(4)) : 0;

  const requiredMvs = Number((mvsLayerH * mvsLineW * mvsSpeed).toFixed(2));
  const filamentMvsLimit = Number(activeFilament?.values.maxVolumetricSpeed ?? 16);
  const mvsExceeded = requiredMvs > filamentMvsLimit;
  const mvsRatioPct =
    filamentMvsLimit > 0 ? Math.min(100, (requiredMvs / filamentMvsLimit) * 100) : 0;
  const maxSafeSpeed =
    mvsLayerH > 0 && mvsLineW > 0
      ? Math.floor(filamentMvsLimit / (mvsLayerH * mvsLineW))
      : 0;

  const safeShellLayerH = Math.max(0.04, shellLayerH || 0.2);
  const shellLayers = Math.max(1, Math.ceil(targetThickness / safeShellLayerH - 1e-9));
  const actualShellThickness = Number((shellLayers * safeShellLayerH).toFixed(2));

  const supportMultiplier = supportMaterial === 'PETG' ? 1.25 : 1.0;
  const optimalZDistance = Number((supportLayerH * supportMultiplier).toFixed(3));
  const roundedZDistance = Number(optimalZDistance.toFixed(2));

  const inputClass =
    'w-full rounded-md bg-[#171e2b] border border-[#232d3f] px-3 py-2 text-sm font-mono tabular-nums text-[#eef2f6] placeholder:text-[#6f7e94] transition-colors focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500/40';

  const selectClass =
    'w-full rounded-md bg-[#171e2b] border border-[#232d3f] px-3 py-2 text-xs text-[#eef2f6] focus:border-amber-500 focus:outline-none cursor-pointer';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header & Active Reference Selectors */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#232d3f] pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-[#eef2f6]">
            Kalkulatory kalibracyjne
          </h1>
          <p className="text-sm text-[#9aa6b8] mt-1">
            Cztery przeliczniki na żywo dla OrcaSlicer ({settings.printerName} · dysza{' '}
            <span className="font-mono tabular-nums">{settings.nozzleDiameter} mm</span>{' '}
            {settings.nozzleMaterial.toLowerCase()}).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:w-[460px] shrink-0">
          <div className="flex flex-col gap-1">
            <label htmlFor="calc-filament-select" className="text-[11px] font-medium text-[#9aa6b8]">
              Aktywny filament (odniesienie)
            </label>
            <select
              id="calc-filament-select"
              value={activeFilament?.id || ''}
              onChange={(e) => setFilId(e.target.value)}
              className={selectClass}
            >
              {filaments.map((f) => (
                <option key={f.id} value={f.id} className="bg-[#111620]">
                  {String(f.values.name || 'Filament')} (MVS {String(f.values.maxVolumetricSpeed ?? '—')})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="calc-process-select" className="text-[11px] font-medium text-[#9aa6b8]">
              Aktywny proces (zapis zmian)
            </label>
            <select
              id="calc-process-select"
              value={activeProcess?.id || ''}
              onChange={(e) => setProcId(e.target.value)}
              className={selectClass}
            >
              {processes.map((p) => (
                <option key={p.id} value={p.id} className="bg-[#111620]">
                  {p.name} ({String(p.values.layerHeight)} mm)
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 2x2 Calculators Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* 1. Flow Ratio */}
        <section className="rounded-lg border border-[#232d3f] bg-[#111620] p-5 sm:p-6 flex flex-col gap-5">
          <div>
            <h2 className="text-base font-semibold text-[#eef2f6]">
              1. Kalkulator Flow Ratio (OrcaSlicer)
            </h2>
            <p className="text-xs text-[#9aa6b8] mt-0.5">
              Oblicza nowy współczynnik przepływu po teście Pass 1 lub Pass 2.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="calc-old-flow" className="text-xs font-medium text-[#c5d0df]">
                Stary Flow Ratio
              </label>
              <input
                id="calc-old-flow"
                type="number"
                step={0.005}
                min={0.5}
                max={1.5}
                value={oldFlow}
                onChange={(e) => setOldFlow(Number(e.target.value))}
                className={inputClass}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="calc-flow-mod" className="text-xs font-medium text-[#c5d0df]">
                Modyfikator z testu
              </label>
              <div className="relative flex items-center">
                <input
                  id="calc-flow-mod"
                  type="number"
                  step={1}
                  min={-30}
                  max={30}
                  value={flowMod}
                  onChange={(e) => setFlowMod(Number(e.target.value))}
                  className={`${inputClass} pr-8`}
                />
                <span className="pointer-events-none absolute right-3 text-xs font-mono text-[#6f7e94]">
                  %
                </span>
              </div>
            </div>
          </div>

          {/* Result */}
          <div className="rounded-md border border-[#232d3f] bg-[#0e131c] p-4 space-y-2 mt-auto">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs text-[#9aa6b8]">Nowy Flow Ratio</span>
              <span className="text-2xl font-mono font-semibold tabular-nums text-amber-300">
                {newFlow.toFixed(4)}
              </span>
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[#6f7e94] pt-2 border-t border-[#1d2636]">
              Wzór: {oldFlow} × (100 + ({flowMod >= 0 ? `+${flowMod}` : flowMod})) / 100 ={' '}
              <span className="text-[#c5d0df]">{newFlow.toFixed(4)}</span>
            </div>
            <p className="text-xs text-[#9aa6b8] leading-relaxed">
              Wpisz tę wartość do profilu filamentu i (opcjonalnie) wykonaj Pass 2 z zakresem od -9% do 0%, aby uzyskać idealnie gładką powierzchnię bez nadlewek przy obrysach.
            </p>
          </div>

          {activeFilament && (
            <button
              type="button"
              onClick={() => onApplyFilamentFlow(activeFilament.id, newFlow)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-[#313f57] bg-[#171e2b] text-xs font-medium text-[#eef2f6] hover:border-amber-500/60 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Zapisz {newFlow.toFixed(4)} do: {String(activeFilament.values.name || 'Filament')}
            </button>
          )}
        </section>

        {/* 2. MVS & Speed */}
        <section className="rounded-lg border border-[#232d3f] bg-[#111620] p-5 sm:p-6 flex flex-col gap-5">
          <div>
            <h2 className="text-base font-semibold text-[#eef2f6]">
              2. Kalkulator Przepływu (MVS) i Prędkości
            </h2>
            <p className="text-xs text-[#9aa6b8] mt-0.5">
              Porównuje wymagany przepływ z limitem MVS wybranego filamentu (
              <span className="font-mono tabular-nums text-[#c5d0df]">
                {filamentMvsLimit} mm³/s
              </span>
              ).
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="calc-mvs-layer" className="text-xs font-medium text-[#c5d0df]">
                Warstwa (mm)
              </label>
              <input
                id="calc-mvs-layer"
                type="number"
                step={0.02}
                min={0.06}
                max={0.4}
                value={mvsLayerH}
                onChange={(e) => setMvsLayerH(Number(e.target.value))}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="calc-mvs-width" className="text-xs font-medium text-[#c5d0df]">
                Szer. linii (mm)
              </label>
              <input
                id="calc-mvs-width"
                type="number"
                step={0.02}
                min={0.25}
                max={0.9}
                value={mvsLineW}
                onChange={(e) => setMvsLineW(Number(e.target.value))}
                className={inputClass}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="calc-mvs-speed" className="text-xs font-medium text-[#c5d0df]">
                Prędkość (mm/s)
              </label>
              <input
                id="calc-mvs-speed"
                type="number"
                step={10}
                min={10}
                max={600}
                value={mvsSpeed}
                onChange={(e) => setMvsSpeed(Number(e.target.value))}
                className={inputClass}
              />
            </div>
          </div>

          <LayerCrossSectionSvg
            layerHeight={mvsLayerH}
            lineWidth={mvsLineW}
            speed={mvsSpeed}
            maxVolumetricSpeed={filamentMvsLimit}
          />

          {/* Result */}
          <div
            className={`rounded-md border p-4 space-y-2.5 mt-auto ${
              mvsExceeded
                ? 'border-rose-500/50 bg-rose-950/30'
                : 'border-[#232d3f] bg-[#0e131c]'
            }`}
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs text-[#9aa6b8]">Wymagany przepływ</span>
              <span
                className={`text-2xl font-mono font-semibold tabular-nums ${
                  mvsExceeded ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {requiredMvs.toFixed(2)} mm³/s
              </span>
            </div>

            {/* Utilization bar */}
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded-full bg-[#232d3f] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    mvsExceeded ? 'bg-rose-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${mvsRatioPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#6f7e94]">
                <span>Limit filamentu: {filamentMvsLimit} mm³/s</span>
                <span>Bezpiecznie do: ~{maxSafeSpeed} mm/s</span>
              </div>
            </div>

            {mvsExceeded ? (
              <div className="flex items-start gap-2 pt-1 text-xs text-rose-300 leading-relaxed">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>
                  Przekroczono limit MVS ({filamentMvsLimit} mm³/s). OrcaSlicer automatycznie zetnie prędkość do ~{maxSafeSpeed} mm/s albo grozi niedolanie / przeskakiwanie ekstrudera przy dyszy stalowej {settings.nozzleDiameter} mm.
                </span>
              </div>
            ) : (
              <div className="flex items-start gap-2 pt-1 text-xs text-emerald-300/90 leading-relaxed">
                <Check className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                <span>
                  W granicach możliwości hotendu ({settings.hotend}) i dyszy stalowej {settings.nozzleDiameter} mm — zachowany zapas do stabilnej ekstruzji.
                </span>
              </div>
            )}

            <div className="text-[11px] font-mono tabular-nums text-[#6f7e94] pt-2 border-t border-[#1d2636]">
              Wzór: {mvsLayerH} × {mvsLineW} × {mvsSpeed} ={' '}
              <span className="text-[#c5d0df]">{requiredMvs.toFixed(2)} mm³/s</span>
            </div>
            <p className="text-xs text-[#9aa6b8] leading-relaxed">
              Stal hartowana gorzej przewodzi ciepło niż mosiądz — przy przekroczeniu MVS podnieś temperaturę dyszy o +5–10°C albo obniż prędkość do bezpiecznej wartości powyżej.
            </p>
          </div>
        </section>

        {/* 3. Top/Bottom Shell Layers */}
        <section className="rounded-lg border border-[#232d3f] bg-[#111620] p-5 sm:p-6 flex flex-col gap-5">
          <div>
            <h2 className="text-base font-semibold text-[#eef2f6]">
              3. Kalkulator Warstw Litych (Top/Bottom Shells)
            </h2>
            <p className="text-xs text-[#9aa6b8] mt-0.5">
              Wylicza dokładną liczbę pełnych warstw, aby osiągnąć zadaną grubość ściany poziomej.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="calc-target-thick" className="text-xs font-medium text-[#c5d0df]">
                Docelowa grubość
              </label>
              <div className="relative flex items-center">
                <input
                  id="calc-target-thick"
                  type="number"
                  step={0.1}
                  min={0.2}
                  max={5}
                  value={targetThickness}
                  onChange={(e) => setTargetThickness(Number(e.target.value))}
                  className={`${inputClass} pr-10`}
                />
                <span className="pointer-events-none absolute right-3 text-xs font-mono text-[#6f7e94]">
                  mm
                </span>
              </div>
              <div className="flex items-center gap-1.5 pt-0.5">
                {[0.8, 1.0, 1.2, 1.6].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setTargetThickness(preset)}
                    className={`px-2 py-0.5 text-[11px] font-mono tabular-nums rounded border transition-colors cursor-pointer ${
                      Math.abs(targetThickness - preset) < 0.01
                        ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                        : 'border-[#2a3549] text-[#9aa6b8] hover:text-[#eef2f6]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="calc-shell-layer" className="text-xs font-medium text-[#c5d0df]">
                Wysokość warstwy
              </label>
              <div className="relative flex items-center">
                <input
                  id="calc-shell-layer"
                  type="number"
                  step={0.02}
                  min={0.06}
                  max={0.4}
                  value={shellLayerH}
                  onChange={(e) => setShellLayerH(Number(e.target.value))}
                  className={`${inputClass} pr-10`}
                />
                <span className="pointer-events-none absolute right-3 text-xs font-mono text-[#6f7e94]">
                  mm
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-md border border-[#232d3f] bg-[#0e131c] p-4 space-y-2 mt-auto">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs text-[#9aa6b8]">Zalecana liczba warstw</span>
              <div className="text-right">
                <span className="text-2xl font-mono font-semibold tabular-nums text-amber-300">
                  {shellLayers}
                </span>
                <span className="text-xs text-[#9aa6b8] ml-2 font-mono tabular-nums">
                  (realnie {actualShellThickness.toFixed(2)} mm)
                </span>
              </div>
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[#6f7e94] pt-2 border-t border-[#1d2636]">
              Wzór: zaokrąglij_w_górę({targetThickness} / {safeShellLayerH}) ={' '}
              <span className="text-[#c5d0df]">{shellLayers} warstw</span>
            </div>
            <p className="text-xs text-[#9aa6b8] leading-relaxed">
              Do estetycznych modeli i figurek celuj w min. 0.8–1.0 mm, żeby nie było prześwitów i wklęsłości (pillowing) nad rzadkim wypełnieniem. Dla części technicznych ustaw 1.2–1.6 mm.
            </p>
          </div>

          {activeProcess && (
            <button
              type="button"
              onClick={() =>
                onApplyProcessFields(
                  activeProcess.id,
                  {
                    topShellLayers: shellLayers,
                    bottomShellLayers: shellLayers,
                  },
                  `Ustawiono Top/Bottom shells: ${shellLayers} warstw w „${activeProcess.name}”`
                )
              }
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-[#313f57] bg-[#171e2b] text-xs font-medium text-[#eef2f6] hover:border-amber-500/60 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Ustaw {shellLayers} warstw (góra/dół) w: {activeProcess.name}
            </button>
          )}
        </section>

        {/* 4. Support Top Z Distance */}
        <section className="rounded-lg border border-[#232d3f] bg-[#111620] p-5 sm:p-6 flex flex-col gap-5">
          <div>
            <h2 className="text-base font-semibold text-[#eef2f6]">
              4. Kalkulator Dystansu Z podpór (Top Z distance)
            </h2>
            <p className="text-xs text-[#9aa6b8] mt-0.5">
              Dobiera optymalną szczelinę między podporą a modelem dla PLA (1×) i PETG (1.25×).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="calc-support-layer" className="text-xs font-medium text-[#c5d0df]">
                Wysokość warstwy
              </label>
              <div className="relative flex items-center">
                <input
                  id="calc-support-layer"
                  type="number"
                  step={0.02}
                  min={0.06}
                  max={0.4}
                  value={supportLayerH}
                  onChange={(e) => setSupportLayerH(Number(e.target.value))}
                  className={`${inputClass} pr-10`}
                />
                <span className="pointer-events-none absolute right-3 text-xs font-mono text-[#6f7e94]">
                  mm
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#c5d0df]">Materiał</span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[#171e2b] border border-[#232d3f] h-[38px]">
                {(['PLA', 'PETG'] as const).map((mat) => (
                  <button
                    key={mat}
                    type="button"
                    onClick={() => setSupportMaterial(mat)}
                    className={`rounded text-xs font-medium transition-colors cursor-pointer ${
                      supportMaterial === mat
                        ? 'bg-amber-500 text-[#0b0e14]'
                        : 'text-[#9aa6b8] hover:text-[#eef2f6]'
                    }`}
                  >
                    {mat} ({mat === 'PETG' ? '1.25×' : '1×'})
                  </button>
                ))}
              </div>
            </div>
          </div>

          <SupportZDistanceSvg
            topZDistance={optimalZDistance}
            layerHeight={supportLayerH}
            material={supportMaterial}
          />

          <div className="rounded-md border border-[#232d3f] bg-[#0e131c] p-4 space-y-2 mt-auto">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs text-[#9aa6b8]">Optymalny Top Z distance</span>
              <span className="text-2xl font-mono font-semibold tabular-nums text-amber-300">
                {optimalZDistance.toFixed(2)} mm
              </span>
            </div>
            <div className="text-[11px] font-mono tabular-nums text-[#6f7e94] pt-2 border-t border-[#1d2636]">
              Wzór ({supportMaterial}): {supportLayerH} × {supportMultiplier} ={' '}
              <span className="text-[#c5d0df]">{optimalZDistance} mm</span>
            </div>
            <p className="text-xs text-[#9aa6b8] leading-relaxed">
              {supportMaterial === 'PETG'
                ? 'PETG silnie skleja się sam ze sobą — większa przerwa (1.25× warstwy) zapobiega trwałemu zespawaniu podpór z wydrukiem. Odrywaj podpory po ostygnięciu detalu.'
                : 'Dla PLA 1× wysokość warstwy to najlepszy kompromis między gładką powierzchnią nad podporą a łatwym, czystym oderwaniem bez narzędzi.'}
            </p>
          </div>

          {activeProcess && (
            <button
              type="button"
              onClick={() =>
                onApplyProcessFields(
                  activeProcess.id,
                  {
                    supportTopZDistance: roundedZDistance,
                    supportBottomZDistance: roundedZDistance,
                  },
                  `Ustawiono dystans Z podpór: ${roundedZDistance} mm w „${activeProcess.name}”`
                )
              }
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md border border-[#313f57] bg-[#171e2b] text-xs font-medium text-[#eef2f6] hover:border-amber-500/60 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Ustaw {roundedZDistance.toFixed(2)} mm w: {activeProcess.name}
            </button>
          )}
        </section>
      </div>

      {/* Calibration Order Checklist */}
      <CalibrationChecklist
        filamentId={activeFilament?.id || 'default'}
        filamentName={activeFilament ? String(activeFilament.values.name || '') : undefined}
      />
    </div>
  );
}
