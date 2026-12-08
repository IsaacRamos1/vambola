import { useId } from 'react';
import type { ClubBadge, KitColors } from '../types';

interface ClubBadgeSvgProps {
  badge: ClubBadge;
  shortName: string;
  size?: number;
  className?: string;
}

export function ClubBadgeSvg({
  badge,
  shortName,
  size = 64,
  className,
}: ClubBadgeSvgProps) {
  const clipId = useId();

  const renderShapePath = () => {
    switch (badge.shape) {
      case 'circle':
        return <circle cx="50" cy="50" r="42" />;
      case 'diamond':
        return <polygon points="50,6 92,50 50,94 8,50" />;
      case 'crest':
        return (
          <path d="M16 14 H84 V52 C84 74 68 87 50 94 C32 87 16 74 16 52 Z" />
        );
      case 'shield':
      default:
        return (
          <path d="M50 7 L86 20 V49 C86 72 70 86 50 94 C30 86 14 72 14 49 V20 Z" />
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      aria-label={`Escudo ${shortName}`}
    >
      <defs>
        <clipPath id={clipId}>{renderShapePath()}</clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="100" height="100" fill={badge.primaryColor} />

        {badge.pattern === 'stripes' && (
          <>
            <rect x="18" y="0" width="14" height="100" fill={badge.secondaryColor} />
            <rect x="43" y="0" width="14" height="100" fill={badge.secondaryColor} />
            <rect x="68" y="0" width="14" height="100" fill={badge.secondaryColor} />
          </>
        )}

        {badge.pattern === 'halves' && (
          <rect x="50" y="0" width="50" height="100" fill={badge.secondaryColor} />
        )}

        {badge.pattern === 'sash' && (
          <polygon points="-10,78 78,-10 104,16 16,104" fill={badge.secondaryColor} />
        )}

        {/* Faixa de contraste para a sigla */}
        <rect
          x="14"
          y="36"
          width="72"
          height="28"
          rx="6"
          fill="#020617"
          fillOpacity="0.65"
        />
      </g>

      {/* Borda externa com cor de destaque */}
      <g
        fill="none"
        stroke={badge.accentColor}
        strokeWidth="4.5"
        strokeLinejoin="round"
      >
        {renderShapePath()}
      </g>

      <text
        x="50"
        y="55"
        textAnchor="middle"
        fill="#ffffff"
        fontSize="21"
        fontWeight="900"
        letterSpacing="1.2"
        fontFamily="Inter, system-ui, sans-serif"
      >
        {shortName.slice(0, 3).toUpperCase()}
      </text>
    </svg>
  );
}

interface KitPreviewSvgProps {
  kit: KitColors;
  label: string;
  size?: number;
}

export function KitPreviewSvg({ kit, label, size = 76 }: KitPreviewSvgProps) {
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size} viewBox="0 0 100 100" aria-label={label}>
        {/* Camisa */}
        <path
          d="M28 16 L40 12 C45 18 55 18 60 12 L72 16 L88 30 L76 42 L68 35 V66 H32 V35 L24 42 L12 30 Z"
          fill={kit.primary}
          stroke="#cbd5e1"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Detalhe / faixa no peito */}
        <rect x="33" y="34" width="34" height="10" fill={kit.secondary} />
        {/* Calção */}
        <path
          d="M32 69 H68 L72 91 H53 L50 81 L47 91 H28 Z"
          fill={kit.shorts}
          stroke="#cbd5e1"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
      <span className="text-[11px] font-medium text-slate-400">{label}</span>
    </div>
  );
}
