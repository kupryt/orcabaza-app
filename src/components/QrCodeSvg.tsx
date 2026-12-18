import React, { useMemo } from 'react';
import QRCode from 'qrcode';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  className?: string;
  ariaLabel?: string;
}

export function QrCodeSvg({
  value,
  size = 112,
  className = '',
  ariaLabel = 'Kod QR z podsumowaniem parametrów filamentu',
}: QrCodeSvgProps) {
  const matrix = useMemo(() => {
    try {
      const qr = QRCode.create(value || 'OrcaBaza', {
        errorCorrectionLevel: 'M',
      });
      return {
        size: qr.modules.size,
        data: qr.modules.data,
      };
    } catch {
      return null;
    }
  }, [value]);

  if (!matrix) {
    return (
      <div
        className={`flex items-center justify-center border border-slate-300 bg-white text-[10px] text-slate-500 ${className}`}
        style={{ width: size, height: size }}
      >
        QR błąd
      </div>
    );
  }

  const quietZone = 2;
  const total = matrix.size + quietZone * 2;
  const cells: React.ReactElement[] = [];

  for (let row = 0; row < matrix.size; row += 1) {
    for (let col = 0; col < matrix.size; col += 1) {
      if (matrix.data[row * matrix.size + col]) {
        cells.push(
          <rect
            key={`${row}-${col}`}
            x={col + quietZone}
            y={row + quietZone}
            width={1}
            height={1}
            fill="#0f172a"
          />
        );
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${total} ${total}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className={`block bg-white ${className}`}
      role="img"
      aria-label={ariaLabel}
    >
      <rect x={0} y={0} width={total} height={total} fill="#ffffff" />
      {cells}
    </svg>
  );
}
