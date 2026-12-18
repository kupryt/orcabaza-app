import React, { useState } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { HardwareSettings } from '../types/orca';

interface SettingsViewProps {
  settings: HardwareSettings;
  filamentCount: number;
  processCount: number;
  onUpdateSettings: (patch: Partial<HardwareSettings>) => void;
  onResetDemoData: () => void;
}

export function SettingsView({
  settings,
  filamentCount,
  processCount,
  onUpdateSettings,
  onResetDemoData,
}: SettingsViewProps) {
  const [newBrand, setNewBrand] = useState('');
  const [newMaterial, setNewMaterial] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const inputClass =
    'w-full rounded-md bg-[#171e2b] border border-[#232d3f] px-3 py-2 text-sm text-[#eef2f6] placeholder:text-[#6f7e94] transition-colors focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500/40';

  const handleAddBrand = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newBrand.trim();
    if (!trimmed) return;
    if (!settings.brands.some((b) => b.toLowerCase() === trimmed.toLowerCase())) {
      onUpdateSettings({ brands: [...settings.brands, trimmed] });
    }
    setNewBrand('');
  };

  const handleAddMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newMaterial.trim();
    if (!trimmed) return;
    if (!settings.materials.some((m) => m.toLowerCase() === trimmed.toLowerCase())) {
      onUpdateSettings({ materials: [...settings.materials, trimmed] });
    }
    setNewMaterial('');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-[#eef2f6]">
          Ustawienia sprzętowe i słowniki
        </h1>
        <p className="text-sm text-[#9aa6b8] mt-1">
          Domyślna konfiguracja drukarki, warunki pracy oraz własne listy marek i materiałów.
        </p>
      </div>

      {/* Hardware Context */}
      <section className="rounded-lg border border-[#232d3f] bg-[#111620] p-5 sm:p-6 space-y-5">
        <div className="flex items-baseline justify-between gap-4 border-b border-[#232d3f] pb-3">
          <h2 className="text-base font-semibold text-[#eef2f6]">
            Kontekst sprzętowy i środowisko
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#6f7e94]">
            {filamentCount} filamentów · {processCount} procesów
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2 flex flex-col gap-1.5">
            <label className="text-xs font-medium text-[#c5d0df]">Drukarka</label>
            <input
              type="text"
              value={settings.printerName}
              onChange={(e) => onUpdateSettings({ printerName: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-[#c5d0df]">Hotend</label>
            <input
              type="text"
              value={settings.hotend}
              onChange={(e) => onUpdateSettings({ hotend: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-[#c5d0df]">Średnica dyszy</label>
              <div className="relative flex items-center">
                <input
                  type="number"
                  step={0.05}
                  min={0.1}
                  max={1.2}
                  value={settings.nozzleDiameter}
                  onChange={(e) =>
                    onUpdateSettings({ nozzleDiameter: Number(e.target.value) || 0.4 })
                  }
                  className={`${inputClass} font-mono tabular-nums pr-10`}
                />
                <span className="absolute right-3 text-xs font-mono text-[#6f7e94]">mm</span>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-[#c5d0df]">Materiał dyszy</label>
              <input
                type="text"
                value={settings.nozzleMaterial}
                onChange={(e) => onUpdateSettings({ nozzleMaterial: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-[#c5d0df]">Miejsce pracy</label>
            <input
              type="text"
              value={settings.ambientLocation}
              onChange={(e) => onUpdateSettings({ ambientLocation: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-[#c5d0df]">
              Średnia temperatura otoczenia
            </label>
            <div className="relative flex items-center">
              <input
                type="number"
                step={1}
                min={-10}
                max={50}
                value={settings.ambientTempC}
                onChange={(e) =>
                  onUpdateSettings({ ambientTempC: Number(e.target.value) })
                }
                className={`${inputClass} font-mono tabular-nums pr-10`}
              />
              <span className="absolute right-3 text-xs font-mono text-[#6f7e94]">°C</span>
            </div>
          </div>

          <div className="sm:col-span-2 flex flex-col gap-1.5">
            <label className="text-xs font-medium text-[#c5d0df]">
              Domyślna uwaga o korekcie temperatury otoczenia
            </label>
            <textarea
              rows={2}
              value={settings.ambientCorrectionNote}
              onChange={(e) =>
                onUpdateSettings({ ambientCorrectionNote: e.target.value })
              }
              className={inputClass}
            />
          </div>
        </div>
      </section>

      {/* Custom Brands & Materials */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="rounded-lg border border-[#232d3f] bg-[#111620] p-5 space-y-4">
          <div className="border-b border-[#232d3f] pb-3">
            <h2 className="text-base font-semibold text-[#eef2f6]">Marki filamentów</h2>
            <p className="text-xs text-[#6f7e94] mt-0.5">
              Dostępne na liście wyboru w profilach filamentów.
            </p>
          </div>
          <form onSubmit={handleAddBrand} className="flex gap-2">
            <input
              type="text"
              value={newBrand}
              onChange={(e) => setNewBrand(e.target.value)}
              placeholder="Dodaj własną markę..."
              className={inputClass}
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-amber-500 text-[#0b0e14] text-xs font-semibold hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Dodaj
            </button>
          </form>
          <ul className="divide-y divide-[#1d2636]">
            {settings.brands.map((brand) => (
              <li
                key={brand}
                className="flex items-center justify-between py-2 text-sm text-[#eef2f6]"
              >
                <span>{brand}</span>
                {settings.brands.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        brands: settings.brands.filter((b) => b !== brand),
                      })
                    }
                    aria-label={`Usuń markę ${brand}`}
                    className="p-1.5 text-[#6f7e94] hover:text-red-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-lg border border-[#232d3f] bg-[#111620] p-5 space-y-4">
          <div className="border-b border-[#232d3f] pb-3">
            <h2 className="text-base font-semibold text-[#eef2f6]">Materiały</h2>
            <p className="text-xs text-[#6f7e94] mt-0.5">
              Rodzaje tworzyw dostępne podczas tworzenia szpuli.
            </p>
          </div>
          <form onSubmit={handleAddMaterial} className="flex gap-2">
            <input
              type="text"
              value={newMaterial}
              onChange={(e) => setNewMaterial(e.target.value)}
              placeholder="np. ASA, TPU, PLA Matte..."
              className={inputClass}
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-amber-500 text-[#0b0e14] text-xs font-semibold hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Dodaj
            </button>
          </form>
          <ul className="divide-y divide-[#1d2636]">
            {settings.materials.map((mat) => (
              <li
                key={mat}
                className="flex items-center justify-between py-2 text-sm text-[#eef2f6]"
              >
                <span>{mat}</span>
                {settings.materials.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        materials: settings.materials.filter((m) => m !== mat),
                      })
                    }
                    aria-label={`Usuń materiał ${mat}`}
                    className="p-1.5 text-[#6f7e94] hover:text-red-400 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Reset Demo Data */}
      <section className="rounded-lg border border-[#232d3f] bg-[#111620] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[#eef2f6]">
            Przywróć przykładową bazę startową
          </h2>
          <p className="text-xs text-[#6f7e94] mt-0.5">
            Zastąpi bieżące dane w localStorage dwoma profilami startowymi (Rosa3D PLA i Professional Lab PETG) oraz szablonami procesów.
          </p>
        </div>
        {confirmReset ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-2 text-xs font-medium rounded-md border border-[#313f57] text-[#c5d0df] hover:bg-[#171e2b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="button"
              onClick={() => {
                onResetDemoData();
                setConfirmReset(false);
              }}
              className="px-3 py-2 text-xs font-semibold rounded-md bg-red-600 text-white hover:bg-red-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Potwierdź reset
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md border border-[#313f57] text-[#c5d0df] hover:border-red-500/60 hover:text-red-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Przywróć domyślne
          </button>
        )}
      </section>
    </div>
  );
}
