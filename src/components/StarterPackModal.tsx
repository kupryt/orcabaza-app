import React, { useMemo } from 'react';
import { PackagePlus, X } from 'lucide-react';
import { STARTER_PACK_TEMPLATES } from '../data/starterPack';
import { FilamentProfile, HardwareSettings } from '../types/orca';

interface StarterPackModalProps {
  existingFilaments: FilamentProfile[];
  settings: HardwareSettings;
  onConfirm: () => void;
  onClose: () => void;
}

export function StarterPackModal({
  existingFilaments,
  settings,
  onConfirm,
  onClose,
}: StarterPackModalProps) {
  const existingNames = useMemo(
    () =>
      new Set(
        existingFilaments.map((f) => String(f.values.name || '').trim().toLowerCase())
      ),
    [existingFilaments]
  );

  const grouped = useMemo(() => {
    const map = new Map<string, typeof STARTER_PACK_TEMPLATES>();
    for (const spec of STARTER_PACK_TEMPLATES) {
      const list = map.get(spec.brand) || [];
      list.push(spec);
      map.set(spec.brand, list);
    }
    return Array.from(map.entries());
  }, []);

  const toAddCount = STARTER_PACK_TEMPLATES.filter(
    (s) => !existingNames.has(s.name.trim().toLowerCase())
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Wgraj paczkę startową filamentów"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] rounded-lg border border-[#232d3f] bg-[#111620] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[#232d3f]">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <PackagePlus className="w-4 h-4 text-amber-400 shrink-0" />
              <h2 className="text-base sm:text-lg font-semibold text-[#eef2f6]">
                Wgraj paczkę startową (Moje marki)
              </h2>
            </div>
            <p className="text-xs text-[#9aa6b8] mt-1">
              Istniejące szpule <span className="text-[#eef2f6] font-medium">nie zostaną nadpisane</span> — do bazy zostaną dopisane wyłącznie brakujące szablony pod dyszę{' '}
              <span className="font-mono">{settings.nozzleDiameter} mm</span> stal hartowana ({settings.ambientLocation.toLowerCase()} {settings.ambientTempC}°C).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij okno"
            className="p-1.5 rounded-md text-[#9aa6b8] hover:text-[#eef2f6] hover:bg-[#171e2b] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Grouped preview */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 bg-[#0e131c] space-y-3">
          {grouped.map(([brand, items]) => (
            <div
              key={brand}
              className="rounded-md border border-[#232d3f] bg-[#111620] overflow-hidden"
            >
              <div className="px-3.5 py-2 border-b border-[#232d3f] bg-[#141a25] text-xs font-semibold text-amber-300 flex justify-between">
                <span>{brand}</span>
                <span className="font-mono text-[#6f7e94] font-normal">
                  {items.length} szabl.
                </span>
              </div>
              <div className="divide-y divide-[#1b2333]">
                {items.map((item) => {
                  const alreadyExists = existingNames.has(item.name.trim().toLowerCase());
                  return (
                    <div
                      key={item.name}
                      className={`px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
                        alreadyExists ? 'opacity-50' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-white/20 shrink-0"
                          style={{ backgroundColor: item.colorHex }}
                        />
                        <span className="font-medium text-[#eef2f6] truncate">
                          {item.name}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] tabular-nums text-[#9aa6b8] shrink-0">
                        {alreadyExists
                          ? 'już w bazie'
                          : `${item.nozzleOtherLayers}°C/${item.bedOtherLayers}°C · F${item.flowRatio} · PA${item.pressureAdvance} · MVS ${item.maxVolumetricSpeed}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          <p className="text-[11px] text-[#6f7e94] leading-snug pt-1">
            Każdy dodany szablon zawiera notatkę: „Wartość startowa – do dokładnej kalibracji”.
          </p>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 sm:px-6 py-3.5 border-t border-[#232d3f] bg-[#111620]">
          <span className="text-xs font-mono tabular-nums text-[#9aa6b8]">
            Nowych do dodania: <span className="text-amber-300 font-semibold">{toAddCount}</span> /{' '}
            {STARTER_PACK_TEMPLATES.length}
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium rounded-md border border-[#313f57] text-[#c5d0df] hover:bg-[#171e2b] transition-colors cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="button"
              disabled={toAddCount === 0}
              onClick={() => {
                onConfirm();
                onClose();
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                toAddCount === 0
                  ? 'bg-[#232d3f] text-[#6f7e94] cursor-not-allowed'
                  : 'bg-amber-500 text-[#0b0e14] hover:bg-amber-400'
              }`}
            >
              <PackagePlus className="w-3.5 h-3.5" />
              {toAddCount === 0 ? 'Wszystkie już w bazie' : `Dodaj ${toAddCount} szablonów`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
