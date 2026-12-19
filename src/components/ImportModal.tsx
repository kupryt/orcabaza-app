import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, Upload, X } from 'lucide-react';
import { OrcaDatabase } from '../types/orca';

interface ImportModalProps {
  pendingDb: OrcaDatabase;
  fileName: string;
  currentFilamentCount: number;
  currentProcessCount: number;
  matchingFilamentCount: number;
  matchingProcessCount: number;
  onReplace: () => void;
  onMerge: () => void;
  onClose: () => void;
}

export function ImportModal({
  pendingDb,
  fileName,
  currentFilamentCount,
  currentProcessCount,
  matchingFilamentCount,
  matchingProcessCount,
  onReplace,
  onMerge,
  onClose,
}: ImportModalProps) {
  const [confirmReplace, setConfirmReplace] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmReplace) {
          setConfirmReplace(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmReplace, onClose]);

  const hasCurrentProfiles = currentFilamentCount > 0 || currentProcessCount > 0;
  const hasDuplicates = matchingFilamentCount > 0 || matchingProcessCount > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={confirmReplace ? 'Potwierdzenie nadpisania bazy' : 'Import bazy JSON'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-lg border border-[#232d3f] bg-[#111620] shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#232d3f]">
          <div className="flex items-center gap-2.5 min-w-0">
            {confirmReplace ? (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <Upload className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <h2 className="text-base font-semibold text-[#eef2f6] truncate">
              {confirmReplace ? 'Potwierdź nadpisanie bazy' : 'Import JSON'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="p-1 text-[#9aa6b8] hover:text-[#eef2f6] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {confirmReplace ? (
          <>
            <div className="px-5 py-4 space-y-3 text-sm text-[#c5d0df]">
              <div className="rounded-md border border-rose-500/40 bg-rose-500/10 p-3 space-y-1.5">
                <p className="text-xs font-semibold text-rose-200">
                  Ta operacja nadpisze bieżącą bazę profili
                </p>
                <p className="text-xs text-rose-100/90 leading-relaxed">
                  Usuniesz i zastąpisz obecne dane:{' '}
                  <strong className="font-mono tabular-nums text-white">
                    {currentFilamentCount}
                  </strong>{' '}
                  filamentów oraz{' '}
                  <strong className="font-mono tabular-nums text-white">
                    {currentProcessCount}
                  </strong>{' '}
                  profili procesów.
                </p>
              </div>

              <p className="text-xs text-[#9aa6b8]">
                Plik źródłowy:{' '}
                <span className="font-mono text-[#c5d0df] break-all">{fileName}</span>
              </p>

              <p className="text-xs text-[#9aa6b8]">
                Nowa zawartość bazy:{' '}
                <strong className="font-mono tabular-nums text-[#eef2f6]">
                  {pendingDb.filaments.length}
                </strong>{' '}
                filamentów oraz{' '}
                <strong className="font-mono tabular-nums text-[#eef2f6]">
                  {pendingDb.processes.length}
                </strong>{' '}
                profili procesów.
              </p>

              {hasCurrentProfiles && (
                <p className="text-[11px] text-amber-300/90">
                  Wskazówka: jeśli nie masz aktualnej kopii, najpierw użyj przycisku „Eksport JSON”.
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-2 px-5 py-3.5 border-t border-[#232d3f] bg-[#0e131c]">
              <button
                type="button"
                onClick={() => setConfirmReplace(false)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#313f57] text-[#c5d0df] hover:bg-[#171e2b] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Wróć</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2 text-xs font-medium rounded-md border border-[#313f57] text-[#9aa6b8] hover:bg-[#171e2b] hover:text-[#eef2f6] cursor-pointer"
              >
                Anuluj
              </button>
              <button
                type="button"
                onClick={onReplace}
                className="px-3.5 py-2 text-xs font-semibold rounded-md bg-rose-500 text-white hover:bg-rose-400 cursor-pointer"
              >
                Potwierdź nadpisanie
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="px-5 py-4 space-y-3 text-sm text-[#c5d0df]">
              <p className="text-xs text-[#9aa6b8] font-mono truncate" title={fileName}>
                {fileName}
              </p>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-md border border-[#232d3f] bg-[#0e131c] p-2.5">
                  <div className="text-[#6f7e94] mb-1">Obecnie w bazie</div>
                  <div className="font-mono tabular-nums text-[#eef2f6]">
                    {currentFilamentCount} fil. / {currentProcessCount} proc.
                  </div>
                </div>
                <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-2.5">
                  <div className="text-amber-300/80 mb-1">W pliku JSON</div>
                  <div className="font-mono tabular-nums text-[#eef2f6]">
                    {pendingDb.filaments.length} fil. / {pendingDb.processes.length} proc.
                  </div>
                </div>
              </div>

              {hasDuplicates && (
                <div className="flex items-start gap-2 rounded-md border border-amber-500/35 bg-amber-500/10 p-2.5 text-xs text-amber-200">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    Wykryto pasujące nazwy lub ID:{' '}
                    <strong className="font-mono tabular-nums text-amber-100">
                      {matchingFilamentCount}
                    </strong>{' '}
                    filamentów i{' '}
                    <strong className="font-mono tabular-nums text-amber-100">
                      {matchingProcessCount}
                    </strong>{' '}
                    procesów. Tryb „Połącz” doda je jako osobne wpisy bez nadpisywania obecnych.
                  </span>
                </div>
              )}

              <p className="text-xs text-[#9aa6b8] leading-relaxed">
                Wybierz, czy chcesz bezpiecznie połączyć dane z pliku z bieżącą bazą, czy przejść
                do nadpisania wszystkich profili.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-2 px-5 py-3.5 border-t border-[#232d3f] bg-[#0e131c]">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2 text-xs font-medium rounded-md border border-[#313f57] text-[#c5d0df] hover:bg-[#171e2b] cursor-pointer"
              >
                Anuluj
              </button>
              <button
                type="button"
                onClick={onMerge}
                className="px-3.5 py-2 text-xs font-medium rounded-md border border-amber-500/50 text-amber-300 hover:bg-amber-500/10 cursor-pointer"
              >
                Połącz z obecną
              </button>
              <button
                type="button"
                onClick={() => setConfirmReplace(true)}
                className="px-3.5 py-2 text-xs font-semibold rounded-md bg-amber-500 text-[#0b0e14] hover:bg-amber-400 cursor-pointer"
              >
                Zastąp całą bazę
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
