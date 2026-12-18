import React, { useMemo, useState } from 'react';
import { Check, Copy, FileText, Printer, Tag, X } from 'lucide-react';
import { FilamentProfile, HardwareSettings } from '../types/orca';
import { copyTextSafely } from '../utils/orcaPreset';
import { QrCodeSvg } from './QrCodeSvg';

interface SummaryModalProps {
  title: string;
  subtitle: string;
  summaryText: string;
  filament?: FilamentProfile;
  settings?: HardwareSettings;
  onClose: () => void;
  onCopied: () => void;
}

export function SummaryModal({
  title,
  subtitle,
  summaryText,
  filament,
  settings,
  onClose,
  onCopied,
}: SummaryModalProps) {
  const [viewMode, setViewMode] = useState<'label' | 'text'>(filament ? 'label' : 'text');
  const [copied, setCopied] = useState(false);

  const labelData = useMemo(() => {
    if (!filament) return null;
    const v = filament.values;
    const name = String(v.name || 'Filament');
    const brand = String(v.brand || '—');
    const material = String(v.material || '—');
    const colorName = String(v.colorName || '—');
    const colorHex = /^#[0-9a-fA-F]{6}$/.test(String(v.colorHex))
      ? String(v.colorHex)
      : '#64748b';
    const nozzleFirst = String(v.nozzleFirstLayer ?? '—');
    const nozzleOther = String(v.nozzleOtherLayers ?? '—');
    const bedFirst = String(v.bedFirstLayer ?? '—');
    const bedOther = String(v.bedOtherLayers ?? '—');
    const ambientOffset = String(
      v.ambientTempOffset ||
        `${settings?.ambientLocation || 'Garaż'} ${settings?.ambientTempC ?? 13}°C`
    );
    const flow = String(v.flowRatio ?? '—');
    const pa = String(v.pressureAdvance ?? '—');
    const retrLen = String(v.retractionLength ?? '—');
    const retrSpeed = String(v.retractionSpeed ?? '—');
    const mvs = String(v.maxVolumetricSpeed ?? '—');
    const lastDried = String(v.lastDriedDate || 'brak daty');

    const qrText = [
      `${name}`,
      `${brand} | ${material} | ${colorName}`,
      `Dysza: ${nozzleFirst}/${nozzleOther} C`,
      `Stol: ${bedFirst}/${bedOther} C`,
      `Otoczenie: ${ambientOffset}`,
      `Flow: ${flow} | PA: ${pa}`,
      `Retrakcja: ${retrLen} mm @ ${retrSpeed} mm/s`,
      `MVS: ${mvs} mm3/s`,
      `Suszenie: ${lastDried}`,
    ].join('\n');

    return {
      name,
      brand,
      material,
      colorName,
      colorHex,
      nozzleFirst,
      nozzleOther,
      bedFirst,
      bedOther,
      ambientOffset,
      flow,
      pa,
      retrLen,
      retrSpeed,
      mvs,
      lastDried,
      qrText,
    };
  }, [filament, settings]);

  const handleCopy = async () => {
    const content = viewMode === 'label' && labelData ? labelData.qrText : summaryText;
    const ok = await copyTextSafely(content);
    if (ok) {
      setCopied(true);
      onCopied();
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className="print-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Podsumowanie profilu i etykieta do druku"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="print-sheet w-full max-w-3xl max-h-[92vh] rounded-lg border border-[#232d3f] bg-[#111620] shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header (hidden in print) */}
        <div className="no-print flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[#232d3f]">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#eef2f6] truncate">{title}</h2>
            <p className="text-xs text-[#9aa6b8] mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij podsumowanie"
            className="p-1.5 rounded-md text-[#9aa6b8] hover:text-[#eef2f6] hover:bg-[#171e2b] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* View Mode Switcher for Filament (hidden in print) */}
        {labelData && (
          <div className="no-print flex items-center gap-1 px-5 sm:px-6 py-2.5 border-b border-[#232d3f] bg-[#141a25]">
            <button
              type="button"
              onClick={() => setViewMode('label')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                viewMode === 'label'
                  ? 'bg-amber-500 text-[#0b0e14] font-semibold'
                  : 'text-[#9aa6b8] hover:text-[#eef2f6] hover:bg-[#171e2b]'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              Etykieta na pudełko (z QR)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('text')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                viewMode === 'text'
                  ? 'bg-amber-500 text-[#0b0e14] font-semibold'
                  : 'text-[#9aa6b8] hover:text-[#eef2f6] hover:bg-[#171e2b]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Podsumowanie tekstowe
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 bg-[#0e131c]">
          {viewMode === 'label' && labelData ? (
            <div className="flex flex-col items-center gap-3">
              {/* Printable Workshop Sticker Card (~105mm wide) */}
              <div className="print-label-card w-full max-w-[440px] rounded-md border-2 border-slate-900 bg-white text-slate-900 p-4 shadow-lg font-sans">
                {/* Top Identity Row */}
                <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-slate-900">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                      {labelData.brand} · {labelData.material}
                    </div>
                    <h3 className="text-base font-bold leading-tight text-slate-950 mt-0.5 break-words">
                      {labelData.name}
                    </h3>
                    <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-700">
                      <span
                        className="print-keep-bg inline-block w-3 h-3 rounded-sm border border-slate-900/60 shrink-0"
                        style={{ backgroundColor: labelData.colorHex }}
                      />
                      <span className="truncate font-medium">{labelData.colorName}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[9px] font-mono text-slate-500 uppercase">
                      OrcaBaza
                    </div>
                    <div className="text-[10px] font-mono font-semibold text-slate-800 mt-0.5">
                      {settings?.nozzleDiameter ?? 0.4} mm
                    </div>
                  </div>
                </div>

                {/* Middle Grid + QR Code */}
                <div className="grid grid-cols-[1fr_auto] gap-3 pt-2.5 items-start">
                  <div className="space-y-2.5 min-w-0">
                    {/* Temperatures */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="border border-slate-300 rounded px-2 py-1.5">
                        <div className="text-[9px] uppercase tracking-wide text-slate-500">
                          Dysza (1./kol.)
                        </div>
                        <div className="text-xs font-mono font-bold tabular-nums text-slate-950">
                          {labelData.nozzleFirst} / {labelData.nozzleOther} °C
                        </div>
                      </div>
                      <div className="border border-slate-300 rounded px-2 py-1.5">
                        <div className="text-[9px] uppercase tracking-wide text-slate-500">
                          Stół (1./kol.)
                        </div>
                        <div className="text-xs font-mono font-bold tabular-nums text-slate-950">
                          {labelData.bedFirst} / {labelData.bedOther} °C
                        </div>
                      </div>
                    </div>

                    {/* Ambient garage note */}
                    <div className="text-[10px] leading-snug text-slate-700 border border-dashed border-slate-400 rounded px-2 py-1">
                      <span className="font-semibold text-slate-900">Garaż {settings?.ambientTempC ?? 13}°C:</span>{' '}
                      {labelData.ambientOffset}
                    </div>

                    {/* Calibration grid */}
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums">
                      <div className="flex justify-between gap-1 border-b border-slate-200 pb-0.5">
                        <span className="text-slate-500 font-sans">Flow</span>
                        <span className="font-bold text-slate-950">{labelData.flow}</span>
                      </div>
                      <div className="flex justify-between gap-1 border-b border-slate-200 pb-0.5">
                        <span className="text-slate-500 font-sans">PA</span>
                        <span className="font-bold text-slate-950">{labelData.pa}</span>
                      </div>
                      <div className="flex justify-between gap-1 border-b border-slate-200 pb-0.5">
                        <span className="text-slate-500 font-sans">Retr.</span>
                        <span className="font-bold text-slate-950">
                          {labelData.retrLen}mm@{labelData.retrSpeed}
                        </span>
                      </div>
                      <div className="flex justify-between gap-1 border-b border-slate-200 pb-0.5">
                        <span className="text-slate-500 font-sans">MVS</span>
                        <span className="font-bold text-slate-950">{labelData.mvs} mm³/s</span>
                      </div>
                    </div>
                  </div>

                  {/* Real QR SVG */}
                  <div className="flex flex-col items-center gap-1 shrink-0">
                    <div className="border border-slate-900 p-1 bg-white">
                      <QrCodeSvg value={labelData.qrText} size={96} />
                    </div>
                    <span className="text-[8.5px] font-mono text-slate-500 uppercase tracking-wide">
                      Skanuj profil
                    </span>
                  </div>
                </div>

                {/* Footer Drying Date */}
                <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-slate-900 text-[10px]">
                  <span className="text-slate-600">
                    Ostatnie suszenie:{' '}
                    <span className="font-mono font-bold text-slate-950">
                      {labelData.lastDried}
                    </span>
                  </span>
                  <span className="font-mono text-slate-500">
                    {settings?.printerName || 'Kobra 3 V2'}
                  </span>
                </div>
              </div>

              <p className="no-print text-[11px] text-[#6f7e94] text-center max-w-md">
                Format zoptymalizowany pod kompaktową etykietę (szer. ok. 105 mm). Kod QR jest generowany lokalnie w SVG i zawiera wszystkie kluczowe parametry szpuli.
              </p>
            </div>
          ) : (
            <div className="print-sheet-text">
              <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[#dbe3ee]">
                {summaryText}
              </pre>
            </div>
          )}
        </div>

        {/* Footer Actions (hidden in print) */}
        <div className="no-print flex flex-wrap items-center justify-end gap-2 px-5 sm:px-6 py-3.5 border-t border-[#232d3f] bg-[#111620]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium rounded-md border border-[#313f57] text-[#c5d0df] hover:bg-[#171e2b] transition-colors cursor-pointer"
          >
            Zamknij
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-[#313f57] text-[#eef2f6] hover:bg-[#171e2b] transition-colors cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copied ? 'Skopiowano' : viewMode === 'label' ? 'Kopiuj dane z QR' : 'Kopiuj tekst'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-amber-500 text-[#0b0e14] hover:bg-amber-400 transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Drukuj / Zapisz PDF
          </button>
        </div>
      </div>
    </div>
  );
}
