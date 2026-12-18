import React, { useMemo, useState } from 'react';
import { Sliders, Wrench, Zap } from 'lucide-react';
import { FilamentProfile, HardwareSettings } from '../types/orca';
import { PressureAdvanceCornerSvg } from './visuals/PressureAdvanceCornerSvg';

interface DiagnosticCase {
  id: string;
  label: string;
  symptom: string;
  liveFix: string[];
  slicerFix: string[];
  physicalCheck: string[];
}

const DIAGNOSTIC_CASES: DiagnosticCase[] = [
  {
    id: 'stringing',
    label: 'Nitkowanie',
    symptom: 'Cienkie nitki lub „pajęczyna” ciągnące się między wieżami i wyspami modelu.',
    liveFix: [
      'Obniż temperaturę dyszy w Mainsail / Mobileraker o -5°C (max -10°C względem normy).',
      'Zwiększ wentylator wydruku o +10–20% (dla PETG nie przekraczaj ~50–60%).',
      'Obniż tymczasowo Flow Factor o 2–3%, jeśli przy wyjazdach widać krople na końcówce dyszy.',
    ],
    slicerFix: [
      'Wykonaj test retrakcji i zwiększ długość retrakcji o +0.1–0.2 mm (np. 0.8 → 1.0 mm) lub prędkość do 40–45 mm/s.',
      'Obniż Z-hop (np. z 0.4 mm do 0.1–0.2 mm) — wysoki Z-hop wydłuża czas ciągnięcia nitki.',
      'Włącz „Reduce infill retraction” = wyłączone dla problematycznych wydruków i przyspiesz Travel (500+ mm/s).',
    ],
    physicalCheck: [
      'Sprawdź datę ostatniego suszenia — mokry filament (szczególnie PETG i Silk PLA) nitkuje nawet przy idealnej retrakcji.',
      'Obejrzyj końcówkę stalowej dyszy 0.4 mm: zaschnięty nagar potrafi łapać i ciągnąć roztopiony plastik.',
      'Upewnij się, że w garażu (13°C) nie ma przeciągu chłodzącego nierówno okolicę dyszy.',
    ],
  },
  {
    id: 'warping',
    label: 'Podwijanie rogów (Warping)',
    symptom: 'Narożniki wydruku unoszą się i odklejają od stołu podczas drukowania kolejnych warstw.',
    liveFix: [
      'Natychmiast podnieś temperaturę stołu o +5°C (np. PLA 60 → 65°C, PETG 80 → 85°C).',
      'Zmniejsz wentylator wydruku na pierwszych 10–15 warstwach do 0–30%, żeby ograniczyć skurcz termiczny.',
      'Zwolnij Speed Factor do 70–80%, aby zmniejszyć szarpanie osi Y podczas chłodzenia podstawy.',
    ],
    slicerFix: [
      'Ustaw „Wyłącz wentylator na pierwszych warstwach” na 3–5 warstw.',
      'Włącz kołnierz Brim (Outer only, szerokość 5–8 mm) lub dodaj „uszy myszki” na ostrych rogach.',
      'Zmniejsz gęstość wypełnienia (np. 25% → 15%) i wybierz Gyroid zamiast Grid/Cubic, żeby zmniejszyć naprężenia.',
    ],
    physicalCheck: [
      'Zimny garaż (~13°C) i przeciągi to główna przyczyna warpingu — zasłoń drukarkę lub zamknij drzwi przed przeciągiem.',
      'Umyj płytę PEI ciepłą wodą z płynem do naczyń (samo IPA czasem tylko rozmazuje tłuszcz z palców).',
      'Sprawdź, czy brzeg stołu grzejnego nie ma wyraźnego spadku temperatury względem środka.',
    ],
  },
  {
    id: 'underextrusion',
    label: 'Niedolanie / Klikanie ekstrudera',
    symptom: 'Przerwy w ścieżkach, kruche ściany, wyraźne przeskakiwanie lub „klikanie” zębatki ekstrudera.',
    liveFix: [
      'Podnieś temperaturę dyszy o +5°C do +10°C (stal hartowana gorzej przewodzi ciepło niż mosiądz!).',
      'Natychmiast obniż Speed Factor do 60–75% — często przekroczony jest limit MVS hotendu 60W.',
      'W razie braku efektu zwiększ Flow Factor o +3–5% wyłącznie jako test doraźny.',
    ],
    slicerFix: [
      'Obniż Max Volumetric Speed (MVS) w profilu filamentu o 2–3 mm³/s (np. 18 → 15 mm³/s).',
      'Przelicz wymagany przepływ w zakładce Kalkulatory dla aktualnej wysokości warstwy i szerokości linii.',
      'Ponownie wykonaj kalibrację Flow Ratio (Pass 1 / Pass 2).',
    ],
    physicalCheck: [
      'Sprawdź, czy szpula nie blokuje się na uchwycie i czy filament nie splątał się na boku.',
      'Wykonaj cold-pull lub przetkaj dyszę 0.4 mm igłą — częściowy czop powoduje dokładnie takie klikanie.',
      'Sprawdź docisk sprężyny ekstrudera i ewentualny pył filamentowy zebrany na zębatkach podajnika.',
    ],
  },
  {
    id: 'first-layer',
    label: 'Słaba 1. warstwa',
    symptom: 'Linie nie sklejają się ze sobą, odchodzą od stołu, falują albo są zgniecione na przezroczysto.',
    liveFix: [
      'Użyj Baby-stepping (Z-offset) na żywo w Klipperze: obniż o -0.02 mm jeśli widać szczeliny, podnieś o +0.02 mm jeśli dysza szoruje i faluje.',
      'Zwolnij Speed Factor do 50% na cały czas układania pierwszej warstwy.',
      'Podnieś temperaturę stołu o +5°C dla lepszej adhezji w chłodnym pomieszczeniu.',
    ],
    slicerFix: [
      'Ustaw wysokość pierwszej warstwy na 0.20–0.24 mm i szerokość linii na 0.48–0.52 mm.',
      'Zwolnij prędkość 1. warstwy do 40–45 mm/s (obrys) i 70–85 mm/s (wypełnienie), przyspieszenie do 500 mm/s².',
      'Zwiększ temperaturę dyszy na 1. warstwie o +5–10°C względem pozostałych warstw.',
    ],
    physicalCheck: [
      'Odtłuść dokładnie teksturowane PEI ciepłą wodą z płynem do naczyń i osusz czystym ręcznikiem papierowym.',
      'Daj stołowi 3–5 minut wygrzewania (heat soak) w garażu 13°C przed uruchomieniem siatki poziomowania.',
      'Sprawdź, czy na końcówce dyszy nie zwisa stwardniała kropla z poprzedniego wydruku podczas pomiaru Z.',
    ],
  },
  {
    id: 'seam-scars',
    label: 'Blizny / Szew',
    symptom: 'Wyraźne zgrubienia, dziurki albo rysy od przejazdów dyszy na pionowej ścianie lub górze.',
    liveFix: [
      'Jeśli widać rysy od szorowania po wydruku — obniż delikatnie Flow Factor o -2%.',
      'Sprawdź, czy temperatura dyszy nie jest za wysoka (obniż o -5°C przy bąbelkach na szwie).',
      'Obniż Speed Factor do 80–85% na warstwach o skomplikowanym obrysie.',
    ],
    slicerFix: [
      'Zmień pozycję szwu na „Wyrównany (Aligned)” lub „Z tyłu (Back)” i dopasuj Seam gap (8–10%).',
      'Wypróbuj „Scarf seam” (szew skośny) na gładkich walcach, obniżając jednocześnie prędkość obrysu zew. (≤130 mm/s).',
      'Włącz delikatny Z-hop (0.2 mm), jeśli dysza rysuje górne powierzchnie przy przejazdach Travel.',
    ],
    physicalCheck: [
      'Upewnij się, że filament jest wysuszony — strzelanie wilgoci zostawia kratery mylone ze szwem.',
      'Sprawdź stabilność stołu roboczego i dokręcenie śrub ramy oraz prowadnicy osi X/Y.',
      'Zweryfikuj wartość Pressure Advance (zbyt niskie PA daje garby, zbyt wysokie — dziurki na złączu).',
    ],
  },
  {
    id: 'bulging-corners',
    label: 'Bułowate rogi',
    symptom: 'Narożniki detalu są zaokrąglone, wypchnięte na zewnątrz lub mają wyraźną falę (ringing/ghosting).',
    liveFix: [
      'Zwiększ delikatnie Pressure Advance w konsoli Klippera (np. `SET_PRESSURE_ADVANCE ADVANCE=+0.005` względem bieżącej wartości).',
      'Zwolnij Speed Factor do 70–80%, aby od razu zmniejszyć bezwładność stołu Kobra 3 V2.',
      'Obniż temperaturę dyszy o -5°C, jeśli narożniki spływają z przegrzania.',
    ],
    slicerFix: [
      'Wykonaj dedykowany test Pressure Advance w OrcaSlicer dla tego filamentu i dyszy stalowej 0.4 mm.',
      'Obniż przyspieszenie obrysu zewnętrznego (`accelOuterWall`) do 3000–4000 mm/s².',
      'Włącz „Outer/Inner” tylko wtedy, gdy model nie ma trudnych nawisów — poprawi ostrość krawędzi.',
    ],
    physicalCheck: [
      'Sprawdź napięcie pasków osi X i Y (luźny pasek podwaja ghosting na rogach).',
      'Sprawdź, czy drukarka stoi na sztywnym blacie bez miękkiej podkładki wzmagającej rezonans.',
      'Po wymianie dyszy lub hotendu powtórz kalibrację Input Shaper w Klipper/Rinkhals.',
    ],
  },
  {
    id: 'drooping-overhangs',
    label: 'Zwisające nawisy',
    symptom: 'Krawędzie pod kątem >45° lub mosty podwijają się do góry, zwisają albo wyglądają szorstko.',
    liveFix: [
      'Natychmiast zwiększ wentylator wydruku do 100% (dla PETG podbij ostrożnie o +15–20%).',
      'Obniż temperaturę dyszy o -5°C, żeby plastik szybciej zastygał w powietrzu.',
      'Zwolnij Speed Factor do 50–65% na trudnych sekcjach z nawisem.',
    ],
    slicerFix: [
      'Zmniejsz prędkości nawisów: 25–50% → 35–45 mm/s, 50–75% → 20 mm/s, 75–100% → 12–15 mm/s.',
      'Ustaw kolejność ścian na „Wewnętrzna / Zewnętrzna” (Outer/Inner mocno psuje nawisy!).',
      'Obniż wysokość warstwy (np. 0.24 → 0.16 mm) albo włącz podpory Tree (auto) z progiem 30–35°.',
    ],
    physicalCheck: [
      'Sprawdź, czy kanał nawiewu części przy głowicy nie jest zatkany nitkami filamentu ani poluzowany.',
      'Zweryfikuj, czy oba wentylatory chłodzące wydruk obracają się z pełną prędkością.',
      'W modelach o dużych nawisach rozważ obrócenie detalu na stole, by zmniejszyć kąt bez podpór.',
    ],
  },
];

