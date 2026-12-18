import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Terminal, X } from 'lucide-react';
import { FilamentProfile } from '../types/orca';
import { copyTextSafely } from '../utils/orcaPreset';

interface KlipperCommandsModalProps {
  filament: FilamentProfile;
  onClose: () => void;
  onNotify: (text: string, tone?: 'ok' | 'error') => void;
}

interface KlipperCommandItem {
  id: string;
  label: string;
  command: string;
  hint: string;
}

export function KlipperCommandsModal({
  filament,
  onClose,
  onNotify,
}: KlipperCommandsModalProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const commands = useMemo<KlipperCommandItem[]>(() => {
    const v = filament.values;
    const pa = Number(v.pressureAdvance ?? 0.04);
    const paStr = Number.isFinite(pa) ? pa.toString() : '0.04';

    const retrLen = Number(v.retractionLength ?? 0.8);
    const retrLenStr = Number.isFinite(retrLen) ? retrLen.toString() : '0.8';
    const retrSpeed = Number(v.retractionSpeed ?? 40);
    const retrSpeedStr = Number.isFinite(retrSpeed) ? Math.round(retrSpeed).toString() : '40';

    const flow = Number(v.flowRatio ?? 0.98);
    const flowPct = Number.isFinite(flow) ? Math.round(flow * 100) : 100;

    const nozzleRaw = v.nozzleOtherLayers ?? v.nozzleFirstLayer ?? 205;
    const nozzleTemp = Number.isFinite(Number(nozzleRaw)) ? Math.round(Number(nozzleRaw)) : 205;

    const bedRaw = v.bedOtherLayers ?? v.bedFirstLayer ?? 60;
    const bedTemp = Number.isFinite(Number(bedRaw)) ? Math.round(Number(bedRaw)) : 60;

    return [
      {
        id: 'pa',
        label: 'Pressure Advance',
        command: `SET_PRESSURE_ADVANCE ADVANCE=${paStr}`,
        hint: 'Ustawia kalibrację narożników w Klipperze (bez zapisu do config).',
      },
      {
        id: 'retract',
        label: 'Retrakcja (firmware)',
        command: `SET_RETRACTION RETRACT_LENGTH=${retrLenStr} RETRACT_SPEED=${retrSpeedStr}`,
        hint: 'Wymaga włączonego [firmware_retraction] w printer.cfg.',
      },
      {
        id: 'flow',
        label: 'Przepływ (Flow)',
        command: `M221 S${flowPct}`,
        hint: `Flow Ratio ${Number.isFinite(flow) ? flow : '—'} → ${flowPct}%`,
      },
      {
        id: 'nozzle',
        label: 'Temperatura dyszy',
        command: `M104 S${nozzleTemp}`,
        hint: 'Ustawia temperaturę hotendu bez czekania (kolejne warstwy).',
      },
      {
        id: 'bed',
        label: 'Temperatura stołu',
        command: `M140 S${bedTemp}`,
        hint: 'Ustawia temperaturę stołu roboczego bez czekania (kolejne warstwy).',
      },
    ];
  }, [filament.values]);

  const fullBlock = useMemo(
    () => commands.map((c) => c.command).join('\n'),
    [commands]
  );

  const handleCopy = async (id: string, text: string, successMessage: string) => {
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedId(id);
      onNotify(successMessage);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } else {
      onNotify('Nie udało się skopiować do schowka', 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Komendy Klipper dla Mainsail / Fluidd"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] rounded-lg border border-[#232d3f] bg-[#111620] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[#232d3f]">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-amber-400 shrink-0" />
              <h2 className="text-base sm:text-lg font-semibold text-[#eef2f6] truncate">
                Komendy Klipper (Mainsail / Fluidd)
              </h2>
            </div>
            <p className="text-xs text-[#9aa6b8] mt-0.5 truncate">
              {String(filament.values.name || 'Filament')} · {String(filament.values.material || 'PLA')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij okno komend Klipper"
            className="p-1.5 rounded-md text-[#9aa6b8] hover:text-[#eef2f6] hover:bg-[#171e2b] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Individual Commands List */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 bg-[#0e131c] space-y-2.5">
          {commands.map((item) => {
            const isCopied = copiedId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-md border border-[#232d3f] bg-[#111620] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-[11px] font-medium text-[#9aa6b8]">
                    {item.label}
                  </div>
                  <code className="block font-mono text-xs sm:text-[13px] text-amber-300 break-all select-all">
                    {item.command}
                  </code>
                  <div className="text-[11px] text-[#6f7e94] leading-snug">
                    {item.hint}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(item.id, item.command, `Skopiowano: ${item.label}`)
                  }
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#313f57] bg-[#171e2b] text-[#c5d0df] hover:border-amber-500/50 hover:text-[#eef2f6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {isCopied ? 'Skopiowano' : 'Kopiuj'}
                </button>
              </div>
            );
          })}
        </div>

        {/* Footer with Copy All */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 sm:px-6 py-3.5 border-t border-[#232d3f] bg-[#111620]">
          <span className="text-[11px] text-[#6f7e94]">
            Wklej bezpośrednio do konsoli G-code w Mainsail / Fluidd.
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium rounded-md border border-[#313f57] text-[#c5d0df] hover:bg-[#171e2b] transition-colors cursor-pointer"
            >
              Zamknij
            </button>
            <button
              type="button"
              onClick={() =>
                handleCopy('all', fullBlock, 'Skopiowano wszystkie komendy Klipper')
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-amber-500 text-[#0b0e14] hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedId === 'all' ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedId === 'all' ? 'Skopiowano wszystko' : 'Kopiuj wszystko'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
