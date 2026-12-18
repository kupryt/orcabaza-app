import React from 'react';

interface LayerCrossSectionSvgProps {
  layerHeight: number;
  lineWidth: number;
  speed?: number;
  maxVolumetricSpeed?: number;
  title?: string;
}

export function LayerCrossSectionSvg({
  layerHeight,
  lineWidth,
  speed = 180,
  maxVolumetricSpeed = 16,
  title = 'Przekrój warstwy i linii (w skali)',
}: LayerCrossSectionSvgProps) {
  const safeLH = Math.max(0.06, Math.min(0.4, Number.isFinite(layerHeight) ? layerHeight : 0.2));
  const safeLW = Math.max(0.2, Math.min(1.0, Number.isFinite(lineWidth) ? lineWidth : 0.42));
  const safeSpeed = Math.max(1, Number.isFinite(speed) ? speed : 180);
  const safeLimit = Math.max(1, Number.isFinite(maxVolumetricSpeed) ? maxVolumetricSpeed : 16);

  const flowMm3s = safeLH * safeLW * safeSpeed;
  const ratio = flowMm3s / safeLimit;
  const clampedFillPct = Math.min(100, Math.max(6, ratio * 100));
  const aspectRatio = safeLW / safeLH;

  const status =
    ratio > 1
      ? {
          color: '#f43f5e',
          soft: 'rgba(244, 63, 94, 0.2)',
          textClass: 'text-rose-400',
          label: 'Niedolanie / cięcie prędkości',
          barColor: '#f43f5e',
          animClass: 'svg-flow-anim-fast',
        }
      : ratio >= 0.8
        ? {
            color: '#f59e0b',
            soft: 'rgba(245, 158, 11, 0.2)',
            textClass: 'text-amber-300',
            label: 'Blisko limitu MVS',
            barColor: '#f59e0b',
            animClass: 'svg-flow-anim',
          }
        : {
            color: '#10b981',
            soft: 'rgba(16, 185, 129, 0.2)',
            textClass: 'text-emerald-400',
            label: 'Przepływ OK',
            barColor: '#10b981',
            animClass: 'svg-flow-anim',
          };

  // SVG scaling: 1 mm = 220 px, clamped neatly inside viewBox 380x168
  const rawPxPerMm = 210;
  const scale = Math.min(rawPxPerMm, 210 / safeLW, 58 / safeLH);
  const beadW = Math.max(36, safeLW * scale);
  const beadH = Math.max(14, safeLH * scale);
  const cx = 178;
  const baselineY = 112;
  const topY = baselineY - beadH;
  const leftX = cx - beadW / 2;
  const r = Math.min(beadH / 2, beadW / 2.2);

  // Stadium / rounded-rect path representing real squished FDM bead cross-section
  const beadPath = [
    `M ${leftX + r} ${topY}`,
    `L ${leftX + beadW - r} ${topY}`,
    `A ${r} ${beadH / 2} 0 0 1 ${leftX + beadW - r} ${baselineY}`,
    `L ${leftX + r} ${baselineY}`,
    `A ${r} ${beadH / 2} 0 0 1 ${leftX + r} ${topY}`,
    'Z',
  ].join(' ');

  // Previous layer ghosted underneath for context
  const prevTopY = baselineY;
  const prevBottomY = Math.min(148, prevTopY + beadH * 0.85);
  const prevH = prevBottomY - prevTopY;
  const prevR = Math.min(prevH / 2, beadW / 2.2);
  const prevPath = [
    `M ${leftX + prevR} ${prevTopY}`,
    `L ${leftX + beadW - prevR} ${prevTopY}`,
    `A ${prevR} ${prevH / 2} 0 0 1 ${leftX + beadW - prevR} ${prevBottomY}`,
    `L ${leftX + prevR} ${prevBottomY}`,
    `A ${prevR} ${prevH / 2} 0 0 1 ${leftX + prevR} ${prevTopY}`,
    'Z',
  ].join(' ');

  // Subtle nozzle tip cone right above active bead
  const nozzleOrificeW = Math.max(18, Math.min(44, 0.4 * scale * 0.55));
  const fillWidth = Math.max(0, (beadW * clampedFillPct) / 100);
  const clipId = `bead-clip-${Math.round(safeLW * 100)}-${Math.round(safeLH * 100)}`;

  return (
    <div className="rounded-lg border border-[#232d3f] bg-[#0e131c] p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#c5d0df]">{title}</span>
        <span className={`text-[11px] font-mono tabular-nums font-medium ${status.textClass}`}>
          {status.label} ({Math.round(ratio * 100)}% MVS)
        </span>
      </div>

      <svg
        viewBox="0 0 380 156"
        className="w-full h-auto block select-none"
        role="img"
        aria-label={`Przekrój ścieżki filamentu ${safeLW.toFixed(2)} mm szerokości na ${safeLH.toFixed(2)} mm wysokości`}
      >
        <defs>
          <clipPath id={clipId}>
            <path d={beadPath} />
          </clipPath>
        </defs>

        {/* Subtle technical grid */}
        <line x1="16" y1={baselineY} x2="364" y2={baselineY} stroke="#1f293b" strokeWidth="1" strokeDasharray="3 4" />
        <line x1={cx} y1="16" x2={cx} y2="146" stroke="#1b2333" strokeWidth="1" strokeDasharray="2 4" />

        {/* Nozzle cone silhouette */}
        <path
          d={`M ${cx - 32} 10 L ${cx + 32} 10 L ${cx + nozzleOrificeW / 2} ${topY - 2} L ${cx - nozzleOrificeW / 2} ${topY - 2} Z`}
          fill="#171e2b"
          stroke="#3b4a63"
          strokeWidth="1.2"
        />
        <line
          x1={cx - nozzleOrificeW / 2}
          y1={topY - 2}
          x2={cx + nozzleOrificeW / 2}
          y2={topY - 2}
          stroke="#9aa6b8"
          strokeWidth="1.5"
        />
        <text
          x={cx + 38}
          y={Math.max(22, topY / 2 + 4)}
          fill="#6f7e94"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          Dysza 0.4
        </text>

        {/* Previous layer beneath */}
        <path d={prevPath} fill="#171e2b" stroke="#2c374c" strokeWidth="1" opacity="0.85" />
        <text
          x={leftX - 8}
          y={prevTopY + prevH / 2 + 3}
          textAnchor="end"
          fill="#6f7e94"
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
        >
          poprz.
        </text>

        {/* Active extruded bead background */}
        <path d={beadPath} fill="#141b27" stroke={status.color} strokeWidth="1.6" />

        {/* Animated flow fill clipped to the bead */}
        <g clipPath={`url(#${clipId})`}>
          <rect
            x={leftX}
            y={topY}
            width={fillWidth}
            height={beadH}
            fill={status.soft}
          />
          <line
            x1={leftX}
            y1={topY + beadH * 0.35}
            x2={leftX + fillWidth}
            y2={topY + beadH * 0.35}
            stroke={status.color}
            strokeWidth="2"
            strokeDasharray="10 4"
            opacity="0.7"
            className={status.animClass}
          />
          <line
            x1={leftX}
            y1={topY + beadH * 0.68}
            x2={leftX + fillWidth}
            y2={topY + beadH * 0.68}
            stroke={status.color}
            strokeWidth="2"
            strokeDasharray="8 6"
            opacity="0.55"
            className={status.animClass}
          />
        </g>

        {/* Bead crisp outline on top */}
        <path d={beadPath} fill="none" stroke={status.color} strokeWidth="1.6" />

        {/* Horizontal dimension line: Line Width */}
        <g>
          <line x1={leftX} y1={baselineY + 26} x2={leftX + beadW} y2={baselineY + 26} stroke="#9aa6b8" strokeWidth="1" />
          <line x1={leftX} y1={baselineY + 21} x2={leftX} y2={baselineY + 31} stroke="#9aa6b8" strokeWidth="1" />
          <line x1={leftX + beadW} y1={baselineY + 21} x2={leftX + beadW} y2={baselineY + 31} stroke="#9aa6b8" strokeWidth="1" />
          <rect x={cx - 46} y={baselineY + 18} width="92" height="16" rx="3" fill="#0e131c" />
          <text
            x={cx}
            y={baselineY + 29}
            textAnchor="middle"
            fill="#eef2f6"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            {safeLW.toFixed(2)} mm szer.
          </text>
        </g>

        {/* Vertical dimension line: Layer Height */}
        <g>
          <line x1={leftX + beadW + 16} y1={topY} x2={leftX + beadW + 16} y2={baselineY} stroke="#f59e0b" strokeWidth="1.1" />
          <line x1={leftX + beadW + 11} y1={topY} x2={leftX + beadW + 21} y2={topY} stroke="#f59e0b" strokeWidth="1.1" />
          <line x1={leftX + beadW + 11} y1={baselineY} x2={leftX + beadW + 21} y2={baselineY} stroke="#f59e0b" strokeWidth="1.1" />
          <text
            x={leftX + beadW + 26}
            y={topY + beadH / 2 + 3}
            fill="#fbbf24"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            {safeLH.toFixed(2)} mm
          </text>
        </g>
      </svg>

      {/* Bottom MVS Flow Bar & Summary */}
      <div className="space-y-1 pt-1 border-t border-[#1d2636]">
        <div className="h-1.5 w-full rounded-full bg-[#1d2636] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${clampedFillPct}%`,
              backgroundColor: status.barColor,
            }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#6f7e94]">
          <span>
            {safeLW.toFixed(2)} × {safeLH.toFixed(2)} mm · proporcja {aspectRatio.toFixed(2)}:1
          </span>
          <span className="text-[#c5d0df]">
            {flowMm3s.toFixed(2)} / {safeLimit.toFixed(1)} mm³/s
          </span>
        </div>
      </div>
    </div>
  );
}
