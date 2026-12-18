import React, { useEffect, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';

interface ChecklistStep {
  id: string;
  order: number;
  title: string;
  warning: string;
}

const CHECKLIST_STORAGE_KEY = 'orcabaza_checklist_v1';

const CALIBRATION_STEPS: ChecklistStep[] = [
  {
    id: 'drying',
    order: 1,
    title: 'Suszenie filamentu (szczególnie PETG / Silk)',
    warning: 'Wilgotny filament sfałszuje wieżę temperatur, Flow i retrakcję przez bąbelki pary i ciągłe nitkowanie.',
  },
  {
    id: 'pid',
    order: 2,
    title: 'PID Tuning (jeśli zmieniana była dysza / grzałka 60W lub temperatura docelowa różni się o >20°C)',
    warning: 'Niestabilna temperatura hotendu podczas testów wprowadzi fale i losowe wahania połysku oraz lepkości plastiku.',
  },
  {
    id: 'temp-tower',
    order: 3,
    title: 'Wieża temperatur (Temperature Tower)',
    warning: 'Ustawienie Flow, PA i retrakcji przed wyborem temperatury straci sens, bo zmiana o 10–15°C zmienia płynność i ciśnienie w dyszy.',
  },
  {
    id: 'flow',
    order: 4,
    title: 'Flow Rate Pass 1 → Pass 2 (kalibracja przepływu)',
    warning: 'Kalibracja Pressure Advance na złym Flow da przekłamane rogi i zbyt agresywne lub zbyt słabe cofanie ciśnienia.',
  },
  {
    id: 'pa',
    order: 5,
    title: 'Pressure Advance (PA) w Klipperze (wzór lub wieża)',
    warning: 'Wykonanie testu retrakcji lub wymiarów bez PA zostawi bułowate narożniki i szwy mylone ze zbyt małą retrakcją.',
  },
  {
    id: 'mvs',
    order: 6,
    title: 'Max Volumetric Speed (MVS) – limit przepływu dla stali hartowanej 0.4 mm',
    warning: 'Testowanie retrakcji lub dużych prędkości powyżej limitu MVS skończy się klikaniem ekstrudera i niedolaniem zamiast wiarygodnego wyniku.',
  },
  {
    id: 'retraction',
    order: 7,
    title: 'Test retrakcji (nitkowanie)',
    warning: 'Dobór retrakcji przed suszeniem, temperaturą i PA zmusi Cię do ustawienia przesadnej długości, co grozi czopowaniem hotendu.',
  },
  {
    id: 'tolerance',
    order: 8,
    title: 'Tolerance / Dimensional Test (dokładność wymiarowa pod części techniczne)',
    warning: 'Mierzenie tolerancji przed ustawieniem Flow i PA zawyży błędy wymiarowe przez nadlewki na rogach i ściankach otworów.',
  },
];

function loadChecklistMap(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, string[]>;
  } catch {
    return {};
  }
}

interface CalibrationChecklistProps {
  filamentId?: string;
  filamentName?: string;
}

export function CalibrationChecklist({
  filamentId = 'default',
  filamentName,
}: CalibrationChecklistProps) {
  const [checkedByFilament, setCheckedByFilament] = useState<Record<string, string[]>>(
    () => loadChecklistMap()
  );

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checkedByFilament));
    } catch {
      // Ignore storage quota errors
    }
  }, [checkedByFilament]);

  const checkedIds = checkedByFilament[filamentId] || [];
  const completedCount = checkedIds.length;
  const totalCount = CALIBRATION_STEPS.length;
  const progressPct = Math.round((completedCount / totalCount) * 100);

  const toggleStep = (stepId: string) => {
    setCheckedByFilament((prev) => {
      const current = new Set(prev[filamentId] || []);
      if (current.has(stepId)) {
        current.delete(stepId);
      } else {
        current.add(stepId);
      }
      return {
        ...prev,
        [filamentId]: Array.from(current),
      };
    });
  };

  const resetChecklist = () => {
    setCheckedByFilament((prev) => ({
      ...prev,
      [filamentId]: [],
    }));
  };

  return (
    <section className="rounded-lg border border-[#232d3f] bg-[#111620] p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#232d3f] pb-4">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-semibold text-[#eef2f6]">
            Checklista kalibracji — kolejność testów dla nowego filamentu
          </h2>
          <p className="text-xs text-[#9aa6b8] mt-0.5 truncate">
            {filamentName
              ? `Postęp zapisywany osobno dla szpuli: ${filamentName}`
              : 'Odhaczaj kolejne etapy po zakończeniu — zapis w localStorage.'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-mono tabular-nums text-[#9aa6b8]">
            <span className={completedCount === totalCount ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
              {completedCount}
            </span>{' '}
            / {totalCount} ({progressPct}%)
          </span>
          <button
            type="button"
            onClick={resetChecklist}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#313f57] bg-[#171e2b] text-[#c5d0df] hover:border-amber-500/60 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Resetuj checklistę
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full rounded-full bg-[#1d2636] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            completedCount === totalCount ? 'bg-emerald-500' : 'bg-amber-500'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Ordered Checklist */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {CALIBRATION_STEPS.map((step) => {
          const isChecked = checkedIds.includes(step.id);
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => toggleStep(step.id)}
              aria-pressed={isChecked}
              className={`text-left rounded-md border p-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                isChecked
                  ? 'border-emerald-500/40 bg-emerald-950/20'
                  : 'border-[#232d3f] bg-[#0e131c] hover:border-[#313f57] hover:bg-[#141a25]'
              }`}
            >
              <span
                className={`mt-0.5 w-5 h-5 rounded flex items-center justify-center border shrink-0 transition-colors ${
                  isChecked
                    ? 'bg-emerald-500 border-emerald-400 text-[#0b0e14]'
                    : 'bg-[#171e2b] border-[#313f57] text-transparent'
                }`}
              >
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              </span>

              <div className="min-w-0 space-y-1">
                <div
                  className={`text-xs sm:text-[13px] font-medium leading-snug ${
                    isChecked ? 'text-emerald-300 line-through decoration-emerald-500/50' : 'text-[#eef2f6]'
                  }`}
                >
                  <span className="font-mono text-[#6f7e94] mr-1.5">{step.order}.</span>
                  {step.title}
                </div>
                <p className="text-[11px] text-[#9aa6b8] leading-snug">
                  <span className="text-amber-400/90 font-medium">Zła kolejność:</span>{' '}
                  {step.warning}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
