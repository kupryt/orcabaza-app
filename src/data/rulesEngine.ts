import { FILAMENT_SCHEMA, PROCESS_SCHEMA, formatFieldValue } from './schema';
import { FilamentProfile, ParameterValues } from '../types/orca';
import {
  DependencyImpact,
  DependencyNote,
  SuggestedChange,
  evaluateProcessDependency,
} from './dependencies';

export type { DependencyImpact, DependencyNote, SuggestedChange };

export interface RuleDefinition {
  id: string;
  /** Klucze parametrów, które aktywują tę regułę */
  keys: string[];
  /** Krótki opis reguły wyświetlany m.in. w globalnej wyszukiwarce */
  shortSummary: string;
  /** Funkcja wyliczająca panel „Wpływ na inne parametry” */
  evaluate?: (ctx: {
    key: string;
    prevValue: string | number | boolean | undefined;
    nextValue: string | number | boolean;
    nextValues: ParameterValues;
    linkedFilament?: FilamentProfile;
  }) => DependencyImpact;
}

const allFieldByKey = new Map(
  [...PROCESS_SCHEMA, ...FILAMENT_SCHEMA].map((f) => [f.key, f])
);

function fmt(key: string, value: string | number | boolean | undefined): string {
  const field = allFieldByKey.get(key);
  if (!field) return String(value ?? '—');
  return formatFieldValue(field, value);
}

function makeSuggestion(
  key: string,
  value: string | number | boolean
): SuggestedChange | null {
  const field = allFieldByKey.get(key);
  if (!field) return null;
  return {
    key,
    label: field.label,
    value,
    formattedValue: formatFieldValue(field, value),
  };
}

function filterSuggestions(
  currentValues: ParameterValues,
  candidates: (SuggestedChange | null)[]
): SuggestedChange[] {
  return candidates.filter((c): c is SuggestedChange => {
    if (!c) return false;
    return String(currentValues[c.key]) !== String(c.value);
  });
}

