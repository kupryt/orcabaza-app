import React, { useState } from 'react';

type PaState = 'low' | 'ideal' | 'high';

interface PressureAdvanceCornerSvgProps {
  currentPa?: number | string;
  material?: string;
  initialFocus?: PaState;
}

const PA_STATES: {
  id: PaState;
  title: string;
  subtitle: string;
  accent: string;
  textClass: string;
  borderActive: string;
  advice: string;
}[] = [
  {
    id: 'low',
    title: 'Za niskie PA',
    subtitle: 'Zaokrąglony, bułowaty róg',
    accent: '#f59e0b',
    textClass: 'text-amber-300',
    borderActive: 'border-amber-500/70 bg-amber-500/10',
    advice:
      'Zwiększ Pressure Advance o +0.005 do +0.010 w profilu filamentu lub w konsoli Klippera (SET_PRESSURE_ADVANCE).',
  },
  {
    id: 'ideal',
    title: 'Idealne PA',
    subtitle: 'Ostry kąt 90°',
    accent: '#10b981',
    textClass: 'text-emerald-400',
    borderActive: 'border-emerald-500/70 bg-emerald-500/10',
    advice:
      'Ciśnienie w dyszy jest idealnie zsynchronizowane z wyhamowaniem stołu. Zapisz wynik w historii kalibracji szpuli.',
  },
  {
    id: 'high',
    title: 'Za wysokie PA',
    subtitle: 'Przerwa / dziura przed rogiem',
    accent: '#f43f5e',
    textClass: 'text-rose-400',
    borderActive: 'border-rose-500/70 bg-rose-500/10',
    advice:
      'Zmniejsz Pressure Advance o -0.005 do -0.012 — zbyt agresywne cofanie ciśnienia opróżnia dyszę tuż przed narożnikiem.',
  },
];

export function PressureAdvanceCornerSvg({
  currentPa,
  material,
  initialFocus = 'ideal',
}: PressureAdvanceCornerSvgProps) {
  const [selected, setSelected] = useState<PaState>(initialFocus);
  const activeItem = PA_STATES.find((s) => s.id === selected) || PA_STATES[1];

  return (
    <div className="rounded-lg border border-[#232d3f] bg-[#0e131c] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-semibold text-[#eef2f6]">
            Szew i Pressure Advance — widok rogu 90° z góry
          </h4>
          <p className="text-[11px] text-[#6f7e94]">
            Kliknij stan, aby porównać z wydrukiem testowym i zobaczyć korektę.
          </p>
        </div>
        {(currentPa !== undefined && currentPa !== '') && (
          <div className="text-[11px] font-mono tabular-nums text-[#c5d0df]">
            {material ? `${material} · ` : ''}aktualne PA: <span className="text-amber-300 font-semibold">{String(currentPa)}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {PA_STATES.map((item) => {
          const isSelected = item.id === selected;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item.id)}
              className={`text-left rounded-md border p-2.5 transition-colors cursor-pointer ${
                isSelected
                  ? item.borderActive
                  : 'border-[#232d3f] bg-[#111620] hover:border-[#313f57]'
              }`}
            >
              <svg
                viewBox="0 0 120 84"
                className="w-full h-auto block select-none mb-2"
                role="img"
                aria-label={`${item.title}: ${item.subtitle}`}
              >
                {/* Ideal 90° blueprint outline */}
                <path
                  d="M 22 26 L 82 26 L 82 72"
                  fill="none"
                  stroke="#3b4a63"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
                {/* Little right-angle symbol */}
                <path
                  d="M 70 26 L 70 38 L 82 38"
                  fill="none"
                  stroke="#2c374c"
                  strokeWidth="1"
                />

                {item.id === 'low' && (
                  <g>
                    {/* Bulging rounded corner bead */}
                    <path
                      d="M 22 26 L 66 26 Q 94 26 94 42 Q 94 52 82 54 L 82 72"
                      fill="none"
                      stroke={item.accent}
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.32"
                    />
                    <path
                      d="M 22 26 L 66 26 Q 94 26 94 42 Q 94 52 82 54 L 82 72"
                      fill="none"
                      stroke={item.accent}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                    {/* Bulge callout circle */}
                    <circle cx="88" cy="30" r="8" fill="none" stroke="#fbbf24" strokeWidth="1.1" strokeDasharray="2 2" />
                    <text x="22" y="15" fill="#9aa6b8" fontSize="8" fontFamily="JetBrains Mono, monospace">
                      → kierunek
                    </text>
                  </g>
                )}

                {item.id === 'ideal' && (
                  <g>
                    <path
                      d="M 22 26 L 82 26 L 82 72"
                      fill="none"
                      stroke={item.accent}
                      strokeWidth="10"
                      strokeLinecap="square"
                      strokeLinejoin="miter"
                      opacity="0.28"
                    />
                    <path
                      d="M 22 26 L 82 26 L 82 72"
                      fill="none"
                      stroke={item.accent}
                      strokeWidth="3.2"
                      strokeLinecap="square"
                      strokeLinejoin="miter"
                    />
                    <text x="88" y="21" fill="#6ee7b7" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
                      90°
                    </text>
                    <text x="22" y="15" fill="#9aa6b8" fontSize="8" fontFamily="JetBrains Mono, monospace">
                      → kierunek
                    </text>
                  </g>
                )}

                {item.id === 'high' && (
                  <g>
                    {/* Line stops short creating a gap before the corner */}
                    <path
                      d="M 22 26 L 64 26"
                      fill="none"
                      stroke={item.accent}
                      strokeWidth="10"
                      strokeLinecap="round"
                      opacity="0.28"
                    />
                    <path
                      d="M 22 26 L 64 26"
                      fill="none"
                      stroke={item.accent}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                    {/* Continuation after gap */}
                    <path
                      d="M 82 36 L 82 72"
                      fill="none"
                      stroke={item.accent}
                      strokeWidth="10"
                      strokeLinecap="round"
                      opacity="0.28"
                    />
                    <path
                      d="M 82 36 L 82 72"
                      fill="none"
                      stroke={item.accent}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                    {/* Gap marker */}
                    <circle cx="77" cy="27" r="9" fill="rgba(244,63,94,0.12)" stroke="#f43f5e" strokeWidth="1.2" strokeDasharray="2 2" />
                    <text x="88" y="21" fill="#fda4af" fontSize="8" fontFamily="JetBrains Mono, monospace">
                      luka!
                    </text>
                    <text x="22" y="15" fill="#9aa6b8" fontSize="8" fontFamily="JetBrains Mono, monospace">
                      → kierunek
                    </text>
                  </g>
                )}
              </svg>

              <div className={`text-xs font-semibold ${item.textClass}`}>{item.title}</div>
              <div className="text-[11px] text-[#9aa6b8] leading-snug mt-0.5">{item.subtitle}</div>
            </button>
          );
        })}
      </div>

      <div className="text-xs text-[#c5d0df] pt-2 border-t border-[#1d2636] leading-relaxed">
        <span className={`font-semibold ${activeItem.textClass}`}>{activeItem.title}:</span>{' '}
        {activeItem.advice}
      </div>
    </div>
  );
}