interface DiagnosticsViewProps {
  filaments: FilamentProfile[];
  settings: HardwareSettings;
  selectedFilamentId: string | null;
}

export function DiagnosticsView({
  filaments,
  settings,
  selectedFilamentId,
}: DiagnosticsViewProps) {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(DIAGNOSTIC_CASES[0].id);
  const [refFilId, setRefFilId] = useState<string>(
    selectedFilamentId || filaments[0]?.id || ''
  );

  const activeCase = useMemo(
    () => DIAGNOSTIC_CASES.find((c) => c.id === selectedCaseId) || DIAGNOSTIC_CASES[0],
    [selectedCaseId]
  );

  const refFilament = useMemo(
    () => filaments.find((f) => f.id === refFilId) || filaments[0],
    [filaments, refFilId]
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#232d3f] pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-[#eef2f6]">
            Diagnostyka na żywo
          </h1>
          <p className="text-sm text-[#9aa6b8] mt-1">
            Wybierz objaw podczas druku, aby zobaczyć kroki ratunkowe dla{' '}
            {settings.printerName} ({settings.ambientLocation}, ok. {settings.ambientTempC}°C).
          </p>
        </div>

        {filaments.length > 0 && (
          <div className="flex flex-col gap-1 lg:w-72 shrink-0">
            <label htmlFor="diag-fil-select" className="text-[11px] font-medium text-[#9aa6b8]">
              Podgląd aktywnej szpuli
            </label>
            <select
              id="diag-fil-select"
              value={refFilament?.id || ''}
              onChange={(e) => setRefFilId(e.target.value)}
              className="rounded-md bg-[#171e2b] border border-[#232d3f] px-3 py-2 text-xs text-[#eef2f6] focus:border-amber-500 focus:outline-none cursor-pointer"
            >
              {filaments.map((f) => (
                <option key={f.id} value={f.id} className="bg-[#111620]">
                  {String(f.values.name || 'Filament')}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Reference spool quick strip */}
      {refFilament && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 rounded-lg border border-[#232d3f] bg-[#111620] text-xs font-mono tabular-nums text-[#9aa6b8]">
          <span className="font-sans font-medium text-[#eef2f6] flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-sm border border-white/20 shrink-0"
              style={{ backgroundColor: String(refFilament.values.colorHex || '#64748b') }}
            />
            {String(refFilament.values.material || 'PLA')}
          </span>
          <span>Dysza {String(refFilament.values.nozzleOtherLayers ?? '—')}°C</span>
          <span>Stół {String(refFilament.values.bedOtherLayers ?? '—')}°C</span>
          <span>Flow {String(refFilament.values.flowRatio ?? '—')}</span>
          <span>PA {String(refFilament.values.pressureAdvance ?? '—')}</span>
          <span>Retr. {String(refFilament.values.retractionLength ?? '—')} mm</span>
          <span>MVS {String(refFilament.values.maxVolumetricSpeed ?? '—')} mm³/s</span>
          <span className="font-sans text-[#6f7e94]">
            Suszone: {String(refFilament.values.lastDriedDate || 'brak daty')}
          </span>
        </div>
      )}

      {/* Symptom Selector Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {DIAGNOSTIC_CASES.map((item) => {
          const isActive = item.id === activeCase.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedCaseId(item.id)}
              className={`text-left px-4 py-3 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 ${
                isActive
                  ? 'border-amber-500 bg-amber-500/12 text-amber-200'
                  : 'border-[#232d3f] bg-[#111620] text-[#c5d0df] hover:border-[#313f57] hover:bg-[#151c28]'
              }`}
            >
              <div className="text-sm font-medium leading-snug">{item.label}</div>
            </button>
          );
        })}
      </div>

      {/* Selected Problem 3-Step Rescue Plan */}
      <section className="rounded-lg border border-[#232d3f] bg-[#111620] overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#232d3f] bg-[#141a25]">
          <h2 className="text-lg font-semibold text-[#eef2f6]">{activeCase.label}</h2>
          <p className="text-xs sm:text-sm text-[#9aa6b8] mt-1">{activeCase.symptom}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-[#232d3f]">
          {/* Step 1: Immediate Live Fix */}
          <div className="p-5 sm:p-6 space-y-3.5">
            <div className="flex items-center gap-2 text-amber-300">
              <Zap className="w-4 h-4 shrink-0" />
              <h3 className="text-sm font-semibold">
                1. Zmień OD RAZU na żywo
              </h3>
            </div>
            <p className="text-[11px] text-[#6f7e94]">
              Klipper / Mainsail / Mobileraker (bez przerywania wydruku)
            </p>
            <ul className="space-y-2.5 text-sm text-[#dbe3ee] leading-relaxed">
              {activeCase.liveFix.map((tip, i) => (
                <li key={i} className="flex gap-2.5">
                  <span className="font-mono text-xs text-amber-400/80 shrink-0 mt-0.5">
                    0{i + 1}
                  </span>
                  <span className="text-xs sm:text-[13px]">{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Step 2: Next Slice in OrcaSlicer */}
          <div className="p-5 sm:p-6 space-y-3.5">
            <div className="flex items-center gap-2 text-sky-300">
              <Sliders className="w-4 h-4 shrink-0" />
              <h3 className="text-sm font-semibold">
                2. Zmień w OrcaSlicer przy kolejnym cięciu
              </h3>
            </div>
            <p className="text-[11px] text-[#6f7e94]">
              Trwała poprawka w profilu procesu lub filamentu
            </p>
            <ul className="space-y-2.5 text-sm text-[#dbe3ee] leading-relaxed">
              {activeCase.slicerFix.map((tip, i) => (
                <li key={i} className="flex gap-2.5">
                  <span className="font-mono text-xs text-sky-400/80 shrink-0 mt-0.5">
                    0{i + 1}
                  </span>
                  <span className="text-xs sm:text-[13px]">{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Step 3: Physical Hardware Check */}
          <div className="p-5 sm:p-6 space-y-3.5">
            <div className="flex items-center gap-2 text-emerald-300">
              <Wrench className="w-4 h-4 shrink-0" />
              <h3 className="text-sm font-semibold">
                3. Sprawdź fizycznie w drukarce
              </h3>
            </div>
            <p className="text-[11px] text-[#6f7e94]">
              Sprzęt, filament i warunki ({settings.ambientLocation}, ok. {settings.ambientTempC}°C)
            </p>
            <ul className="space-y-2.5 text-sm text-[#dbe3ee] leading-relaxed">
              {activeCase.physicalCheck.map((tip, i) => (
                <li key={i} className="flex gap-2.5">
                  <span className="font-mono text-xs text-emerald-400/80 shrink-0 mt-0.5">
                    0{i + 1}
                  </span>
                  <span className="text-xs sm:text-[13px]">{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Live SVG Reference: Seam & Pressure Advance 90° Corner */}
      <PressureAdvanceCornerSvg
        key={`${activeCase.id}-${refFilament?.id || 'none'}`}
        currentPa={
          typeof refFilament?.values.pressureAdvance === 'boolean'
            ? undefined
            : refFilament?.values.pressureAdvance
        }
        material={refFilament ? String(refFilament.values.material || '') : undefined}
        initialFocus={
          activeCase.id === 'bulging-corners'
            ? 'low'
            : activeCase.id === 'seam-scars'
              ? 'high'
              : 'ideal'
        }
      />
    </div>
  );
}
