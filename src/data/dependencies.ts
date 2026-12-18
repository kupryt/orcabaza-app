import { PROCESS_SCHEMA, formatFieldValue } from './schema';
import { FilamentProfile, ParameterValues } from '../types/orca';

export interface DependencyNote {
  label: string;
  key?: string;
  detail: string;
}

export interface SuggestedChange {
  key: string;
  label: string;
  value: string | number | boolean;
  formattedValue: string;
}

export interface DependencyImpact {
  id: string;
  sourceKey: string;
  sourceLabel: string;
  prevFormatted: string;
  nextFormatted: string;
  summary: string;
  autoEnforces: DependencyNote[];
  manualAdjustments: DependencyNote[];
  sideEffects: {
    gain: string;
    tradeOff: string;
  };
  suggestedChanges: SuggestedChange[];
}

const fieldByKey = new Map(PROCESS_SCHEMA.map((f) => [f.key, f]));

function fmt(key: string, value: string | number | boolean | undefined): string {
  const field = fieldByKey.get(key);
  if (!field) return String(value ?? '—');
  return formatFieldValue(field, value);
}

function makeSuggestion(
  key: string,
  value: string | number | boolean
): SuggestedChange | null {
  const field = fieldByKey.get(key);
  if (!field) return null;
  return {
    key,
    label: field.label,
    value,
    formattedValue: formatFieldValue(field, value),
  };
}

function filterMeaningfulSuggestions(
  currentValues: ParameterValues,
  candidates: (SuggestedChange | null)[]
): SuggestedChange[] {
  return candidates.filter((c): c is SuggestedChange => {
    if (!c) return false;
    const current = currentValues[c.key];
    return String(current) !== String(c.value);
  });
}