function num(val: string | number | boolean | undefined, fallback = 0): number {
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function roundTo(value: number, step: number): number {
  return Number((Math.round(value / step) * step).toFixed(2));
}

function buildImpact(
  key: string,
  prevValue: string | number | boolean | undefined,
  nextValue: string | number | boolean,
  nextValues: ParameterValues,
  summary: string,
  autoEnforces: DependencyNote[],
  manualAdjustments: DependencyNote[],
  gain: string,
  tradeOff: string,
  suggestions: (SuggestedChange | null)[] = []
): DependencyImpact {
  const field = allFieldByKey.get(key);
  return {
    id: `${key}-${Date.now()}`,
    sourceKey: key,
    sourceLabel: field?.label || key,
    prevFormatted: fmt(key, prevValue),
    nextFormatted: fmt(key, nextValue),
    summary,
    autoEnforces,
    manualAdjustments,
    sideEffects: { gain, tradeOff },
    suggestedChanges: filterSuggestions(nextValues, suggestions),
  };
}

/**
 * Centralna, łatwa do edycji tablica RULES_ENGINE.
 * Aby dodać nową regułę OrcaSlicera, dopisz jeden obiekt do tablicy poniżej.
 */
export const RULES_ENGINE: RuleDefinition[] = [
  {
    id: 'wall-generator-arachne',
    keys: ['wallGenerator'],
    shortSummary: 'Arachne wyłącza Detect thin walls i dynamicznie zmienia szerokość ścian.',
    evaluate: ({ key, prevValue, nextValue, nextValues }) => {
      const isArachne = nextValue === 'arachne';
      return buildImpact(
        key,
        prevValue,
        nextValue,
        nextValues,
        isArachne
          ? 'Arachne zastępuje stałą szerokość linii algorytmem zmiennej grubości ścian.'
          : 'Tryb Classic wymusza stałą szerokość pętli obrysu i odblokowuje Detect thin walls.',
        [
          {
            label: 'Wykrywanie cienkich ścian (Detect thin walls)',
            key: 'detectThinWall',
            detail: isArachne
              ? 'OrcaSlicer automatycznie wyłącza i blokuje to pole w trybie Arachne.'
              : 'Pole zostaje odblokowane i może być użyte do wąskich żeber i napisów.',
          },
          {
            label: 'Wypełnianie szczelin (Gap fill)',
            key: 'wallGenerator',
            detail: isArachne
              ? 'Eliminuje większość krótkich ruchów gap-fill dzięki zmiennej szerokości.'
              : 'Generator uruchamia klasyczne przejazdy gap-fill w wąskich miejscach.',
          },
        ],
        [
          {
            label: 'Szerokość linii — obrys zewnętrzny',
            key: 'lineWidthOuterWall',
            detail: isArachne
              ? 'Ustaw 0.40–0.42 mm dla ostrych krawędzi i równych cienkich ścian.'
              : 'Dopasuj szerokość linii do typowej grubości ścianki modelu.',
          },
        ],
        isArachne
          ? 'Czystsze cienkie ścianki, wyraźniejsze napisy i mniej szarpanych ruchów głowicy.'
          : 'Maksymalnie powtarzalna szerokość pętli i stały połysk prostych ścian.',
        isArachne
          ? 'Subtelne wahania połysku na ściankach o bardzo zmiennej grubości.'
          : 'Ryzyko drobnych szczelin lub głośniejszych drgań od krótkiego gap-fill.',
        isArachne
          ? [makeSuggestion('detectThinWall', false), makeSuggestion('lineWidthOuterWall', 0.4)]
          : [makeSuggestion('detectThinWall', true), makeSuggestion('lineWidthOuterWall', 0.42)]
      );
    },
  },
  {
    id: 'detect-thin-walls',
    keys: ['detectThinWall'],
    shortSummary: 'Dostępne tylko w trybie Classic; drukuje pojedynczą cienką ścianę zamiast luki.',
    evaluate: ({ key, prevValue, nextValue, nextValues }) =>
      buildImpact(
        key,
        prevValue,
        nextValue,
        nextValues,
        nextValue
          ? 'Wykrywanie cienkich ścian pozwala zamienić dwie bardzo wąskie pętle na jedną linię.'
          : 'Wyłączenie cienkich ścian pomija detale węższe niż podwójna szerokość linii.',
        [
          {
            label: 'Wymagany generator Classic',
            key: 'wallGenerator',
            detail: 'Reguła działa wyłącznie wtedy, gdy Generator ścian nie jest ustawiony na Arachne.',
          },
        ],
        [
          {
            label: 'Szerokość linii — obrys zewnętrzny',
            key: 'lineWidthOuterWall',
            detail: 'Jeśli drobne napisy znikają, rozważ przejście na Arachne lub węższą linię (0.38–0.40 mm).',
          },
        ],
        nextValue ? 'Ratuje drobne napisy i cienkie żeberka bez zmiany dyszy.' : 'Unika nagłych zmian szerokości i nadekstruzji w wąskich miejscach.',
        nextValue ? 'Możliwe drobne zgrubienia na połączeniu cienkiej ściany z grubszą.' : 'Ryzyko pominięcia lub rozwarstwienia cienkich elementów.',
        []
      ),
  },
  {
    id: 'wall-order',
    keys: ['wallOrder'],
    shortSummary: 'Outer/Inner poprawia wymiary i gładkość, ale pogarsza jakość nawisów.',
  },
  {
    id: 'scarf-seam',
    keys: ['scarfSeam'],
    shortSummary: 'Scarf seam wygładza złącze warstwy, ale wymaga skalibrowanego PA i wolnego obrysu.',
    evaluate: ({ key, prevValue, nextValue, nextValues }) => {
      const enabled = nextValue !== 'none';
      return buildImpact(
        key,
        prevValue,
        nextValue,
        nextValues,
        enabled
          ? 'Szew skośny (Scarf Joint) nakłada początek i koniec pętli klinowo na długim odcinku.'
          : 'Powrót do standardowego szwu z wyraźnym punktem startu/stopu warstwy.',
        [
          {
            label: 'Przerwa szwu (Seam gap)',
            key: 'seamGap',
            detail: enabled
              ? 'OrcaSlicer zastępuje klasyczną przerwę rampą przepływu i Z-offsetu na szwie.'
              : 'Ponownie obowiązuje klasyczna wartość Seam gap.',
          },
        ],
        [
          {
            label: 'Pressure Advance i Flow Ratio (Baza Filamentów)',
            detail: enabled
              ? 'Scarf jest wrażliwy na przelewy — upewnij się, że Flow i Klipper PA są dobrze skalibrowane.'
              : 'Standardowy szew lepiej znosi drobne odchylenia Flow.',
          },
          {
            label: 'Prędkość obrysu zewnętrznego',
            key: 'speedOuterWall',
            detail: enabled
              ? 'Spokojniejszy obrys (≤130 mm/s) ułatwia płynne cieniowanie rampy szwu.'
              : 'Brak dodatkowych ograniczeń prędkości dla szwu.',
          },
        ],
        enabled
          ? 'Prawie niewidoczny szew na walcach, wazonach i gładkich obudowach.'
          : 'Szybsze zamykanie warstw i mniej wrażliwości na drobne niedoskonałości kalibracji.',
        enabled
          ? 'Dłuższy czas druku i ryzyko rozmazania szwu przy zbyt mokrym filamencie (PETG).'
          : 'Wyraźniejsza pionowa linia szwu na obłych ściankach.',
        enabled
          ? [
              makeSuggestion('seamGap', '0%'),
              makeSuggestion('speedOuterWall', Math.min(130, num(nextValues.speedOuterWall, 150))),
            ]
          : [makeSuggestion('seamGap', '10%')]
      );
    },
  },
  {
    id: 'seam-position-gap',
    keys: ['seamPosition', 'seamGap'],
    shortSummary: 'Pozycja szwu decyduje o punkcie retrakcji; Seam gap maskuje zgrubienie złącza.',
  },
  {
    id: 'elephant-foot',
    keys: ['elephantFootCompensation'],
    shortSummary: 'Cofa 1. warstwę o wybraną wartość (mm), chroniąc wymiary, ale zmniejszając powierzchnię styku.',
    evaluate: ({ key, prevValue, nextValue, nextValues }) => {
      const comp = num(nextValue, 0.15);
      return buildImpact(
        key,
        prevValue,
        nextValue,
        nextValues,
        `Kompensacja stopy słonia ustawiona na ${comp.toFixed(2)} mm (cofnięcie konturu pierwszej warstwy).`,
        [
          {
            label: 'Geometria 1. warstwy',
            key: 'elephantFootCompensation',
            detail: 'OrcaSlicer automatycznie zwęża zewnętrzny obrys 1. warstwy bez zmiany kolejnych warstw.',
          },
        ],
        [
          {
            label: 'Typ kołnierza (Brim)',
            key: 'brimType',
            detail:
              comp >= 0.25
                ? 'Duża kompensacja zmniejsza styk ze stołem — na drobnych detalach w garażu (13°C) rozważ Brim.'
                : 'Dla standardowej kompensacji (0.1–0.15 mm) adhezja pozostaje dobra.',
          },
          {
            label: 'Wysokość pierwszej warstwy',
            key: 'initialLayerHeight',
            detail: 'Przy dobrze dobranym Z-offset zwykle wystarczy 0.10–0.20 mm.',
          },
        ],
        comp >= 0.15
          ? 'Ostre, wymiarowe krawędzie u podstawy i łatwe pasowanie części mechanicznych.'
          : 'Maksymalna powierzchnia klejenia pierwszej warstwy do stołu PEI.',
        comp >= 0.25
          ? 'Większe ryzyko oderwania małych elementów lub widocznego podcięcia na dole.'
          : 'Wyraźniejszy rozlany rant („stopa słonia”) na pierwszej warstwie.',
        comp >= 0.25 && nextValues.brimType === 'no_brim'
          ? [makeSuggestion('brimType', 'outer_only'), makeSuggestion('brimWidth', 4)]
          : []
      );
    },
  },
  {
    id: 'ironing',
    keys: ['ironingType', 'ironingFlow', 'ironingSpeed'],
    shortSummary: 'Ironing odblokowuje przepływ/prędkość prasowania; znacznie wydłuża druk górnych powierzchni.',
    evaluate: ({ key, prevValue, nextValue, nextValues }) => {
      const active = nextValues.ironingType !== 'no_ironing';
      const isToggle = key === 'ironingType';
      return buildImpact(
        key,
        prevValue,
        nextValue,
        nextValues,
        isToggle
          ? active
            ? 'Włączenie Ironingu dodaje dodatkowy przejazd gorącej dyszy z minimalnym przepływem po płaskich powierzchniach.'
            : 'Wyłączenie Ironingu blokuje parametry przepływu i prędkości prasowania.'
          : `Zmiana parametru prasowania (${fmt(key, nextValue)}) bezpośrednio wpływa na gładkość lustrzanej góry.`,
        [
          {
            label: 'Przepływ i prędkość prasowania',
            key: 'ironingFlow',
            detail: active
              ? 'Parametry są aktywne i nadpisują standardowy przepływ warstwy końcowej.'
              : 'OrcaSlicer ukrywa/ignoruje przepływ i prędkość prasowania.',
          },
        ],
        [
          {
            label: 'Wzór powierzchni górnej',
            key: 'topSurfacePattern',
            detail: active
              ? 'Najrówniejszy efekt daje wzór Monotonic Line lub Monotonic.'
              : 'Brak wymogu dopasowania wzoru do prasowania.',
          },
          {
            label: 'Flow Ratio i suszenie (Baza Filamentów)',
            detail: 'Zbyt wysoki przepływ prasowania (>15%) tworzy fale i rysy; mokry PETG zostawia bąbelki.',
          },
        ],
        active
          ? 'Wyjątkowo gładka, niemal wtryskowa górna powierzchnia napisów i płaskich detali.'
          : 'Szybsze zamykanie ostatnich warstw i brak ryzyka przegrzania lub zarysowania góry.',
        active
          ? 'Znacznie dłuższy czas druku górnych warstw; ryzyko przypalenia jasnych filamentów.'
          : 'Widoczna faktura równoległych linii ekstruzji na płaskiej górze.',
        active
          ? [
              makeSuggestion('topSurfacePattern', 'monotonicline'),
              ...(num(nextValues.ironingFlow, 10) > 15 ? [makeSuggestion('ironingFlow', 10)] : []),
            ]
          : []
      );
    },
  },
  {
    id: 'layer-height',
    keys: ['layerHeight', 'initialLayerHeight'],
    shortSummary: 'Wymusza przeliczenie Top/Bottom shell layers, dystansu Z podpór oraz limitu prędkości z MVS.',
  },
  {
    id: 'line-width',
    keys: [
      'lineWidthDefault',
      'lineWidthInitialLayer',
      'lineWidthOuterWall',
      'lineWidthInnerWall',
      'lineWidthSparseInfill',
      'lineWidthTopSurface',
      'lineWidthSupport',
    ],
    shortSummary: 'Skaluje wymagany przepływ objętościowy (mm³/s) względem limitu hotendu 60W.',
  },
  {
    id: 'strength-walls-shells',
    keys: ['wallLoops', 'topShellLayers', 'bottomShellLayers'],
    shortSummary: 'Określa realną grubość ścianek i dachu; wpływa na wymaganą gęstość wypełnienia.',
  },
  {
    id: 'infill-pattern-grid',
    keys: ['infillPattern', 'infillDensity'],
    shortSummary: 'Wzór Grid krzyżuje ścieżki (kolizje dyszy przy Klipperze); Lightning wymaga więcej warstw górnych.',
  },
  {
    id: 'speeds-mvs',
    keys: [
      'speedInitialLayer',
      'speedInitialLayerInfill',
      'speedOuterWall',
      'speedInnerWall',
      'speedSparseInfill',
      'speedInternalSolidInfill',
      'speedTopSurface',
      'speedSupport',
      'speedTravel',
      'speedBridge',
      'speedOverhang10_25',
      'speedOverhang25_50',
      'speedOverhang50_75',
      'speedOverhang75_100',
    ],
    shortSummary: 'Konfrontuje prędkość z limitem Max Volumetric Speed (MVS) i wpływa na połysk/ghosting.',
  },
  {
    id: 'accelerations-klipper',
    keys: ['accelNormal', 'accelOuterWall', 'accelInnerWall', 'accelInitialLayer', 'accelTravel'],
    shortSummary: 'Wysokie przyspieszenia na bedslingerze (Kobra 3 V2) zwiększają ryzyko ringing/ghostingu.',
  },
  {
    id: 'cooling-slowdown',
    keys: ['fanMinSpeed', 'fanMaxSpeed', 'fanOffFirstLayers', 'slowDownLayerTime'],
    shortSummary: 'Steruje chłodzeniem i spowolnieniem krótkich warstw — kluczowe w garażu (13°C).',
    evaluate: ({ key, prevValue, nextValue, nextValues }) => {
      if (key === 'slowDownLayerTime') {
        const sec = num(nextValue, 8);
        return buildImpact(
          key,
          prevValue,
          nextValue,
          nextValues,
          `Druk zwolni na każdej warstwie krótszej niż ${sec} s (np. czubki figurek, wąskie kominy).`,
          [
            {
              label: 'Dynamiczne skalowanie prędkości',
              key: 'slowDownLayerTime',
              detail: 'OrcaSlicer automatycznie obniża prędkość na małych przekrojach niezależnie od ustawień w zakładce Prędkość.',
            },
          ],
          [
            {
              label: 'Wentylator max (%)',
              key: 'fanMaxSpeed',
              detail: 'Na bardzo małych warstwach połącz spowolnienie z odpowiednio wysokim nadmuchem.',
            },
            {
              label: 'Prędkość obrysu zewnętrznego',
              key: 'speedOuterWall',
              detail: 'Przy długim czasie spowolnienia mogą pojawić się zmiany połysku na małych detalach.',
            },
          ],
          sec >= 6
            ? 'Brak roztopionych, zdeformowanych czubków i czyste wąskie elementy.'
            : 'Krótszy czas druku małych detali i bardziej równy połysk.',
          sec >= 6
            ? 'Wyraźnie dłuższy czas druku zwężających się części.'
            : 'Ryzyko przegrzania i zapadania wąskich fragmentów.',
          sec < 5 ? [makeSuggestion('slowDownLayerTime', 8)] : []
        );
      }
      return evaluateProcessDependency(key, prevValue, nextValue, nextValues);
    },
  },
  {
    id: 'supports-z-distance',
    keys: [
      'supportEnabled',
      'supportType',
      'supportThresholdAngle',
      'supportTopZDistance',
      'supportBottomZDistance',
    ],
    shortSummary: 'Wyłączenie podpór blokuje 6 powiązanych pól; dystans Z góra/dół zaokrąglany jest do wielokrotności warstwy.',
    evaluate: ({ key, prevValue, nextValue, nextValues, linkedFilament }) => {
      if (key === 'supportBottomZDistance') {
        const dist = num(nextValue, 0.2);
        const layerH = num(nextValues.layerHeight, 0.2);
        return buildImpact(
          key,
          prevValue,
          nextValue,
          nextValues,
          `Dolna szczelina Z podpory wynosi ${dist.toFixed(2)} mm (${(dist / layerH).toFixed(1)}× warstwy).`,
          [
            {
              label: 'Zaokrąglenie do siatki warstw',
              key: 'supportBottomZDistance',
              detail: 'OrcaSlicer dopasowuje odstęp dolny podpory do najbliższej wielokrotności wysokości warstwy.',
            },
          ],
          [
            {
              label: 'Dystans Z (górny)',
              key: 'supportTopZDistance',
              detail: 'Zazwyczaj warto utrzymywać spójną wartość dystansu dolnego i górnego (np. 1× warstwa).',
            },
          ],
          dist >= layerH
            ? 'Podpora łatwo odchodzi od powierzchni modelu pod nią bez zostawiania blizn.'
            : 'Stabilniejsze zakotwiczenie podpory opartej o model.',
          dist >= layerH
            ? 'Minimalnie słabsza stabilność wysokiej gałęzi startującej na modelu.'
            : 'Ryzyko przytopienia podstawy podpory do detalu (szczególnie PETG).',
          [makeSuggestion('supportBottomZDistance', roundTo(Math.max(0.16, layerH), 0.02))]
        );
      }
      return evaluateProcessDependency(key, prevValue, nextValue, nextValues, linkedFilament);
    },
  },
  {
    id: 'brim-adhesion',
    keys: ['brimType', 'brimWidth'],
    shortSummary: 'Kołnierz Brim stabilizuje małe i wysokie detale w chłodnym garażu; brak Brim blokuje szerokość.',
    evaluate: ({ key, prevValue, nextValue, nextValues }) => {
      const enabled = nextValues.brimType !== 'no_brim';
      return buildImpact(
        key,
        prevValue,
        nextValue,
        nextValues,
        enabled
          ? 'Kołnierz Brim zwiększa powierzchnię przylegania pierwszej warstwy do stołu PEI.'
          : 'Wyłączenie Brim dezaktywuje ustawienie szerokości kołnierza.',
        [
          {
            label: 'Szerokość Brim',
            key: 'brimWidth',
            detail: enabled
              ? 'OrcaSlicer generuje dodatkowe pętle wokół podstawy modelu.'
              : 'Pole jest wyłączone i ignorowane podczas cięcia.',
          },
        ],
        [
          {
            label: 'Kompensacja stopy słonia',
            key: 'elephantFootCompensation',
            detail: enabled
              ? 'Jeśli Brim za mocno się przykleja, lekko zwiększ przerwę lub kompensację stopy słonia (0.15 mm).'
              : 'Bez kołnierza w 13°C utrzymuj wyższą temp. stołu na 1. warstwie.',
          },
          {
            label: 'Wyłącz wentylator na pierwszych warstwach',
            key: 'fanOffFirstLayers',
            detail: 'Połącz Brim z 2–4 warstwami bez nadmuchu, aby zminimalizować podwijanie.',
          },
        ],
        enabled
          ? 'Pewna przyczepność wysokich modeli, podpór drzewiastych i ostrych narożników.'
          : 'Czysta krawędź dolna bez konieczności odcinania kołnierza po druku.',
        enabled
          ? 'Wymaga oderwania/obcięcia kołnierza po zdjęciu ze stołu.'
          : 'Wyższe ryzyko podwinięcia narożników przy przeciągu lub zimnym stole.',
        enabled && num(nextValues.brimWidth, 0) < 3
          ? [makeSuggestion('brimWidth', 5)]
          : []
      );
    },
  },
  {
    id: 'filament-zhop',
    keys: ['zHop'],
    shortSummary: 'Z-hop chroni wysokie podpory przed zahaczeniem dyszą, ale zwiększa ryzyko drobnego nitkowania.',
    evaluate: ({ key, prevValue, nextValue, nextValues }) => {
      const hop = num(nextValue, 0.2);
      return buildImpact(
        key,
        prevValue,
        nextValue,
        nextValues,
        `Z-hop ustawiony na ${hop.toFixed(2)} mm przy przejazdach jałowych z retrakcją.`,
        [
          {
            label: 'Ruchy osi Z przy retrakcji',
            key: 'zHop',
            detail:
              hop > 0
                ? 'Każda retrakcja podnosi głowicę przed ruchem Travel.'
                : 'Drukarka przesuwa się płasko bez podnoszenia osi Z.',
          },
        ],
        [
          {
            label: 'Długość i prędkość retrakcji',
            key: 'retractionLength',
            detail:
              hop >= 0.4
                ? 'Wyższy Z-hop wydłuża czas zawisu nad detalem — upewnij się, że retrakcja jest dobrze dobrana.'
                : 'Niski Z-hop (0.1–0.2 mm) zwykle najlepiej ogranicza nitki na PLA i PETG.',
          },
        ],
        hop > 0
          ? 'Chroni smukłe podpory i cienkie elementy przed uderzeniem dyszą.'
          : 'Minimalne nitkowanie i nieco krótszy całkowity czas wydruku.',
        hop > 0
          ? 'Może zostawiać cienkie nitki i mikro-kropki na przejazdach (zwłaszcza PETG).'
          : 'Ryzyko zarysowania górnej powierzchni lub przewrócenia podpór drzewiastych.',
        []
      );
    },
  },
  {
    id: 'filament-pa',
    keys: ['pressureAdvance'],
    shortSummary: 'Klipper PA kształtuje ostrość narożników i czystość szwu; wymaga korekty po zmianie dyszy/MVS.',
  },
  {
    id: 'filament-flow',
    keys: ['flowRatio'],
    shortSummary: 'Kluczowy dla dokładności wymiarów, płaskiego dachu (Ironing) i czystego szwu.',
  },
];

const ruleByKey = new Map<string, RuleDefinition>();
for (const rule of RULES_ENGINE) {
  for (const key of rule.keys) {
    if (!ruleByKey.has(key)) {
      ruleByKey.set(key, rule);
    }
  }
}

export function getRuleSummaryForKey(key: string): string | undefined {
  return ruleByKey.get(key)?.shortSummary;
}

export function evaluateRule(
  key: string,
  prevValue: string | number | boolean | undefined,
  nextValue: string | number | boolean,
  nextValues: ParameterValues,
  linkedFilament?: FilamentProfile
): DependencyImpact {
  const rule = ruleByKey.get(key);
  if (rule?.evaluate) {
    return rule.evaluate({ key, prevValue, nextValue, nextValues, linkedFilament });
  }
  return evaluateProcessDependency(key, prevValue, nextValue, nextValues, linkedFilament);
}

/**
 * Oblicza, które pola OrcaSlicer automatycznie blokuje/dezaktywuje na podstawie bieżącego stanu profilu.
 */
export function getLockedProcessFields(values: ParameterValues): Record<string, string> {
  const locked: Record<string, string> = {};

  if (values.wallGenerator === 'arachne') {
    locked.detectThinWall = 'Wyłączone — Arachne obsługuje cienkie ściany dynamicznie';
  }

  if (values.ironingType === 'no_ironing') {
    const reason = 'Nieaktywne — prasowanie powierzchni (Ironing) jest wyłączone';
    locked.ironingFlow = reason;
    locked.ironingSpeed = reason;
  }

  if (!values.supportEnabled) {
    const reason = 'Nieaktywne — podpory są wyłączone';
    locked.supportType = reason;
    locked.supportThresholdAngle = reason;
    locked.supportTopZDistance = reason;
    locked.supportBottomZDistance = reason;
    locked.lineWidthSupport = reason;
    locked.speedSupport = reason;
  }

  if (values.brimType === 'no_brim') {
    locked.brimWidth = 'Nieaktywne — typ kołnierza ustawiono na Brak';
  }

  return locked;
}
