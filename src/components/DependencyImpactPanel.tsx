import React from 'react';
import {
  ArrowRight,
  Lock,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { DependencyImpact } from '../data/dependencies';

interface DependencyImpactPanelProps {
  impact: DependencyImpact;
  onApplySuggestions: () => void;
  onFocusField: (key: string) => void;
  onDismiss: () => void;
}

export function DependencyImpactPanel({
  impact,
  onApplySuggestions,
  onFocusField,
  onDismiss,
}: DependencyImpactPanelProps) {
  const hasSuggestions = impact.suggestedChanges.length > 0;

  return (
    <div
      role="region"
      aria-label="Wpływ na inne parametry"
      className="border-b border-[#2a3549] bg-[#131926] px-5 sm:px-6 py-4 space-y-4"
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-baseline flex-wrap gap-x-2.5 gap-y-1">
            <h3 className="text-sm font-semibold text-amber-300">
              Wpływ na inne parametry
            </h3>
            <span className="text-xs text-[#9aa6b8] truncate">
              {impact.sourceLabel}:
            </span>
            <span className="text-xs font-mono tabular-nums text-[#6f7e94]">
              {impact.prevFormatted}
            </span>
            <ArrowRight className="w-3 h-3 text-[#6f7e94] inline self-center shrink-0" />
            <span className="text-xs font-mono tabular-nums font-medium text-[#eef2f6]">
              {impact.nextFormatted}
            </span>
          </div>
          <p className="text-xs text-[#c5d0df] mt-1 leading-relaxed">
            {impact.summary}
          </p>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Zamknij panel zależności"
          className="p-1.5 rounded-md text-[#6f7e94] hover:text-[#eef2f6] hover:bg-[#1c2433] transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Three Impact Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-3 border-t border-[#232d3f]">
        {/* Automatycznie wymusza / blokuje */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#eef2f6]">
            <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            Automatycznie wymusza / blokuje
          </div>
          <ul className="space-y-1.5">
            {impact.autoEnforces.map((item, idx) => (
              <li key={idx} className="text-xs leading-relaxed text-[#9aa6b8]">
                {item.key ? (
                  <button
                    type="button"
                    onClick={() => onFocusField(item.key!)}
                    className="font-medium text-[#c5d0df] hover:text-amber-300 underline decoration-[#313f57] underline-offset-2 cursor-pointer text-left"
                  >
                    {item.label}
                  </button>
                ) : (
                  <span className="font-medium text-[#c5d0df]">{item.label}</span>
                )}
                <span> — {item.detail}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Wymaga ręcznej korekty */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#eef2f6]">
            <Wrench className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            Wymaga ręcznej korekty
          </div>
          <ul className="space-y-1.5">
            {impact.manualAdjustments.map((item, idx) => (
              <li key={idx} className="text-xs leading-relaxed text-[#9aa6b8]">
                {item.key ? (
                  <button
                    type="button"
                    onClick={() => onFocusField(item.key!)}
                    className="font-medium text-[#c5d0df] hover:text-amber-300 underline decoration-[#313f57] underline-offset-2 cursor-pointer text-left"
                  >
                    {item.label}
                  </button>
                ) : (
                  <span className="font-medium text-[#c5d0df]">{item.label}</span>
                )}
                <span> — {item.detail}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Efekt uboczny */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#eef2f6]">
            <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            Efekt uboczny
          </div>
          <div className="space-y-1.5 text-xs leading-relaxed">
            <p className="text-[#c5d0df]">
              <span className="text-emerald-400 font-medium">Zyskujesz: </span>
              {impact.sideEffects.gain}
            </p>
            <p className="text-[#9aa6b8]">
              <span className="text-rose-400 font-medium">Tracisz: </span>
              {impact.sideEffects.tradeOff}
            </p>
          </div>
        </div>
      </div>

      {/* Suggested Changes Action Row */}
      {hasSuggestions && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#232d3f]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9aa6b8]">
            <span className="text-[#6f7e94]">Sugerowane:</span>
            {impact.suggestedChanges.map((change) => (
              <button
                key={change.key}
                type="button"
                onClick={() => onFocusField(change.key)}
                className="font-mono tabular-nums text-[#c5d0df] hover:text-amber-300 transition-colors cursor-pointer"
              >
                <span className="font-sans">{change.label}:</span>{' '}
                <strong className="text-amber-300">{change.formattedValue}</strong>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onApplySuggestions}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-md bg-amber-500 text-[#0b0e14] text-xs font-semibold hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Zastosuj sugerowane zmiany ({impact.suggestedChanges.length})
          </button>
        </div>
      )}
    </div>
  );
}
