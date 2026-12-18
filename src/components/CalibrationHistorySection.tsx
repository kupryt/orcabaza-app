import React, { useState } from 'react';
import { Check, Plus, Star, Trash2 } from 'lucide-react';
import {
  CalibrationHistoryEntry,
  CalibrationTestType,
  FilamentProfile,
} from '../types/orca';
import { createId } from '../utils/storage';

interface CalibrationHistorySectionProps {
  filament: FilamentProfile;
  onAddEntry: (entry: CalibrationHistoryEntry) => void;
  onDeleteEntry: (entryId: string) => void;
  onApplyEntry: (entry: CalibrationHistoryEntry) => void;
}

const TEST_TYPES: CalibrationTestType[] = [
  'Pełna kalibracja',
  'Flow Ratio',
  'Pressure Advance',
  'Wieża temperatur',
  'Retrakcja i Z-hop',
  'Max Volumetric Speed',
];

const VALUE_LABELS: Record<string, string> = {
  nozzleFirstLayer: 'Dysza 1.',
  nozzleOtherLayers: 'Dysza',
  bedFirstLayer: 'Stół 1.',
  bedOtherLayers: 'Stół',
  flowRatio: 'Flow',
  pressureAdvance: 'PA',
  retractionLength: 'Retr. mm',
  retractionSpeed: 'Retr. mm/s',
  maxVolumetricSpeed: 'MVS',
  tempTowerResult: 'Wieża °C',
  zHop: 'Z-hop',
};

const EDITABLE_KEYS = [
  { key: 'flowRatio', label: 'Flow Ratio', step: 0.005 },
  { key: 'pressureAdvance', label: 'Klipper PA', step: 0.002 },
  { key: 'nozzleFirstLayer', label: 'Dysza 1. (°C)', step: 1 },
  { key: 'nozzleOtherLayers', label: 'Dysza (°C)', step: 1 },
  { key: 'bedFirstLayer', label: 'Stół 1. (°C)', step: 1 },
  { key: 'bedOtherLayers', label: 'Stół (°C)', step: 1 },
  { key: 'retractionLength', label: 'Retrakcja (mm)', step: 0.1 },
  { key: 'retractionSpeed', label: 'Retr. (mm/s)', step: 5 },
  { key: 'maxVolumetricSpeed', label: 'MVS (mm³/s)', step: 0.5 },
  { key: 'zHop', label: 'Z-hop (mm)', step: 0.05 },
] as const;