function num(val: string | number | boolean | undefined, fallback = 0): number {
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function roundTo(value: number, step: number): number {
  return Number((Math.round(value / step) * step).toFixed(2));
}

/**
 * Computes which process parameters OrcaSlicer visually locks/ignores
 * based on the current active settings.
 */
export function getLockedProcessFields(values: ParameterValues): Record<string, string> {
  const locked: Record<string, string> = {};

  if (!values.supportEnabled) {
    const reason = 'Nieaktywne — podpory są wyłączone';
    locked.supportType = reason;
    locked.supportThresholdAngle = reason;
    locked.supportTopZDistance = reason;
    locked.lineWidthSupport = reason;
    locked.speedSupport = reason;
  }

  return locked;
}

/**
 * Evaluates OrcaSlicer-style parameter dependencies whenever the user modifies
 * any field inside a Process Profile.
 */
export function evaluateProcessDependency(
  key: string,
  prevValue: string | number | boolean | undefined,
  nextValue: string | number | boolean,
  nextValues: ParameterValues,
  linkedFilament?: FilamentProfile
): DependencyImpact {
  const field = fieldByKey.get(key);
  const sourceLabel = field?.label || key;
  const prevFormatted = fmt(key, prevValue);
  const nextFormatted = fmt(key, nextValue);
  const nozzleDia = 0.4;
  const mvs = num(linkedFilament?.values.maxVolumetricSpeed, 16);
  const layerH = num(nextValues.layerHeight, 0.2);

  const build = (
    summary: string,
    autoEnforces: DependencyNote[],
    manualAdjustments: DependencyNote[],
    gain: string,
    tradeOff: string,
    candidates: (SuggestedChange | null)[] = []
  ): DependencyImpact => ({
    id: `${key}-${Date.now()}`,
    sourceKey: key,
    sourceLabel,
    prevFormatted,
    nextFormatted,
    summary,
    autoEnforces,
    manualAdjustments,
    sideEffects: { gain, tradeOff },
    suggestedChanges: filterMeaningfulSuggestions(nextValues, candidates),
  });

  // --- SUPPORT TOGGLE & OPTIONS ---
  if (key === 'supportEnabled') {
    if (!nextValue) {
      return build(
        'Wyłączenie podpór dezaktywuje całą sekcję parametrów podporowych w slicerze.',
        [
          {
            label: 'Typ podpór, Kąt progu, Dystans Z',
            key: 'supportType',
            detail: 'OrcaSlicer ukrywa/ignoruje wszystkie reguły generowania podpór.',
          },
          {
            label: 'Szerokość linii i prędkość podpór',
            key: 'speedSupport',
            detail: 'Parametry pozostają zapisane, ale nie wpływają na wygenerowany G-code.',
          },
        ],
        [
          {
            label: 'Prędkości nawisów (50–100%)',
            key: 'speedOverhang50_75',
            detail: 'Przy braku podpór warto mocniej zwolnić na trudnych nawisach.',
          },
          {
            label: 'Wentylator max (%)',
            key: 'fanMaxSpeed',
            detail: 'Upewnij się, że chłodzenie nadąża na mostach i stromych skosach.',
          },
        ],
        'Krótszy czas druku, mniej odpadu i brak śladów po odrywaniu podpór.',
        'Strome nawisy powyżej ~50° mogą opadać lub wymagać zmiany orientacji modelu.',
        [
          makeSuggestion('speedOverhang50_75', Math.min(num(nextValues.speedOverhang50_75, 30), 25)),
          makeSuggestion('speedOverhang75_100', Math.min(num(nextValues.speedOverhang75_100, 15), 12)),
        ]
      );
    }

    return build(
      'Włączenie podpór odblokowuje parametry geometrii, kontaktu Z i prędkości podporowej.',
      [
        {
          label: 'Aktywacja reguł podpór',
          key: 'supportType',
          detail: 'OrcaSlicer uwzględnia typ podpór, kąt progu oraz dystans Z przy cięciu.',
        },
      ],
      [
        {
          label: 'Dystans Z (górny)',
          key: 'supportTopZDistance',
          detail: `Dla warstwy ${layerH} mm dobry punkt startowy to ~1× wysokość warstwy (łatwe odrywanie).`,
        },
        {
          label: 'Prędkość podpór',
          key: 'speedSupport',
          detail: 'Zbyt szybkie podpory drzewiaste łatwo odklejają się od stołu.',
        },
      ],
      'Możliwość czystego druku mostów, nawisów i skomplikowanych figurek.',
      'Dłuższy czas druku, większe zużycie filamentu i ślady na powierzchni styku.',
      [
        makeSuggestion('supportTopZDistance', roundTo(layerH, 0.02)),
        makeSuggestion('speedSupport', Math.min(num(nextValues.speedSupport, 150), 140)),
      ]
    );
  }

  if (key === 'supportType') {
    const isTree = String(nextValue).startsWith('tree');
    return build(
      isTree
        ? 'Podpory drzewiaste (Tree) skupiają styk na mniejszych gałęziach zamiast pełnych ścian.'
        : 'Podpory klasyczne (Normal) tworzą gęstą siatkę prostych kolumn pod nawisami.',
      [
        {
          label: 'Logika trasowania podpór',
          key: 'supportType',
          detail: isTree
            ? 'OrcaSlicer wylicza organiczne gałęzie omijające ścianki modelu.'
            : 'OrcaSlicer generuje pionowe kolumny prosto od stołu lub modelu.',
        },
      ],
      [
        {
          label: 'Dystans Z (górny)',
          key: 'supportTopZDistance',
          detail: isTree
            ? 'Przy Tree ustaw dystans ok. 1× warstwy dla czystego odłamania gałązek.'
            : 'Przy Normal nieco większy dystans (+0.02–0.04 mm) ułatwia odrywanie dużych płaszczyzn.',
        },
        {
          label: 'Prędkość podpór',
          key: 'speedSupport',
          detail: isTree
            ? 'Smukłe gałęzie warto drukować nieco wolniej (≤130 mm/s).'
            : 'Sztywne kolumny Normal dobrze znoszą szybszy druk (150–180 mm/s).',
        },
      ],
      isTree
        ? 'Mniej zużytego filamentu, łatwiejsze usuwanie i lepszy dostęp do figurki.'
        : 'Bardzo stabilne podparcie pod szerokie, płaskie mosty techniczne.',
      isTree
        ? 'Wyższe ryzyko przewrócenia cienkiej gałązki przy szybkich ruchach stołu.'
        : 'Więcej odpadu i trudniejsze usuwanie z wąskich zagłębień.',
      isTree
        ? [
            makeSuggestion('supportTopZDistance', roundTo(layerH, 0.02)),
            makeSuggestion('speedSupport', 120),
          ]
        : [
            makeSuggestion('supportTopZDistance', roundTo(layerH + 0.04, 0.02)),
            makeSuggestion('speedSupport', 160),
          ]
    );
  }

  if (key === 'supportThresholdAngle') {
    const angle = num(nextValue, 30);
    return build(
      `Zmiana progu podparcia na ${angle}° decyduje, jak strome nawisy otrzymają podpory.`,
      [
        {
          label: 'Zakres wykrywania podpór',
          key: 'supportThresholdAngle',
          detail:
            angle >= 40
              ? 'OrcaSlicer pominie łagodniejsze nawisy i wygeneruje mniej materiału podporowego.'
              : 'OrcaSlicer podeprze już umiarkowane skosy.',
        },
      ],
      [
        {
          label: 'Nawisy 50–75% i 75–100%',
          key: 'speedOverhang50_75',
          detail: 'Większy kąt progu oznacza, że drukarka musi sama schłodzić trudniejsze krawędzie.',
        },
      ],
      angle >= 40
        ? 'Szybszy wydruk i mniej śladów po podporach na skośnych ścianach.'
        : 'Bezpieczniejsze podparcie skomplikowanych modeli i czystsze krawędzie.',
      angle >= 40
        ? 'Ryzyko podwinięcia krawędzi bez mocnego nadmuchu i wolnych nawisów.'
        : 'Więcej odpadów i dłuższy postprocessing po druku.',
      angle >= 40
        ? [
            makeSuggestion('speedOverhang50_75', 22),
            makeSuggestion('speedOverhang75_100', 12),
          ]
        : [makeSuggestion('speedOverhang50_75', 30)]
    );
  }

  if (key === 'supportTopZDistance') {
    const dist = num(nextValue, 0.2);
    return build(
      `Szczelina Z między podporą a detalem wynosi teraz ${dist.toFixed(2)} mm (${(dist / layerH).toFixed(1)}× warstwy).`,
      [
        {
          label: 'Rzeczywista liczba warstw przerwy',
          key: 'supportTopZDistance',
          detail: 'OrcaSlicer zaokrągla dystans Z do siatki warstw modelu (wielokrotność wysokości warstwy).',
        },
      ],
      [
        {
          label: 'Szerokość linii — podpory',
          key: 'lineWidthSupport',
          detail: dist > layerH * 1.3 ? 'Węższe linie podpór łatwiej utrzymać bez opadania.' : 'Przy małym dystansie Z nie przegrzewaj mostów.',
        },
      ],
      dist >= layerH
        ? 'Łatwe, czyste odrywanie podpór bez użycia narzędzi.'
        : 'Bardzo gładka dolna powierzchnia nad podporą.',
      dist >= layerH
        ? 'Widocznie luźniejsze nici na pierwszym moście nad podporą.'
        : 'Ryzyko przytopienia podpory do modelu (szczególnie w PETG!).',
      [makeSuggestion('supportTopZDistance', roundTo(Math.max(0.16, layerH), 0.02))]
    );
  }

  // --- LAYER HEIGHT ---
  if (key === 'layerHeight') {
    const h = num(nextValue, 0.2);
    const recommendedTop = Math.max(3, Math.ceil(1.0 / Math.max(0.08, h)));
    const recommendedBottom = Math.max(3, Math.ceil(0.8 / Math.max(0.08, h)));
    const maxSafeSpeed = Math.round(mvs / (h * num(nextValues.lineWidthSparseInfill, 0.45)));
    const suggestedInfillSpeed = Math.min(300, Math.max(80, Math.floor(maxSafeSpeed / 10) * 10));
    const suggestedOuterSpeed = Math.min(
      200,
      Math.max(80, Math.floor((suggestedInfillSpeed * 0.65) / 10) * 10)
    );
    const suggestedZDist = roundTo(h, 0.02);

    return build(
      `Zmiana wysokości warstwy na ${h} mm wpływa na liczbę warstw litych, maksymalną prędkość objętościową i dystans Z podpór.`,
      [
        {
          label: 'Limit prędkości z Max Volumetric Speed',
          key: 'speedSparseInfill',
          detail: `Przy ${mvs} mm³/s teoretyczny limit dla wypełnienia to ~${maxSafeSpeed} mm/s — OrcaSlicer automatycznie przytnie szybsze ścieżki.`,
        },
        {
          label: 'Wysokość pierwszej warstwy',
          key: 'initialLayerHeight',
          detail:
            num(nextValues.initialLayerHeight, 0.2) < h
              ? 'OrcaSlicer ostrzega, gdy pierwsza warstwa jest cieńsza od głównych warstw.'
              : 'Pierwsza warstwa pozostaje bezpiecznie równa lub wyższa od głównej.',
        },
      ],
      [
        {
          label: 'Górne i dolne warstwy lite',
          key: 'topShellLayers',
          detail: `Aby utrzymać ok. 1.0 mm litego dachu, ustaw ${recommendedTop} warstw górnych i ${recommendedBottom} dolnych.`,
        },
        {
          label: 'Dystans Z podpór',
          key: 'supportTopZDistance',
          detail: `Dostosuj przerwę podpór do ${suggestedZDist} mm (~1× warstwa).`,
        },
        {
          label: 'Prędkość obrysu zewnętrznego',
          key: 'speedOuterWall',
          detail:
            h <= 0.16
              ? 'Cienkie warstwy wymagają spokojniejszego obrysu dla równego połysku.'
              : 'Grubsze warstwy szybciej zużywają wydajność hotendu 60W.',
        },
      ],
      h <= 0.16
        ? 'Wyraźnie gładsze skosy, drobniejsze detale i mniej widocznych prążków warstw.'
        : 'Znacznie krótszy czas druku i wyższa wytrzymałość na zginanie między warstwami.',
      h <= 0.16
        ? 'Dłuższy czas druku — każda figura wymaga większej liczby warstw.'
        : 'Wyraźniejsze schodki na łukach i większe obciążenie topnienia w dyszy.',
      [
        makeSuggestion('topShellLayers', recommendedTop),
        makeSuggestion('bottomShellLayers', recommendedBottom),
        makeSuggestion('initialLayerHeight', Math.max(h, Math.min(0.28, roundTo(nozzleDia * 0.6, 0.02)))),
        makeSuggestion('speedSparseInfill', suggestedInfillSpeed),
        makeSuggestion('speedOuterWall', suggestedOuterSpeed),
        ...(nextValues.supportEnabled ? [makeSuggestion('supportTopZDistance', suggestedZDist)] : []),
      ]
    );
  }

  if (key === 'initialLayerHeight') {
    const h = num(nextValue, 0.2);
    return build(
      `Pierwsza warstwa ${h} mm decyduje o tolerancji niedokładności stołu i przyczepności w garażu.`,
      [
        {
          label: 'Przepływ i objętość 1. warstwy',
          key: 'lineWidthInitialLayer',
          detail: 'OrcaSlicer skaluje ilość filamentu na 1. warstwie proporcjonalnie do jej wysokości.',
        },
      ],
      [
        {
          label: 'Prędkość pierwszej warstwy',
          key: 'speedInitialLayer',
          detail: h >= 0.24 ? 'Grubsza pierwsza warstwa lubi spokojniejszy start (40–50 mm/s).' : 'Cienka 1. warstwa wymaga równego stołu i wolnego obrysu.',
        },
        {
          label: 'Szerokość linii — pierwsza warstwa',
          key: 'lineWidthInitialLayer',
          detail: 'Utrzymuj 0.48–0.52 mm dla lepszego rozprasowania na teksturowanym PEI.',
        },
      ],
      h >= 0.22
        ? 'Wyższa tolerancja na drobne nierówności stołu i pewniejsza adhezja.'
        : 'Mniejsza „stopa słonia” i ostrzejsza krawędź bazowa detalu.',
      h >= 0.22
        ? 'Lekko widoczny grubszy próg przy podstawie modelu.'
        : 'Większa wrażliwość na złe wypoziomowanie lub zimny stół.',
      [
        makeSuggestion('lineWidthInitialLayer', h >= 0.24 ? 0.52 : 0.48),
        makeSuggestion('speedInitialLayer', h >= 0.24 ? 45 : 50),
      ]
    );
  }

  // --- WALL GENERATOR & ORDER ---
  if (key === 'wallGenerator') {
    const isArachne = nextValue === 'arachne';
    return build(
      isArachne
        ? 'Generator Arachne dynamicznie zmienia szerokość linii na cienkich ściankach i ostrych kątach.'
        : 'Generator Klasyczny wymusza stałą szerokość każdej pętli obrysu.',
      [
        {
          label: 'Wypełnianie szczelin (Gap Fill)',
          key: 'wallGenerator',
          detail: isArachne
            ? 'Arachne ogranicza krótkie zygzaki gap-fill, zastępując je płynną zmianą szerokości ściany.'
            : 'Klasyczny uruchamia osobne przejazdy gap-fill w wąskich przestrzeniach.',
        },
      ],
      [
        {
          label: 'Szerokość linii — obrys zewnętrzny',
          key: 'lineWidthOuterWall',
          detail: isArachne
            ? 'W Arachne warto ustawić 0.40–0.42 mm jako punkt odniesienia dla ostrych napisów.'
            : 'W Classic upewnij się, że szerokość linii jest dopasowana do grubości ścianki modelu.',
        },
        {
          label: 'Przerwa szwu (Seam gap)',
          key: 'seamGap',
          detail: 'Po zmianie generatora sprawdź widoczność szwu na cylindrycznych elementach.',
        },
      ],
      isArachne
        ? 'Znacznie czystsze cienkie ścianki, napisy i krótsze drgania głowicy.'
        : 'Maksymalnie przewidywalny wygląd ścianek na prostych częściach mechanicznych.',
      isArachne
        ? 'Na bardzo zmiennej grubości ściany może być lekko widoczna różnica połysku.'
        : 'Więcej drobnych szarpanych ruchów gap-fill i ryzyko luk w cienkich żebrach.',
      [makeSuggestion('lineWidthOuterWall', isArachne ? 0.4 : 0.42)]
    );
  }

  if (key === 'wallOrder') {
    const isOuterFirst = nextValue === 'outer/inner';
    const isSandwich = nextValue === 'inner/outer/inner';
    return build(
      isOuterFirst
        ? 'Drukowanie obrysu zewnętrznego jako pierwszego podnosi precyzję wymiarową, ale osłabia nawisy.'
        : isSandwich
        ? 'Układ Wew. / Zew. / Wew. łączy precyzję zewnętrzną z podparciem dla łagodnych nawisów.'
        : 'Kolejność Wew. / Zew. opiera widoczną ściankę o już ułożoną wewnętrzną.',
      [
        {
          label: 'Kolejność ścieżek warstwy',
          key: 'wallOrder',
          detail: isOuterFirst
            ? 'Zewnętrzny obrys nie jest już dopychany do środka przez wewnętrzną pętlę.'
            : 'OrcaSlicer układa wewnętrzne pętle przed widoczną powierzchnią modelu.',
        },
      ],
      [
        {
          label: 'Prędkości nawisów (25–75%)',
          key: 'speedOverhang25_50',
          detail: isOuterFirst
            ? 'Obowiązkowo zwolnij nawisy — zewnętrzna ścieżka idzie wtedy częściowo w powietrzu!'
            : 'Przy Wew./Zew. można zachować standardowe prędkości nawisów.',
        },
        {
          label: 'Liczba pętli obrysów',
          key: 'wallLoops',
          detail: isSandwich
            ? 'Tryb Wew./Zew./Wew. działa najlepiej dopiero od co najmniej 3 pętli obrysów.'
            : 'Przy 2+ obrysach kolejność działa zgodnie z ustawieniem.',
        },
      ],
      isOuterFirst
        ? 'Najwyższa dokładność wymiarów (otwory, gwinty) i gładsza powierzchnia zewnętrzna.'
        : isSandwich
        ? 'Dobra kompromisowa jakość ścian bez dużego ryzyka na krawędziach.'
        : 'Najlepsze trzymanie nawisów i pewne łączenie kolejnych warstw.',
      isOuterFirst
        ? 'Wyraźnie słabsza jakość nawisów i ryzyko opadania krawędzi.'
        : 'Minimalnie mniejsza precyzja otworów przez wypychanie zewnętrznej ściany.',
      isOuterFirst
        ? [
            makeSuggestion('speedOverhang25_50', 35),
            makeSuggestion('speedOverhang50_75', 18),
            makeSuggestion('accelOuterWall', Math.min(num(nextValues.accelOuterWall, 5000), 3500)),
          ]
        : isSandwich
        ? [makeSuggestion('wallLoops', Math.max(3, num(nextValues.wallLoops, 3)))]
        : [makeSuggestion('speedOverhang25_50', 55)]
    );
  }

  // --- SEAM ---
  if (key === 'seamPosition' || key === 'seamGap') {
    const isRandom = nextValues.seamPosition === 'random';
    return build(
      key === 'seamPosition'
        ? `Pozycja szwu zmieniona na „${nextFormatted}”.`
        : `Przerwa szwu (Seam gap) ustawiona na ${nextFormatted}.`,
      [
        {
          label: 'Punkt startu i retrakcji pętli',
          key: 'seamPosition',
          detail: 'OrcaSlicer automatycznie przelicza miejsce zamykania każdej pętli obrysu zewnętrznego.',
        },
      ],
      [
        {
          label: 'Przerwa szwu (Seam gap)',
          key: 'seamGap',
          detail: isRandom
            ? 'Przy losowym szwie mniejszy Seam gap (5–8%) ogranicza widoczne „kropki” na ściankach.'
            : 'Dla wyrównanego szwu 8–10% zwykle maskuje zgrubienie złącza.',
        },
        {
          label: 'Pressure Advance (zakładka Filamenty)',
          detail: 'Największy wpływ na czystość szwu ma dobrze skalibrowane PA i retrakcja.',
        },
      ],
      isRandom
        ? 'Brak jednej pionowej linii szwu na obłych częściach.'
        : 'Czyste, powtarzalne powierzchnie boczne ze szwem schowanym w narożniku lub z tyłu.',
      isRandom
        ? 'Drobne punkciki („pryszcze”) rozsiane po całym obrysie.'
        : 'Widoczny jeden pionowy ślad w miejscu zamykania warstwy.',
      isRandom ? [makeSuggestion('seamGap', '6%')] : [makeSuggestion('seamGap', '10%')]
    );
  }

  // --- WALL LOOPS / SHELLS ---
  if (key === 'wallLoops') {
    const loops = num(nextValue, 3);
    const suggestedInfill = loops >= 4 ? Math.min(num(nextValues.infillDensity, 20), 25) : Math.max(num(nextValues.infillDensity, 15), 15);
    return build(
      `Ustawienie ${loops} pętli obrysów zmienia sztywność ścian i udział wypełnienia w wytrzymałości.`,
      [
        {
          label: 'Grubość ścianki nośnej',
          key: 'wallLoops',
          detail: `Przy szerokości linii ~0.42–0.45 mm ściana osiągnie ok. ${(loops * 0.43).toFixed(2)} mm grubości.`,
        },
      ],
      [
        {
          label: 'Gęstość wypełnienia',
          key: 'infillDensity',
          detail:
            loops >= 4
              ? 'Przy 4+ obrysach wytrzymałość przenoszą głównie ściany — możesz ograniczyć wypełnienie.'
              : 'Przy 2 obrysach daj wyższą gęstość wypełnienia, by uniknąć zapadania dachu.',
        },
        {
          label: 'Górne warstwy lite',
          key: 'topShellLayers',
          detail: 'Więcej obrysów daje lepsze podparcie pod krawędzie warstw wierzchnich.',
        },
      ],
      loops >= 4
        ? 'Znacznie większa odporność mechaniczna i miejsce na szlifowanie/gwintowanie.'
        : 'Krótszy czas druku i mniejsze zużycie szpuli.',
      loops >= 4
        ? 'Dłuższy wydruk i więcej filamentu na każdej warstwie.'
        : 'Mniejsza sztywność i ryzyko prześwitywania wzoru wypełnienia przez ścianę.',
      [makeSuggestion('infillDensity', suggestedInfill)]
    );
  }

  if (key === 'topShellLayers' || key === 'bottomShellLayers') {
    const layers = num(nextValue, 5);
    return build(
      `Liczba warstw litych (${sourceLabel}) wpływa na szczelność i gładkość płaskich powierzchni.`,
      [
        {
          label: 'Grubość warstwy litej',
          key,
          detail: `Rzeczywista grubość wyniesie ok. ${(layers * layerH).toFixed(2)} mm.`,
        },
      ],
      [
        {
          label: 'Gęstość wypełnienia',
          key: 'infillDensity',
          detail:
            layers <= 3
              ? 'Mała liczba warstw górnych wymaga gęstego wypełnienia (≥20%), żeby nie powstały wklęsłości (pillowing).'
              : 'Przy 5+ warstwach górnych nawet rzadsze wypełnienie (12–15%) da gładki dach.',
        },
      ],
      layers >= 5
        ? 'Idealnie gładka powierzchnia bez prześwitów i wgnieceń nad komorami wypełnienia.'
        : 'Szybsze zamykanie bryły i oszczędność filamentu.',
      layers >= 5
        ? 'Więcej pełnych warstw wydłuża czas i zwiększa ryzyko podwijania narożników.'
        : 'Ryzyko dziurek lub falowania nad rzadkim wypełnieniem.',
      key === 'topShellLayers' && layers <= 3
        ? [makeSuggestion('infillDensity', Math.max(20, num(nextValues.infillDensity, 15)))]
        : []
    );
  }

  // --- INFILL PATTERN & DENSITY ---
  if (key === 'infillPattern') {
    const pat = String(nextValue);
    const isGrid = pat === 'grid';
    const isLightning = pat === 'lightning';
    return build(
      isGrid
        ? 'Wzór Grid krzyżuje ścieżki na tej samej warstwie — przy szybkim druku Klipperem dysza uderza w skrzyżowania.'
        : isLightning
        ? 'Wzór Lightning drukuje tylko lekkie podpory pod górne warstwy — zero wytrzymałości na ściskanie.'
        : `Wzór ${nextFormatted} nie powoduje kolizji dyszy z wcześniejszymi ścieżkami tej samej warstwy.`,
      [
        {
          label: 'Geometria ścieżek wypełnienia',
          key: 'infillPattern',
          detail: isGrid
            ? 'Krzyżowanie na jednym poziomie Z może powodować stukanie lub oderwanie detalu.'
            : isLightning
            ? 'Wnętrze modelu pozostaje niemal całkowicie puste.'
            : 'Bezkolizyjna ścieżka bezpieczna przy dużych przyspieszeniach.',
        },
      ],
      [
        {
          label: 'Prędkość wypełnienia rzadkiego',
          key: 'speedSparseInfill',
          detail: isGrid
            ? 'Jeśli musisz użyć Grid, ogranicz prędkość wypełnienia lub zamień na Cross Hatch / Gyroid.'
            : 'Dla Gyroid / Cross Hatch możesz bezpiecznie użyć pełnej prędkości wypełnienia.',
        },
        ...(isLightning
          ? [
              {
                label: 'Górne warstwy lite i obrysy',
                key: 'topShellLayers',
                detail: 'Przy Lightning zwiększ obrysy (min. 3) i warstwy górne (min. 5–6).',
              },
            ]
          : []),
      ],
      isGrid
        ? 'Szybkie generowanie i niezła sztywność pionowa.'
        : isLightning
        ? 'Ogromna oszczędność czasu i filamentu przy figurkach dekoracyjnych.'
        : 'Cicha praca drukarki, wysoka wytrzymałość izotropowa i brak ryzyka zaczepienia dyszą.',
      isGrid
        ? 'Ryzyko zarysowania druku i przewrócenia wysokiego detalu.'
        : isLightning
        ? 'Bardzo kruchy wydruk — nie nadaje się do części technicznych.'
        : 'Nieco dłuższe obliczenia slicera i minimalnie większe wibracje przy krótkim Gyroidzie.',
      isGrid
        ? [
            makeSuggestion('speedSparseInfill', Math.min(180, num(nextValues.speedSparseInfill, 250))),
          ]
        : isLightning
        ? [
            makeSuggestion('wallLoops', Math.max(3, num(nextValues.wallLoops, 2))),
            makeSuggestion('topShellLayers', Math.max(6, num(nextValues.topShellLayers, 4))),
          ]
        : []
    );
  }

  if (key === 'infillDensity') {
    const density = num(nextValue, 15);
    return build(
      `Gęstość wypełnienia zmieniona na ${density}%.`,
      [
        {
          label: 'Rozstaw siatki wewnętrznej',
          key: 'infillDensity',
          detail: 'OrcaSlicer automatycznie przelicza gęstość linii wypełnienia oraz mostkowanie nad nim.',
        },
      ],
      [
        {
          label: 'Górne warstwy lite',
          key: 'topShellLayers',
          detail:
            density <= 10
              ? 'Przy tak rzadkim wypełnieniu zwiększ górne warstwy lite do 5–6.'
              : 'Przy gęstym wypełnieniu (≥30%) wystarczą 4 warstwy górne.',
        },
        {
          label: 'Wzór wypełnienia',
          key: 'infillPattern',
          detail: density >= 30 ? 'Przy dużych gęstościach Gyroid lub Cross Hatch unikają wybrzuszania.' : 'Dowolny wzór bezkolizyjny sprawdzi się dobrze.',
        },
      ],
      density >= 30
        ? 'Wyższa wytrzymałość mechaniczna i stabilne podparcie pod wszystkie powierzchnie.'
        : 'Krótszy wydruk i znaczna oszczędność filamentu.',
      density >= 30
        ? 'Dłuższy czas, cięższa część i wyższe naprężenia skurczowe w zimnym garażu.'
        : 'Mniejsza odporność na uderzenia i większy rozstaw mostów pod dachem.',
      density <= 10
        ? [makeSuggestion('topShellLayers', Math.max(5, num(nextValues.topShellLayers, 4)))]
        : density >= 30 && nextValues.infillPattern === 'grid'
        ? [makeSuggestion('infillPattern', 'gyroid')]
        : []
    );
  }

  // --- LINE WIDTHS ---
  if (key.startsWith('lineWidth')) {
    const width = num(nextValue, 0.42);
    const estFlow = Number((width * layerH * num(nextValues.speedOuterWall, 150)).toFixed(1));
    return build(
      `Szerokość linii ${width.toFixed(2)} mm (${Math.round((width / nozzleDia) * 100)}% średnicy dyszy ${nozzleDia} mm).`,
      [
        {
          label: 'Rozstaw ścieżek i zapotrzebowanie na przepływ',
          key,
          detail: `OrcaSlicer automatycznie przelicza nakładanie sąsiednich ścieżek (dla obecnej prędkości obrysu to ~${estFlow} mm³/s).`,
        },
      ],
      [
        {
          label: 'Prędkość ścieżki',
          key: key === 'lineWidthOuterWall' ? 'speedOuterWall' : 'speedSparseInfill',
          detail: `Szersza linia szybciej osiąga limit Max Volumetric Speed (${mvs} mm³/s).`,
        },
      ],
      width >= 0.46
        ? 'Mocniejsze spojenie sąsiednich ścieżek i szybsze budowanie ścian.'
        : 'Lepsze odwzorowanie ostrych krawędzi i cienkich detali.',
      width >= 0.46
        ? 'Lekko mniejsza ostrość narożników i większe obciążenie hotendu.'
        : 'Słabsze sklejanie nawisów, jeśli linia jest węższa od dyszy.',
      estFlow > mvs && key === 'lineWidthOuterWall'
        ? [
            makeSuggestion(
              'speedOuterWall',
              Math.max(60, Math.floor((mvs / (width * layerH)) / 10) * 10)
            ),
          ]
        : []
    );
  }

  // --- SPEEDS ---
  if (key.startsWith('speed')) {
    const speed = num(nextValue, 150);
    const width =
      key === 'speedOuterWall'
        ? num(nextValues.lineWidthOuterWall, 0.42)
        : key === 'speedInnerWall'
        ? num(nextValues.lineWidthInnerWall, 0.45)
        : num(nextValues.lineWidthSparseInfill, 0.45);
    const flowNeeded = Number((speed * width * layerH).toFixed(1));
    const isTravel = key === 'speedTravel';
    const isOverhang = key.startsWith('speedOverhang') || key === 'speedBridge';
    const overMvs = !isTravel && flowNeeded > mvs;

    return build(
      isTravel
        ? `Ruch jałowy ${speed} mm/s skraca czas przejazdów między wyspami modelu.`
        : isOverhang
        ? `Prędkość ${sourceLabel} wpływa bezpośrednio na czas chłodzenia ścieżki wiszącej w powietrzu.`
        : `Zmiana ${sourceLabel} na ${speed} mm/s wymaga przepływu ok. ${flowNeeded} mm³/s${
            overMvs ? ` (powyżej limitu ${mvs} mm³/s z filamentu!)` : ''
          }.`,
      [
        {
          label: overMvs ? 'Limit Max Volumetric Speed' : 'Obliczenia czasu i przyspieszeń',
          key,
          detail: overMvs
            ? `OrcaSlicer automatycznie przytnie rzeczywistą prędkość do ok. ${Math.floor(
                mvs / (width * layerH)
              )} mm/s, żeby uniknąć under-extrusion.`
            : 'OrcaSlicer skaluje profil prędkości z uwzględnieniem minimalnego czasu warstwy i przyspieszeń.',
        },
      ],
      [
        {
          label: isTravel ? 'Przyspieszenie ruchu jałowego' : 'Przyspieszenie i chłodzenie',
          key: isTravel ? 'accelTravel' : key === 'speedOuterWall' ? 'accelOuterWall' : 'fanMaxSpeed',
          detail: isTravel
            ? 'Przy 500+ mm/s upewnij się, że accelTravel nie gubi kroków na osi Y (Kobra 3 V2).'
            : key === 'speedOuterWall'
            ? 'Duża różnica prędkości potrafi zmienić połysk filamentu (szybszy = bardziej matowy).'
            : 'Wyższa prędkość wymaga odpowiedniego chłodzenia i temperatury dyszy.',
        },
      ],
      speed >= 180 || isTravel
        ? 'Krótszy czas druku i (przy szybkim Travel) mniej nitkowania.'
        : 'Bardziej równomierny połysk, lepsza adhezja warstw i czystsze detale.',
      speed >= 180 && !isTravel
        ? 'Zmatowienie powierzchni, głośniejsza praca i ryzyko echo/ghostingu.'
        : 'Dłuższy całkowity czas wykonania wydruku.',
      overMvs
        ? [
            makeSuggestion(
              key,
              Math.max(40, Math.floor((mvs / (width * layerH)) / 10) * 10)
            ),
          ]
        : key === 'speedOuterWall' && speed > 180
        ? [makeSuggestion('accelOuterWall', Math.min(num(nextValues.accelOuterWall, 5000), 5000))]
        : []
    );
  }

  // --- ACCELERATIONS ---
  if (key.startsWith('accel')) {
    const accel = num(nextValue, 5000);
    return build(
      `Przyspieszenie ${sourceLabel} zmienione na ${accel} mm/s² (istotne dla stołu typu bedslinger Kobra 3 V2).`,
      [
        {
          label: 'Limity kinematyki Klipper / Rinkhals',
          key,
          detail:
            accel > 10000
              ? 'OrcaSlicer wysyła polecenie SET_VELOCITY_LIMIT — rzeczywistą granicę ogranicza config Klippera.'
              : 'Wartość mieści się bezpiecznie w standardowych limitach mechaniki.',
        },
      ],
      [
        {
          label: 'Pressure Advance (zakładka Filamenty)',
          detail: 'Większe zmiany przyspieszeń potrafią uwidocznić nieidealnie dobrane PA na narożnikach.',
        },
        {
          label: 'Obrys zewnętrzny (prędkość)',
          key: 'speedOuterWall',
          detail:
            key === 'accelOuterWall' && accel > 6000
              ? 'Powyżej 6000 mm/s² na zewnętrznej ścianie mogą pojawić się echa (ringing).'
              : 'Stabilne przyspieszenie ułatwia utrzymanie równego wyglądu krawędzi.',
        },
      ],
      accel >= 8000
        ? 'Wyraźnie krótszy czas wydruku na modelach z dużą liczbą krótkich ruchów.'
        : 'Mniej drgań, cichsza praca i ostrzejsze narożniki bez ghostingu.',
      accel >= 8000
        ? 'Większe drgania stołu, głośniejsze silniki i ryzyko oderwania wysokich części.'
        : 'Wolniejsze osiąganie docelowej prędkości na krótkich odcinkach.',
      key === 'accelOuterWall' && accel > 6000
        ? [makeSuggestion('accelOuterWall', 4500)]
        : key === 'accelInitialLayer' && accel > 1000
        ? [makeSuggestion('accelInitialLayer', 500)]
        : []
    );
  }

  // --- COOLING ---
  if (key.startsWith('fan')) {
    const val = num(nextValue, 80);
    return build(
      `Zmiana parametru chłodzenia (${sourceLabel}: ${nextFormatted}) wpływa na przyczepność międzywarstwową i jakość nawisów.`,
      [
        {
          label: 'Krzywa pracy wentylatora wydruku',
          key,
          detail:
            key === 'fanMinSpeed' && val > num(nextValues.fanMaxSpeed, 100)
              ? 'OrcaSlicer wymusi wartość maksymalną równą lub większą od minimalnej.'
              : 'OrcaSlicer płynnie skaluje nadmuch między Min i Max w zależności od czasu warstwy.',
        },
      ],
      [
        {
          label: 'Wyłącz wentylator na pierwszych warstwach',
          key: 'fanOffFirstLayers',
          detail: 'W chłodnym garażu (13°C) utrzymaj 2–4 warstwy bez nadmuchu, żeby uniknąć podwinięcia.',
        },
        {
          label: 'Prędkości nawisów i mostów',
          key: 'speedBridge',
          detail: val < 50 ? 'Przy słabszym chłodzeniu zwolnij mosty i nawisy.' : 'Mocny nadmuch pozwala na szybsze mosty.',
        },
      ],
      val >= 70
        ? 'Czyste mosty, ostre detale i pewne nawisy w PLA.'
        : 'Mocniejsze spojenie warstw (szczególnie w PETG) i mniejszy skurcz termiczny.',
      val >= 70
        ? 'Słabsze sklejanie warstw i większe ryzyko podwijania narożników w zimnym garażu.'
        : 'Większa podatność na nitkowanie i miękkie, opadające mosty.',
      key === 'fanMinSpeed' && val > num(nextValues.fanMaxSpeed, 100)
        ? [makeSuggestion('fanMaxSpeed', val)]
        : key === 'fanMaxSpeed' && val < 50
        ? [makeSuggestion('speedBridge', Math.min(35, num(nextValues.speedBridge, 50)))]
        : []
    );
  }

  // --- GENERIC SCHEMA FALLBACK ---
  return build(
    `Zmieniono „${sourceLabel}” z ${prevFormatted} na ${nextFormatted}.`,
    [
      {
        label: 'Przeliczenie ścieżek G-code',
        key,
        detail: 'OrcaSlicer zastosuje nową wartość wyłącznie w tym profilu procesu.',
      },
    ],
    [
      {
        label: 'Szybki test kalibracyjny',
        detail: 'Po zmianie wydrukuj mały element kontrolny, aby potwierdzić efekt wizualny.',
      },
    ],
    'Precyzyjne dopasowanie profilu do bieżącego modelu i warunków w garażu.',
    'Warto zachować kopię poprzedniego profilu, jeśli zmiana dotyczy części produkcyjnej.',
    []
  );
}
