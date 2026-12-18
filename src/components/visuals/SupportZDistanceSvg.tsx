import React from 'react';

interface SupportZDistanceSvgProps {
  topZDistance: number;
  layerHeight: number;
  material?: string;
}

export function SupportZDistanceSvg({
  topZDistance,
  layerHeight,
  material,
}: SupportZDistanceSvgProps) {
  const safeLH = Math.max(0.06, Math.min(0.4, Number.isFinite(layerHeight) ? layerHeight : 0.2));
  const safeZ = Math.max(0, Math.min(0.6, Number.isFinite(topZDistance) ? topZDistance : 0.2));

  // Thresholds scaled to layer height (at 0.2 mm: <0.16 mm welds, >0.28 mm sags)
  const lowThreshold = safeLH * 0.8;
  const highThreshold = safeLH * 1.4;
  const isTooClose = safeZ < lowThreshold - 0.001;
  const isTooFar = safeZ > highThreshold + 0.001;

  const status = isTooClose
    ? {
        label: 'Wtopi się w model',
        color: '#f43f5e',
        textClass: 'text-rose-400',
        fill: 'rgba(244, 63, 94, 0.22)',
        tip: `Za mały odstęp (< ${lowThreshold.toFixed(2)} mm przy warstwie ${safeLH.toFixed(2)} mm). Podpora zespawa się z modelem i będzie trudna do oderwania.`,
      }
    : isTooFar
      ? {
          label: 'Zwisające nitki',
          color: '#f59e0b',
          textClass: 'text-amber-300',
          fill: 'rgba(245, 158, 11, 0.18)',
          tip: `Za duży odstęp (> ${highThreshold.toFixed(2)} mm przy warstwie ${safeLH.toFixed(2)} mm). Pierwsza warstwa modelu nie ma podparcia i opada łukami w dół.`,
        }
      : {
          label: 'Optymalna przerwa',
          color: '#10b981',
          textClass: 'text-emerald-400',
          fill: 'rgba(16, 185, 129, 0.2)',
          tip: material
            ? `Bezpieczna szczelina dla ${material} — gładka powierzchnia nad podporą i czyste odrywanie.`
            : 'Bezpieczna szczelina — zachowany balans między jakością spodu a łatwym oderwaniem podpory.',
        };

  // Visual geometry
  const supportTopY = 98;
  const supportH = 28;
  const layerPx = 28;

  // Map Z distance (0..0.5 mm) to visual pixel gap (0..44 px)
  const gapPx = isTooClose ? Math.max(0, Math.min(8, (safeZ / Math.max(0.01, lowThreshold)) * 7)) : Math.min(44, Math.max(10, (safeZ / 0.36) * 34));
  const modelBottomY = isTooClose ? supportTopY + 3 : supportTopY - gapPx;
  const modelTopY = modelBottomY - layerPx;

  // Build model layer path (flat when OK, fused dip when too close, sagging waves when too far)
  const startX = 48;
  const endX = 276;
  const sag = isTooFar ? Math.min(18, 8 + ((safeZ - highThreshold) / 0.2) * 12) : 0;

  const modelPath = isTooFar
    ? [
        `M ${startX} ${modelTopY + 5}`,
        `L ${endX} ${modelTopY + 5}`,
        `L ${endX} ${modelBottomY}`,
        `Q ${endX - 38} ${modelBottomY + sag} ${endX - 76} ${modelBottomY}`,
        `Q ${endX - 114} ${modelBottomY + sag} ${endX - 152} ${modelBottomY}`,
        `Q ${startX + 38} ${modelBottomY + sag} ${startX} ${modelBottomY}`,
        'Z',
      ].join(' ')
    : `M ${startX} ${modelTopY} L ${endX} ${modelTopY} L ${endX} ${modelBottomY} L ${startX} ${modelBottomY} Z`;

  return (
    <div className="rounded-lg border border-[#232d3f] bg-[#0e131c] p-3.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#c5d0df]">
          Dystans Z podpór (widok boczny)
        </span>
        <span className={`text-[11px] font-medium ${status.textClass}`}>
          {status.label}
        </span>
      </div>

      <svg
        viewBox="0 0 380 144"
        className="w-full h-auto block select-none"
        role="img"
        aria-label={`Dystans Z podpór ${safeZ.toFixed(2)} mm — ${status.label}`}
      >
        {/* Model overhang layer */}
        <path
          d={modelPath}
          fill={status.fill}
          stroke={status.color}
          strokeWidth="1.6"
        />
        <text
          x={startX + 10}
          y={modelTopY + 17}
          fill="#eef2f6"
          fontSize="10"
          fontFamily="Manrope, sans-serif"
          fontWeight="600"
        >
          1. warstwa modelu
        </text>

        {/* Air gap highlight band */}
        {!isTooClose && (
          <rect
            x={startX}
            y={modelBottomY + 1}
            width={endX - startX}
            height={Math.max(0, supportTopY - modelBottomY - 2)}
            fill="rgba(148, 163, 184, 0.05)"
            stroke="none"
          />
        )}

        {/* Welded fusion glow when too close */}
        {isTooClose && (
          <g>
            <line
              x1={startX + 2}
              y1={supportTopY + 1}
              x2={endX - 2}
              y2={supportTopY + 1}
              stroke="#f43f5e"
              strokeWidth="4"
              opacity="0.7"
            />
            {[74, 112, 150, 188, 226, 256].map((wx) => (
              <path
                key={wx}
                d={`M ${wx - 6} ${supportTopY - 2} Q ${wx} ${supportTopY + 6} ${wx + 6} ${supportTopY - 2}`}
                fill="none"
                stroke="#fb7185"
                strokeWidth="1.6"
              />
            ))}
          </g>
        )}

        {/* Support top interface layer */}
        <rect
          x={startX}
          y={supportTopY}
          width={endX - startX}
          height={supportH}
          rx="2"
          fill="#171e2b"
          stroke="#475569"
          strokeWidth="1.3"
        />
        {/* Subtle hatch ribs for support interface */}
        {[72, 96, 120, 144, 168, 192, 216, 240, 264].map((hx) => (
          <line
            key={hx}
            x1={hx}
            y1={supportTopY + 2}
            x2={hx - 8}
            y2={supportTopY + supportH - 2}
            stroke="#2a3549"
            strokeWidth="1.4"
          />
        ))}
        <text
          x={startX + 10}
          y={supportTopY + 18}
          fill="#9aa6b8"
          fontSize="10"
          fontFamily="Manrope, sans-serif"
        >
          Górna warstwa podpory (interface)
        </text>

        {/* Dimension caliper on the right */}
        <line
          x1={endX + 16}
          y1={Math.min(modelBottomY, supportTopY)}
          x2={endX + 16}
          y2={supportTopY}
          stroke={status.color}
          strokeWidth="1.3"
        />
        <line
          x1={endX + 10}
          y1={modelBottomY}
          x2={endX + 22}
          y2={modelBottomY}
          stroke={status.color}
          strokeWidth="1.2"
        />
        <line
          x1={endX + 10}
          y1={supportTopY}
          x2={endX + 22}
          y2={supportTopY}
          stroke={status.color}
          strokeWidth="1.2"
        />
        <text
          x={endX + 28}
          y={(modelBottomY + supportTopY) / 2 + 3.5}
          fill={status.color}
          fontSize="11"
          fontWeight="600"
          fontFamily="JetBrains Mono, monospace"
        >
          {safeZ.toFixed(2)} mm
        </text>
        <text
          x={endX + 28}
          y={(modelBottomY + supportTopY) / 2 + 16}
          fill="#6f7e94"
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
        >
          ({(safeZ / safeLH).toFixed(2)}× warstwy)
        </text>
      </svg>

      <p className="text-[11px] text-[#9aa6b8] leading-snug">{status.tip}</p>
    </div>
  );
}