export function CalibrationHistorySection({
  filament,
  onAddEntry,
  onDeleteEntry,
  onApplyEntry,
}: CalibrationHistorySectionProps) {
  const history = filament.calibrationHistory || [];
  const [showForm, setShowForm] = useState(false);

  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [testType, setTestType] = useState<CalibrationTestType>('Pełna kalibracja');
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [note, setNote] = useState('');
  const [draftValues, setDraftValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const item of EDITABLE_KEYS) {
      const current = filament.values[item.key];
      initial[item.key] = current !== undefined && current !== '' ? String(current) : '';
    }
    return initial;
  });

  const openNewForm = () => {
    const fresh: Record<string, string> = {};
    for (const item of EDITABLE_KEYS) {
      const current = filament.values[item.key];
      fresh[item.key] = current !== undefined && current !== '' ? String(current) : '';
    }
    setDraftValues(fresh);
    setDate(new Date().toISOString().slice(0, 10));
    setNote('');
    setRating(4);
    setShowForm(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const appliedValues: Record<string, number> = {};
    for (const item of EDITABLE_KEYS) {
      const raw = draftValues[item.key]?.trim();
      if (raw !== '' && Number.isFinite(Number(raw))) {
        appliedValues[item.key] = Number(raw);
      }
    }

    onAddEntry({
      id: createId('hist'),
      date,
      testType,
      rating,
      note: note.trim(),
      appliedValues,
    });
    setShowForm(false);
    setNote('');
  };

  const inputClass =
    'w-full rounded-md bg-[#171e2b] border border-[#232d3f] px-3 py-2 text-xs text-[#eef2f6] placeholder:text-[#6f7e94] focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500/40';

  return (
    <div className="p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#232d3f] pb-4">
        <div>
          <h3 className="text-base font-semibold text-[#eef2f6]">
            Historia kalibracji
          </h3>
          <p className="text-xs text-[#9aa6b8] mt-0.5">
            Dziennik testów dla tej szpuli z możliwością przywrócenia wybranych wartości jednym kliknięciem.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (showForm ? setShowForm(false) : openNewForm())}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-amber-500 text-[#0b0e14] text-xs font-semibold hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {showForm ? 'Zamknij formularz' : 'Dodaj wpis testu'}
        </button>
      </div>

      {/* Add Entry Form */}
      {showForm && (
        <form
          onSubmit={handleSave}
          className="rounded-lg border border-[#2a3549] bg-[#141a25] p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-[#9aa6b8]">Data testu</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-[#9aa6b8]">Typ testu</label>
              <select
                value={testType}
                onChange={(e) => setTestType(e.target.value as CalibrationTestType)}
                className={`${inputClass} cursor-pointer`}
              >
                {TEST_TYPES.map((type) => (
                  <option key={type} value={type} className="bg-[#111620]">
                    {type}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-[#9aa6b8]">Ocena (1–5)</label>
              <div className="flex items-center gap-1 h-[34px]">
                {([1, 2, 3, 4, 5] as const).map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`Ocena ${star} na 5`}
                    className="p-1 cursor-pointer"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        star <= rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-[#4f5c70]'
                      }`}
                    />
                  </button>
                ))}
                <span className="text-xs font-mono tabular-nums text-[#c5d0df] ml-2">
                  {rating}/5
                </span>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[#232d3f]">
            <div className="text-[11px] font-medium text-[#9aa6b8] mb-2.5">
              Wartości z testu (pozostaw puste, jeśli nie dotyczy)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {EDITABLE_KEYS.map((item) => (
                <div key={item.key} className="flex flex-col gap-1">
                  <label className="text-[11px] text-[#6f7e94] truncate">{item.label}</label>
                  <input
                    type="number"
                    step={item.step}
                    value={draftValues[item.key] ?? ''}
                    onChange={(e) =>
                      setDraftValues((prev) => ({ ...prev, [item.key]: e.target.value }))
                    }
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-medium text-[#9aa6b8]">Notatka z wyniku</label>
            <textarea
              rows={2}
              value={note}
              placeholder="np. Gładka powierzchnia po suszeniu 5h, brak nitkowania, ostre narożniki..."
              onChange={(e) => setNote(e.target.value)}
              className={`${inputClass} resize-y`}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3.5 py-2 text-xs font-medium rounded-md text-[#9aa6b8] hover:text-[#eef2f6] cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-amber-500 text-[#0b0e14] hover:bg-amber-400 transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Zapisz wpis
            </button>
          </div>
        </form>
      )}

      {/* History List */}
      {history.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#313f57] p-8 text-center">
          <p className="text-sm text-[#eef2f6]">Brak zapisanych testów w historii.</p>
          <p className="text-xs text-[#6f7e94] mt-1">
            Kliknij „Dodaj wpis testu”, aby śledzić wyniki kolejnych kalibracji tej szpuli.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#232d3f] border-y border-[#232d3f]">
          {[...history]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((entry) => {
              const valuePairs = Object.entries(entry.appliedValues || {}).filter(
                ([, val]) => val !== undefined && val !== ''
              );

              return (
                <article
                  key={entry.id}
                  className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="text-xs font-mono tabular-nums text-[#9aa6b8]">
                        {entry.date}
                      </span>
                      <span aria-hidden="true" className="text-[#4f5c70]">
                        ·
                      </span>
                      <span className="text-sm font-semibold text-[#eef2f6]">
                        {entry.testType}
                      </span>
                      <span aria-hidden="true" className="text-[#4f5c70]">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-amber-300">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        {entry.rating}/5
                      </span>
                    </div>

                    {entry.note && (
                      <p className="text-xs text-[#c5d0df] leading-relaxed">
                        {entry.note}
                      </p>
                    )}

                    {valuePairs.length > 0 && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-[#6f7e94] pt-0.5">
                        {valuePairs.map(([k, v]) => (
                          <span key={k}>
                            <span className="text-[#9aa6b8]">{VALUE_LABELS[k] || k}:</span>{' '}
                            {String(v)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {valuePairs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onApplyEntry(entry)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#313f57] bg-[#171e2b] text-[#eef2f6] hover:border-amber-500/60 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Ustaw jako aktywny profil
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      aria-label="Usuń wpis z historii"
                      className="p-2 rounded-md border border-[#232d3f] text-[#6f7e94] hover:border-rose-500/60 hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
        </div>
      )}
    </div>
  );
}
