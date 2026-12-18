import React from 'react';

interface WallOrderSvgProps {
  wallOrder: string;
}

interface LoopConfig {
  label: string;
  orderNumber: number;
  fill: string;
  stroke: string;
  textColor: string;
  floating?: boolean;
}

export function WallOrderSvg({ wallOrder }: WallOrderSvgProps) {
  const normalized = wallOrder || 'inner/outer';

  // Left-to-right geometry: inner2 (most supported, left), inner1 (middle), outer (overhang, right)
  let loops: [LoopConfig, LoopConfig, LoopConfig];
  let statusText: string;
  let statusColorClass: string;
  let explanation: string;

  if (normalized === 'outer/inner') {
    loops = [
      {
        label: 'Wew. 2',
        orderNumber: 3,
        fill: '#1e293b',
        stroke: '#64748b',
        textColor: '#cbd5e1',
      },
      {
        label: 'Wew. 1',
        orderNumber: 2,
        fill: '#1d3557',
        stroke: '#38bdf8',
        textColor: '#bae6fd',
      },
      {
        label: 'Zew.',
        orderNumber: 1,
        fill: 'rgba(244, 63, 94, 0.25)',
        stroke: '#f43f5e',
        textColor: '#fda4af',
        floating: true,
      },
    ];
    statusText = 'Zewnętrzna ściana wisi w powietrzu';
    statusColorClass = 'text-rose-400';
    explanation =
      'Ściana zewnętrzna (1) jest drukowana jako pierwsza bez bocznego oparcia — przy nawisie 45°–60° może opadać i podwijać się.';
  } else if (normalized === 'inner/outer/inner') {
    loops = [
      {
        label: 'Wew. 2',
        orderNumber: 3,
        fill: '#1e293b',
        stroke: '#64748b',
        textColor: '#cbd5e1',
      },
      {
        label: 'Wew. 1',
        orderNumber: 1,
        fill: 'rgba(56, 189, 248, 0.22)',
        stroke: '#38bdf8',
        textColor: '#bae6fd',
      },
      {
        label: 'Zew.',
        orderNumber: 2,
        fill: 'rgba(245, 158, 11, 0.25)',
        stroke: '#f59e0b',
        textColor: '#fde68a',
      },
    ];
    statusText = 'Kompromis: oparcie i gładkość';
    statusColorClass = 'text-amber-300';
    explanation =
      'Najpierw układa się pętla środkowa (1), więc ściana zewnętrzna (2) ma już boczny punkt zaczepienia, a pętla (3) domyka całość.';
  } else {
    loops = [
      {
        label: 'Wew. 2',
        orderNumber: 1,
        fill: 'rgba(148, 163, 184, 0.22)',
        stroke: '#94a3b8',
        textColor: '#e2e8f0',
      },
      {
        label: 'Wew. 1',
        orderNumber: 2,
        fill: 'rgba(56, 189, 248, 0.24)',
        stroke: '#38bdf8',
        textColor: '#bae6fd',
      },
      {
        label: 'Zew.',
        orderNumber: 3,
        fill: 'rgba(16, 185, 129, 0.25)',
        stroke: '#10b981',
        textColor: '#a7f3d0',
      },
    ];
    statusText = 'Bezpieczne oparcie dla nawisu';
    statusColorClass = 'text-emerald-400';
    explanation =
      'Obrysy wewnętrzne (1 i 2) budują sztywną półkę, dlatego ściana zewnętrzna (3) ma pełne boczne oparcie przy nawisach 45°–60°.';
  }

  const loopW = 54;
  const loopH = 26;
  const gap = 3;

  // 3 stacked overhang layers sloping to the right (~52 deg)
  const layers = [
    { x0: 44, y: 112, active: false },
    { x0: 76, y: 83, active: false },
    { x0: 108, y: 54, active: true },
  ];

  const activeLayer = layers[2];
  const outerLoopX = activeLayer.x0 + 2 * (loopW + gap);

  return (
    <div className="rounded-lg border border-[#232d3f] bg-[#0e131c] p-3.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#c5d0df]">
          Kolejność ścian na nawisie (45°–60°)
        </span>
        <span className={`text-[11px] font-medium ${statusColorClass}`}>
          {statusText}
        </span>
      </div>

      <svg
        viewBox="0 0 380 156"
        className="w-full h-auto block select-none"
        role="img"
        aria-label={`Kolejność ścian ${normalized} na pochyłej ścianie z nawisem`}
      >
        {/* Reference slope line */}
        <line
          x1="215"
          y1="142"
          x2="315"
          y2="46"
          stroke="#2c374c"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <text x="319" y="52" fill="#6f7e94" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
          ~50°
        </text>

        {/* Bottom 2 ghosted layers showing the overhang geometry */}
        {layers.slice(0, 2).map((layer, lIdx) => (
          <g key={lIdx} opacity={lIdx === 0 ? 0.5 : 0.72}>
            {[0, 1, 2].map((i) => (
              <rect
                key={i}
                x={layer.x0 + i * (loopW + gap)}
                y={layer.y}
                width={loopW}
                height={loopH}
                rx={11}
                fill="#171e2b"
                stroke="#2c374c"
                strokeWidth="1"
              />
            ))}
            <text
              x={layer.x0 - 8}
              y={layer.y + 16}
              textAnchor="end"
              fill="#6f7e94"
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
            >
              W{lIdx + 1}
            </text>
          </g>
        ))}

        {/* Active top layer with numbered loops 1, 2, 3 */}
        <text
          x={activeLayer.x0 - 8}
          y={activeLayer.y + 16}
          textAnchor="end"
          fill="#c5d0df"
          fontSize="9"
          fontFamily="JetBrains Mono, monospace"
        >
          W3
        </text>

        {loops.map((loop, idx) => {
          const x = activeLayer.x0 + idx * (loopW + gap);
          const y = activeLayer.y;
          return (
            <g key={loop.label}>
              <rect
                x={x}
                y={y}
                width={loopW}
                height={loopH}
                rx={11}
                fill={loop.fill}
                stroke={loop.stroke}
                strokeWidth="1.6"
                strokeDasharray={loop.floating ? '4 2.5' : undefined}
              />
              {/* Sequence badge inside bead */}
              <circle
                cx={x + 15}
                cy={y + loopH / 2}
                r="8.5"
                fill="#0b0e14"
                stroke={loop.stroke}
                strokeWidth="1.2"
              />
              <text
                x={x + 15}
                y={y + loopH / 2 + 3.5}
                textAnchor="middle"
                fill={loop.textColor}
                fontSize="10"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {loop.orderNumber}
              </text>
              <text
                x={x + 37}
                y={y + loopH / 2 + 3}
                textAnchor="middle"
                fill={loop.textColor}
                fontSize="8.5"
                fontFamily="Manrope, sans-serif"
              >
                {idx === 2 ? 'Zew' : idx === 1 ? 'Wew1' : 'Wew2'}
              </text>
            </g>
          );
        })}

        {/* Floating air indicator or lateral adhesion indicator */}
        {normalized === 'outer/inner' ? (
          <g>
            {/* Empty air zone below outer loop */}
            <rect
              x={outerLoopX + 4}
              y={activeLayer.y + loopH + 3}
              width={loopW - 8}
              height="24"
              rx="2"
              fill="rgba(244, 63, 94, 0.08)"
              stroke="#f43f5e"
              strokeWidth="1"
              strokeDasharray="3 2"
            />
            <line
              x1={outerLoopX + loopW / 2}
              y1={activeLayer.y + loopH + 6}
              x2={outerLoopX + loopW / 2}
              y2={activeLayer.y + loopH + 22}
              stroke="#f43f5e"
              strokeWidth="1.4"
            />
            <path
              d={`M ${outerLoopX + loopW / 2 - 4} ${activeLayer.y + loopH + 18} L ${outerLoopX + loopW / 2} ${activeLayer.y + loopH + 23} L ${outerLoopX + loopW / 2 + 4} ${activeLayer.y + loopH + 18}`}
              fill="none"
              stroke="#f43f5e"
              strokeWidth="1.4"
            />
            <text
              x={outerLoopX + loopW + 10}
              y={activeLayer.y + loopH + 16}
              fill="#fda4af"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              brak oparcia!
            </text>
          </g>
        ) : (
          <g>
            {/* Horizontal bond tick showing outer loop gripping previous inner loop */}
            <line
              x1={outerLoopX - 4}
              y1={activeLayer.y + 7}
              x2={outerLoopX + 4}
              y2={activeLayer.y + 7}
              stroke={normalized === 'inner/outer' ? '#10b981' : '#f59e0b'}
              strokeWidth="2.2"
            />
            <line
              x1={outerLoopX - 4}
              y1={activeLayer.y + loopH - 7}
              x2={outerLoopX + 4}
              y2={activeLayer.y + loopH - 7}
              stroke={normalized === 'inner/outer' ? '#10b981' : '#f59e0b'}
              strokeWidth="2.2"
            />
            <text
              x={outerLoopX + loopW / 2}
              y={activeLayer.y - 10}
              textAnchor="middle"
              fill={normalized === 'inner/outer' ? '#6ee7b7' : '#fcd34d'}
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              oparcie na sąsiedniej
            </text>
          </g>
        )}

        {/* Direction label at top */}
        <text
          x={activeLayer.x0}
          y="24"
          fill="#6f7e94"
          fontSize="9.5"
          fontFamily="JetBrains Mono, monospace"
        >
          Wnętrze modelu ←
        </text>
        <text
          x={outerLoopX + loopW}
          y="24"
          textAnchor="end"
          fill="#6f7e94"
          fontSize="9.5"
          fontFamily="JetBrains Mono, monospace"
        >
          → Powietrze (nawis)
        </text>
      </svg>

      <p className="text-[11px] text-[#9aa6b8] leading-snug">{explanation}</p>
    </div>
  );
}
