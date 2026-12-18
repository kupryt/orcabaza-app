import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Sparkles,
} from 'lucide-react';
import { HardwareSettings, ParameterValues, ProcessProfile } from '../types/orca';
import { copyTextSafely } from '../utils/orcaPreset';

interface EffectsGuideViewProps {
  processes: ProcessProfile[];
  settings: HardwareSettings;
  selectedProcessId: string | null;
  onApplyProcessSuggestion: (
    processId: string,
    patch: ParameterValues,
    message: string
  ) => void;
  onNotify: (text: string, tone?: 'ok' | 'error') => void;
}

interface EffectRecipe {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  highlights: { label: string; value: string }[];
  bullets: { title: string; detail: string }[];
  caution?: string;
  copyText: string;
  processPatch?: ParameterValues;
  applyHint?: string;
}

const RECIPES: EffectRecipe[] = [
  {
    id: 'silk-gloss',
    title: '1. Maksymalny połysk (Silk PLA / Dwukolorowy / Dual-Color)',
    subtitle: 'Głęboki, równomierny połysk bez matowych pasów przy druku na dyszy stalowej 0.4 mm.',
    tag: 'Silk PLA · Dual-Color',
    highlights: [
      { label: 'Obrys zew.', value: '40–60 mm/s' },
      { label: 'Temp. dyszy', value: '+5 do +10°C (215–225°C)' },
      { label: 'Szew', value: 'Aligned / Back' },
      { label: 'Ściany', value: 'Outer/Inner' },
    ],
    bullets: [
      {
        title: 'Prędkość obrysu zewnętrznego: 40–60 mm/s',
        detail: 'Zbyt szybki druk matowi powierzchnię! Utrzymuj stałą, niską prędkość obrysu zewnętrznego na całym detalu.',
      },
      {
        title: 'Temperatura dyszy: +5°C do +10°C powyżej standardu',
        detail: 'Dla stali hartowanej 0.4 mm w garażu ~13°C często najlepiej sprawdza się zakres 215–225°C.',
      },
      {
        title: 'Chłodzenie: umiarkowane',
        detail: 'Nie ustawiaj 100% od razu przy słabszym nawiewie — umiarkowane chłodzenie pozwala utrzymać gładką, lśniącą taflę.',
      },
      {
        title: 'Szew: Aligned lub Back',
        detail: 'W filamentach dwukolorowych źle ułożony lub losowy szew niszczy linię przejścia kolorów.',
      },
      {
        title: 'Kolejność ścian: Outer/Inner lub Inner/Outer/Inner',
        detail: 'Daje równiejszy połysk i czystsze załamanie światła (uważaj tylko przy stromych nawisach >45°).',
      },
    ],
    copyText: [
      '=== Maksymalny połysk (Silk PLA / Dual-Color) ===',
      'outer_wall_speed: 50 mm/s (zakres 40-60 mm/s)',
      'nozzle_temperature: +5 do +10°C (215-225°C dla stali hartowanej 0.4 mm)',
      'fan_min_speed / fan_max_speed: 50% / 70% (umiarkowane chłodzenie)',
      'seam_position: aligned (lub back)',
      'wall_sequence: outer/inner (lub inner/outer/inner)',
    ].join('\n'),
    processPatch: {
      speedOuterWall: 50,
      seamPosition: 'aligned',
      wallOrder: 'outer/inner',
      fanMinSpeed: 50,
      fanMaxSpeed: 70,
    },
    applyHint: 'Ustawia prędkość zew. 50 mm/s, szew Aligned, kolejność Outer/Inner oraz chłodzenie 50–70%. Temperaturę dyszy (+5–10°C) skoryguj w profilu szpuli.',
  },
  {
    id: 'glass-effect',
    title: '2. Efekt szkła (PETG / PLA Transparentny)',
    subtitle: 'Maksymalna przejrzystość bez mlecznego nalotu i mikropęcherzyków powietrza.',
    tag: 'Transparent · PETG / PLA',
    highlights: [
      { label: 'Warstwa', value: '0.10–0.12 mm (lub 0.28)' },
      { label: 'Wypełnienie', value: '100% Aligned Rectilinear' },
      { label: 'Prędkość', value: '20–40 mm/s' },
      { label: 'Chłodzenie', value: '0–15%' },
    ],
    bullets: [
      {
        title: 'Warstwa: 0.10–0.12 mm (lub duża 0.28 mm)',
        detail: 'Cienka warstwa dobrze się spłaszcza; grubsza 0.28 mm daje mniej granic między warstwami — oba podejścia tworzą inne załamanie światła.',
      },
      {
        title: 'Wypełnienie: 100%, wzór Aligned Rectilinear',
        detail: 'Wszystkie linie muszą iść w jednym kierunku bez krzyżowania, żeby nie rozpraszały światła.',
      },
      {
        title: 'Flow Ratio: +1% do +3%',
        detail: 'Delikatny over-extrusion wypycha mikropęcherzyki powietrza między ścieżkami.',
      },
      {
        title: 'Prędkość: wolno 20–40 mm/s na wszystkim',
        detail: 'Spokojna ekstruzja gwarantuje pełne stopienie i jednorodny przekrój detalu.',
      },
      {
        title: 'Chłodzenie: 0% (wyłączone) lub minimalne (5–15%)',
        detail: 'Zbyt szybkie chłodzenie zamienia przezroczysty plastik w mleczny, matowy nalot.',
      },
      {
        title: 'Temperatura: górna granica producenta',
        detail: 'Przy dyszy ze stali hartowanej często oznacza to +10–15°C powyżej standardowego profilu.',
      },
    ],
    copyText: [
      '=== Efekt szkła (PETG / PLA Transparentny) ===',
      'layer_height: 0.12 mm (lub 0.28 mm)',
      'sparse_infill_density: 100%',
      'sparse_infill_pattern: alignedrectilinear',
      'filament_flow_ratio: +1% do +3% (nadlewek)',
      'speed (wszystkie): 20-40 mm/s',
      'fan_min_speed / fan_max_speed: 0% / 10%',
      'nozzle_temperature: górna granica producenta (+10-15°C dla stali)',
    ].join('\n'),
    processPatch: {
      layerHeight: 0.12,
      infillDensity: 100,
      infillPattern: 'rectilinear',
      speedOuterWall: 30,
      speedInnerWall: 30,
      speedSparseInfill: 30,
      speedInternalSolidInfill: 30,
      speedTopSurface: 25,
      fanMinSpeed: 0,
      fanMaxSpeed: 10,
    },
    applyHint: 'Ustawia warstwę 0.12 mm, 100% wypełnienia, prędkości 25–30 mm/s i chłodzenie 0–10%. W OrcaSlicer wybierz „Aligned Rectilinear” i dodaj +1–3% Flow w profilu szpuli.',
  },
  {
    id: 'patterns',
    title: '3. Wzory wypełnienia i powierzchni (pod konkretny efekt)',
    subtitle: 'Szybka ściąga, który wzór w OrcaSlicer da najlepszy wygląd lub wytrzymałość.',
    tag: 'Infill · Top/Bottom',
    highlights: [
      { label: 'Gładka góra', value: 'Monotonic Line' },
      { label: 'Okrągłe detale', value: 'Concentric' },
      { label: 'Uniwersalne', value: 'Gyroid' },
      { label: 'Unikaj', value: 'Grid (szybki druk)' },
    ],
    bullets: [
      {
        title: 'Górna / dolna powierzchnia — Hilbert Curve',
        detail: 'Tworzy dekoracyjny efekt tkaniny lub kryształu na płaskich powierzchniach.',
      },
      {
        title: 'Górna / dolna powierzchnia — Concentric',
        detail: 'Idealne do okrągłych elementów, podkładek i dekielków — linie biegną po okręgu.',
      },
      {
        title: 'Górna / dolna powierzchnia — Archimedean Chords',
        detail: 'Spiralny połysk wychodzący od środka detalu (świetnie gra z Silk PLA).',
      },
      {
        title: 'Górna / dolna powierzchnia — Monotonic Line',
        detail: 'Najrówniejsza, jednolita i gładka płaszczyzna bez widocznych przejść.',
      },
      {
        title: 'Wypełnienie wnętrza — Gyroid',
        detail: 'Wytrzymałe w każdą stronę, linie się nie krzyżują, brak stukania dyszy.',
      },
      {
        title: 'Wypełnienie wnętrza — Cross Hatch',
        detail: 'Szybkie i ciche wypełnienie na co dzień przy dobrym podparciu góry.',
      },
      {
        title: 'Wypełnienie wnętrza — Rectilinear',
        detail: 'Oszczędne i szybkie do lekkich modeli dekoracyjnych.',
      },
      {
        title: 'Wypełnienie wnętrza — Aligned Rectilinear',
        detail: 'Wszystkie linie równolegle w jedną stronę — obowiązkowe do efektu szkła / transparentnego.',
      },
    ],
    caution: 'Unikaj wzoru Grid przy szybkim druku — ścieżki krzyżują się na tej samej warstwie i dysza uderza w skrzyżowania (ryzyko przewrócenia modelu).',
    copyText: [
      '=== Wzory powierzchni i wypełnienia OrcaSlicer ===',
      'Powierzchnia góra/dół:',
      '- Hilbert Curve: efekt tkaniny/kryształu',
      '- Concentric: okrągłe elementy i dekielki',
      '- Archimedean Chords: spiralny połysk',
      '- Monotonic Line: najrówniejsza gładka płaszczyzna',
      'Wypełnienie wnętrza:',
      '- Gyroid: wytrzymałe 3D, bez stukania dyszy',
      '- Cross Hatch: szybkie i ciche',
      '- Rectilinear: lekkie, oszczędne modele',
      '- Aligned Rectilinear: druk transparentny',
      'UNIKAJ: Grid przy szybkim druku (uderzenia dyszy).',
    ].join('\n'),
    processPatch: {
      infillPattern: 'gyroid',
      topSurfacePattern: 'monotonicline',
    },
    applyHint: 'Ustawia bezpieczny duet: wypełnienie Gyroid oraz powierzchnię górną Monotonic Line.',
  },
  {
    id: 'fuzzy-skin',
    title: '4. Faktura Fuzzy Skin (Ukrywanie warstw i szwu)',
    subtitle: 'Matowa, chropowata struktura idealna do uchwytów, doniczek i obudów warsztatowych.',
    tag: 'Tekstura · Ukryty szew',
    highlights: [
      { label: 'Tryb', value: 'Contour' },
      { label: 'Point distance', value: '0.8 mm' },
      { label: 'Thickness', value: '0.2–0.3 mm' },
      { label: 'Zastosowanie', value: 'Uchwyty / obudowy' },
    ],
    bullets: [
      {
        title: 'Fuzzy skin: Contour',
        detail: 'Włącza losowe mikroruchy dyszy wyłącznie na zewnętrznych ścianach — otwory i wnętrze mogą pozostać gładkie.',
      },
      {
        title: 'Odległość punktu (Point distance): 0.8 mm',
        detail: 'Optymalna gęstość ziarnistości — nie przeciąża kinematyki i ładnie maskuje linie warstw.',
      },
      {
        title: 'Grubość (Thickness): 0.2–0.3 mm',
        detail: 'Subtelny matowy „piasek” (0.2 mm) lub wyraźna antypoślizgowa faktura (0.3 mm), świetnie chowająca szew.',
      },
    ],
    copyText: [
      '=== Faktura Fuzzy Skin (OrcaSlicer) ===',
      'fuzzy_skin: outer_wall (Contour)',
      'fuzzy_skin_point_distance: 0.8 mm',
      'fuzzy_skin_thickness: 0.2 - 0.3 mm',
      'Zastosowanie: uchwyty, doniczki, obudowy warsztatowe.',
    ].join('\n'),
  },
];

