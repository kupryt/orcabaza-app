import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { FilamentProfile, ProcessProfile, SearchResultItem } from '../types/orca';
import { searchAllParameters } from '../utils/search';

interface GlobalSearchBarProps {
  filaments: FilamentProfile[];
  processes: ProcessProfile[];
  onJumpToResult: (item: SearchResultItem) => void;
}

const SUGGESTED_QUERIES = ['obrys', 'prędkość', 'szew', 'PA', 'retrakcja', 'flow', 'nawis'];

export function GlobalSearchBar({
  filaments,
  processes,
  onJumpToResult,
}: GlobalSearchBarProps) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'all' | 'filament' | 'process'>('all');
  const [isOpen, setIsOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const results = useMemo(
    () => searchAllParameters(query, filaments, processes, scope),
    [query, filaments, processes, scope]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      } else if (e.key === '/' && !isEditing) {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      } else if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
        inputRef.current?.blur();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const showDropdown = isOpen && query.trim().length > 0;

  return (
    <div ref={containerRef} className="relative flex-1 max-w-2xl">
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-[#6f7e94] absolute left-3.5 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          placeholder="Szukaj parametru PL / EN (np. obrys, prędkość, szew, PA, retrakcja)..."
          aria-label="Globalna wyszukiwarka parametrów"
          className="w-full h-10 rounded-lg bg-[#171e2b] border border-[#232d3f] pl-10 pr-20 text-sm text-[#eef2f6] placeholder:text-[#6f7e94] transition-colors focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500/40"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label="Wyczyść wyszukiwanie"
            className="absolute right-2.5 p-1 text-[#9aa6b8] hover:text-[#eef2f6] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[11px] font-mono text-[#6f7e94] border border-[#2a3549] rounded absolute right-3 pointer-events-none">
            /
          </kbd>
        )}
      </div>

      {/* Quick suggestions when focused with empty query */}
      {isOpen && query.trim().length === 0 && (
        <div className="absolute left-0 right-0 top-12 z-40 rounded-lg border border-[#232d3f] bg-[#111620] shadow-2xl p-4">
          <p className="text-xs text-[#9aa6b8] mb-2.5">
            Szybkie wyszukiwanie z obsługą synonimów polsko-angielskich:
          </p>
          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUERIES.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => {
                  setQuery(term);
                  inputRef.current?.focus();
                }}
                className="px-2.5 py-1 text-xs font-medium rounded-md bg-[#171e2b] border border-[#232d3f] text-[#c5d0df] hover:border-amber-500/60 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Live tabular results dropdown */}
      {showDropdown && (
        <div className="absolute left-0 right-0 top-12 z-40 rounded-lg border border-[#232d3f] bg-[#111620] shadow-2xl overflow-hidden flex flex-col max-h-[70vh]">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[#232d3f] bg-[#0f141d]">
            <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#171e2b] border border-[#232d3f]">
              {(
                [
                  { id: 'all', label: 'Wszystkie' },
                  { id: 'filament', label: 'Filamenty' },
                  { id: 'process', label: 'Procesy' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScope(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    scope === tab.id
                      ? 'bg-amber-500 text-[#0b0e14]'
                      : 'text-[#9aa6b8] hover:text-[#eef2f6]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-xs font-mono tabular-nums text-[#9aa6b8] whitespace-nowrap shrink-0">
              {results.length}{' '}
              {results.length === 1
                ? 'wynik'
                : results.length >= 2 && results.length <= 4
                ? 'wyniki'
                : 'wyników'}
            </span>
          </div>

          {results.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm text-[#eef2f6] font-medium">
                Brak parametrów dla „{query}”
              </p>
              <p className="text-xs text-[#6f7e94] mt-1">
                Spróbuj fraz takich jak: obrys, wall loops, prędkość, PA, szew, retrakcja, gyroid.
              </p>
            </div>
          ) : (
            <div className="overflow-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#141a25] border-b border-[#232d3f] text-[11px] font-medium text-[#9aa6b8]">
                  <tr>
                    <th className="py-2 px-4">Parametr i reguła</th>
                    <th className="py-2 px-3 hidden sm:table-cell">Kategoria</th>
                    <th className="py-2 px-3 text-right">Wartość</th>
                    <th className="py-2 px-4">Profil</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1d2636] text-xs">
                  {results.slice(0, 80).map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => {
                        onJumpToResult(item);
                        setIsOpen(false);
                      }}
                      className="hover:bg-[#171e2b] transition-colors cursor-pointer group"
                    >
                      <td className="py-2.5 px-4 max-w-[280px]">
                        <div className="font-medium text-[#eef2f6] group-hover:text-amber-300 transition-colors">
                          {item.field.label}
                        </div>
                        <div className="text-[11px] text-[#6f7e94]">{item.field.enLabel}</div>
                        {item.relatedRule && (
                          <div className="text-[11px] text-amber-300/80 mt-0.5 leading-snug line-clamp-2">
                            Reguła: {item.relatedRule}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-[#9aa6b8] hidden sm:table-cell whitespace-nowrap">
                        {item.categoryLabel}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#eef2f6] whitespace-nowrap">
                        <span className="inline-block max-w-[140px] truncate align-bottom">
                          {item.formattedValue}
                        </span>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              {item.swatchColor && (
                                <span
                                  className="w-2.5 h-2.5 rounded-sm border border-white/15 shrink-0"
                                  style={{ backgroundColor: item.swatchColor }}
                                />
                              )}
                              <span className="text-[#c5d0df] truncate max-w-[180px]">
                                {item.profileName}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#6f7e94] truncate max-w-[200px]">
                              {item.scope === 'filament' ? 'Filament' : 'Proces'} · {item.profileMeta}
                            </div>
                          </div>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[#6f7e94] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {results.length > 80 && (
                <div className="px-4 py-2 text-center text-[11px] text-[#6f7e94] border-t border-[#232d3f] bg-[#0f141d]">
                  Pokazano 80 z {results.length} wyników — doprecyzuj frazę wyszukiwania.
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
