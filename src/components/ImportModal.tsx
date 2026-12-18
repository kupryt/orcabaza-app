import React from 'react';
import { Upload, X } from 'lucide-react';
import { OrcaDatabase } from '../types/orca';

interface ImportModalProps {
  pendingDb: OrcaDatabase;
  fileName: string;
  onReplace: () => void;
  onMerge: () => void;
  onClose: () => void;
}

export function ImportModal({
  pendingDb,
  fileName,
  onReplace,
  onMerge,
  onClose,
}: ImportModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Import bazy JSON"
    >
      <div className="w-full max-w-md rounded-lg border border-[#232d3f] bg-[#111620] shadow-2xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#232d3f]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Upload className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="text-base font-semibold text-[#eef2f6] truncate">
              Import bazy JSON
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

        <div className="px-5 py-4 space-y-3 text-sm text-[#c5d0df]">
          <p className="text-xs text-[#9aa6b8] font-mono truncate">{fileName}</p>
          <p>
            Znaleziono w pliku:{' '}
            <strong className="font-mono tabular-nums text-[#eef2f6]">
              {pendingDb.filaments.length}
            </strong>{' '}
            filamentów oraz{' '}
            <strong className="font-mono tabular-nums text-[#eef2f6]">
              {pendingDb.processes.length}
            </strong>{' '}
            profili procesów.
          </p>
          <p className="text-xs text-[#9aa6b8]">
            Wybierz, czy chcesz połączyć te dane z bieżącą bazą, czy całkowicie ją zastąpić.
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
            onClick={onReplace}
            className="px-3.5 py-2 text-xs font-semibold rounded-md bg-amber-500 text-[#0b0e14] hover:bg-amber-400 cursor-pointer"
          >
            Zastąp całą bazę
          </button>
        </div>
      </div>
    </div>
  );
}