export function EffectsGuideView({
  processes,
  settings,
  selectedProcessId,
  onApplyProcessSuggestion,
  onNotify,
}: EffectsGuideViewProps) {
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({
    'silk-gloss': true,
    'glass-effect': false,
    patterns: false,
    'fuzzy-skin': false,
  });
  const [targetProcId, setTargetProcId] = useState<string>(
    selectedProcessId || processes[0]?.id || ''
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeProcess = useMemo(
    () => processes.find((p) => p.id === targetProcId) || processes[0] || null,
    [processes, targetProcId]
  );

  const toggleCard = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyRecipe = async (recipe: EffectRecipe) => {
    const ok = await copyTextSafely(recipe.copyText);
    if (ok) {
      setCopiedId(recipe.id);
      onNotify(`Skopiowano ustawienia: ${recipe.title.replace(/^\d+\.\s*/, '')}`);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === recipe.id ? null : prev));
      }, 1800);
    } else {
      onNotify('Nie udało się skopiować do schowka', 'error');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#232d3f] pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-[#eef2f6]">
            Poradnik efektów
          </h1>
          <p className="text-sm text-[#9aa6b8] mt-1">
            Gotowe receptury pod {settings.printerName} (dysza{' '}
            <span className="font-mono tabular-nums">{settings.nozzleDiameter} mm</span>{' '}
            {settings.nozzleMaterial.toLowerCase()}, {settings.ambientLocation.toLowerCase()} ok.{' '}
            {settings.ambientTempC}°C).
          </p>
        </div>

        {processes.length > 0 && (
          <div className="flex flex-col gap-1 lg:w-72 shrink-0">
            <label htmlFor="effects-target-proc" className="text-[11px] font-medium text-[#9aa6b8]">
              Proces docelowy dla sugestii
            </label>
            <select
              id="effects-target-proc"
              value={activeProcess?.id || ''}
              onChange={(e) => setTargetProcId(e.target.value)}
              className="rounded-md bg-[#171e2b] border border-[#232d3f] px-3 py-2 text-xs text-[#eef2f6] focus:border-amber-500 focus:outline-none cursor-pointer"
            >
              {processes.map((proc) => (
                <option key={proc.id} value={proc.id} className="bg-[#111620]">
                  {proc.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Collapsible Recipe Cards */}
      <div className="space-y-3">
        {RECIPES.map((recipe) => {
          const isOpen = Boolean(openIds[recipe.id]);
          const isCopied = copiedId === recipe.id;

          return (
            <section
              key={recipe.id}
              className="rounded-lg border border-[#232d3f] bg-[#111620] overflow-hidden"
            >
              {/* Accordion Header */}
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleCard(recipe.id)}
                className="w-full flex items-start justify-between gap-4 px-5 py-4 text-left hover:bg-[#151c28] transition-colors cursor-pointer"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <h2 className="text-[15px] font-semibold text-[#eef2f6]">
                      {recipe.title}
                    </h2>
                    <span className="text-[11px] font-mono text-[#6f7e94]">
                      · {recipe.tag}
                    </span>
                  </div>
                  <p className="text-xs text-[#9aa6b8] leading-snug">
                    {recipe.subtitle}
                  </p>
                </div>
                <span className="mt-0.5 text-[#9aa6b8] shrink-0">
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </span>
              </button>

              {/* Accordion Body */}
              {isOpen && (
                <div className="px-5 pb-5 pt-1 border-t border-[#232d3f]/70 space-y-4">
                  {/* Quick Highlights Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3">
                    {recipe.highlights.map((item) => (
                      <div
                        key={item.label}
                        className="rounded-md border border-[#232d3f] bg-[#0e131c] px-3 py-2"
                      >
                        <div className="text-[10px] uppercase tracking-wide text-[#6f7e94]">
                          {item.label}
                        </div>
                        <div className="text-xs font-mono font-semibold text-amber-300 mt-0.5">
                          {item.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Detailed Bullets */}
                  <ul className="space-y-2.5">
                    {recipe.bullets.map((bullet, i) => (
                      <li key={i} className="flex gap-3 text-xs sm:text-[13px] leading-relaxed">
                        <span className="font-mono text-[11px] text-amber-400/80 shrink-0 mt-0.5">
                          0{i + 1}
                        </span>
                        <div className="min-w-0">
                          <span className="font-semibold text-[#eef2f6]">
                            {bullet.title}:
                          </span>{' '}
                          <span className="text-[#c5d0df]">{bullet.detail}</span>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Caution Callout */}
                  {recipe.caution && (
                    <div className="flex items-start gap-2.5 rounded-md border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-200 leading-relaxed">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <span>{recipe.caution}</span>
                    </div>
                  )}

                  {/* Apply Hint & Actions */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#232d3f]">
                    <p className="text-[11px] text-[#6f7e94] max-w-xl leading-snug">
                      {recipe.applyHint ||
                        'Skopiuj gotowe wartości powyżej i wpisz je w zakładce Fuzzy Skin w OrcaSlicer.'}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyRecipe(recipe)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#313f57] bg-[#171e2b] text-[#c5d0df] hover:border-amber-500/50 hover:text-[#eef2f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {isCopied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {isCopied ? 'Skopiowano' : 'Kopiuj kluczowe ustawienia'}
                      </button>

                      {recipe.processPatch && activeProcess && (
                        <button
                          type="button"
                          onClick={() =>
                            onApplyProcessSuggestion(
                              activeProcess.id,
                              recipe.processPatch!,
                              `Zastosowano sugestię „${recipe.tag}” w procesie „${activeProcess.name}”`
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-500 text-[#0b0e14] hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Zastosuj jako sugestię
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
