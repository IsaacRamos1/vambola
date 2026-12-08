import { useState } from 'react';
import type { Club } from '../types';
import type { FacilityKey, StandSector } from '../engine/economy';
import {
  FACILITY_CATALOG,
  getPitchTierName,
  getStandTierName,
  STAND_LABELS,
} from '../engine/economy';
import { calculateStadiumCapacity, getSectorCapacity } from '../engine/tacticalModel';

export type ComplexSelection =
  | { kind: 'stand'; sector: StandSector }
  | { kind: 'facility'; key: FacilityKey };

interface IsometricComplexMapProps {
  club: Club;
  selected: ComplexSelection;
  onSelect: (selection: ComplexSelection) => void;
}

const OX = 560;
const OY = 355;
const COS = 0.866;
const SIN = 0.46;

type Pt3 = [number, number, number];

function iso(x: number, y: number, z = 0): [number, number] {
  return [OX + (x - y) * COS, OY + (x + y) * SIN - z];
}

function pts(points: Pt3[]): string {
  return points
    .map(([x, y, z]) => {
      const [sx, sy] = iso(x, y, z);
      return `${sx.toFixed(1)},${sy.toFixed(1)}`;
    })
    .join(' ');
}

function darkenHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const a = hexA.replace('#', '');
  const b = hexB.replace('#', '');
  if (a.length !== 6 || b.length !== 6) return hexA;
  const r = Math.round(parseInt(a.slice(0, 2), 16) * (1 - t) + parseInt(b.slice(0, 2), 16) * t);
  const g = Math.round(parseInt(a.slice(2, 4), 16) * (1 - t) + parseInt(b.slice(2, 4), 16) * t);
  const bl = Math.round(parseInt(a.slice(4, 6), 16) * (1 - t) + parseInt(b.slice(4, 6), 16) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

interface BoxProps {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
  topColor: string;
  leftColor: string;
  rightColor: string;
  stroke?: string;
}

function IsoBox({
  x0,
  x1,
  y0,
  y1,
  z0,
  z1,
  topColor,
  leftColor,
  rightColor,
  stroke = 'rgba(15,23,42,0.22)',
}: BoxProps) {
  return (
    <g>
      {/* Face frontal-esquerda (y = y1) */}
      <polygon
        points={pts([
          [x0, y1, z0],
          [x1, y1, z0],
          [x1, y1, z1],
          [x0, y1, z1],
        ])}
        fill={leftColor}
        stroke={stroke}
        strokeWidth="0.9"
      />
      {/* Face frontal-direita (x = x1) */}
      <polygon
        points={pts([
          [x1, y0, z0],
          [x1, y1, z0],
          [x1, y1, z1],
          [x1, y0, z1],
        ])}
        fill={rightColor}
        stroke={stroke}
        strokeWidth="0.9"
      />
      {/* Topo (z = z1) */}
      <polygon
        points={pts([
          [x0, y0, z1],
          [x1, y0, z1],
          [x1, y1, z1],
          [x0, y1, z1],
        ])}
        fill={topColor}
        stroke={stroke}
        strokeWidth="0.9"
      />
    </g>
  );
}

function Tree({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  const [sx, sy] = iso(x, y, 0);
  return (
    <g transform={`translate(${sx}, ${sy}) scale(${scale})`}>
      <ellipse cx="4" cy="2" rx="12" ry="6" fill="rgba(15,23,42,0.18)" />
      <rect x="-2.5" y="-12" width="5" height="14" rx="2" fill="#78350f" />
      <circle cx="0" cy="-19" r="11" fill="#4d7c0f" />
      <circle cx="-4" cy="-22" r="8" fill="#65a30d" />
      <circle cx="4" cy="-17" r="7" fill="#3f6212" />
    </g>
  );
}

const PX = 148; // Meia-extensão X do gramado+entorno interno
const PY = 96; // Meia-extensão Y do gramado+entorno interno

export function IsometricComplexMap({
  club,
  selected,
  onSelect,
}: IsometricComplexMapProps) {
  const [hovered, setHovered] = useState<
    | { title: string; subtitle: string; stat: string; badge: string; x: number; y: number }
    | null
  >(null);

  const stands = club.complex.stadium;
  const primary = club.badge.primaryColor;
  const secondary = club.badge.secondaryColor;
  const accent = club.badge.accentColor;

  const isSelectedStand = (sector: StandSector) =>
    selected.kind === 'stand' && selected.sector === sector;
  const isSelectedFacility = (key: FacilityKey) =>
    selected.kind === 'facility' && selected.key === key;

  const setStandHover = (sector: StandSector, anchor: Pt3) => {
    const level = stands[sector];
    const [sx, sy] = iso(anchor[0], anchor[1], anchor[2]);
    setHovered({
      title: STAND_LABELS[sector],
      subtitle: getStandTierName(level),
      stat:
        level === 0
          ? 'Sem arquibancada (clique para construir)'
          : `${getSectorCapacity(sector, level).toLocaleString('pt-BR')} lugares`,
      badge: level === 0 ? 'Vazio' : `Nv. ${level}/10`,
      x: sx,
      y: sy,
    });
  };

  const setFacilityHover = (key: FacilityKey, anchor: Pt3) => {
    const level = club.complex[key];
    const [sx, sy] = iso(anchor[0], anchor[1], anchor[2]);
    setHovered({
      title: FACILITY_CATALOG[key].name,
      subtitle:
        key === 'pitchAndLighting'
          ? getPitchTierName(level)
          : FACILITY_CATALOG[key].shortName,
      stat: FACILITY_CATALOG[key].effectSummary(level),
      badge: `Nv. ${level}/10`,
      x: sx,
      y: sy,
    });
  };

  /**
   * Renderiza cada um dos 8 segmentos do estádio com arquitetura visual distinta por nível:
   * 0 = terreno/cerca | 1 = madeira | 2-3 = concreto | 4-5 = colorido clube | 6-7 = coberto | 8-10 = Arena VIP vidro/LED
   */
  const renderStandSegment = (sector: StandSector) => {
    const level = stands[sector];
    const active = isSelectedStand(sector);
    const isCorner =
      sector === 'northeast' ||
      sector === 'southeast' ||
      sector === 'southwest' ||
      sector === 'northwest';
    const isFront =
      sector === 'south' || sector === 'east' || sector === 'southeast';

    // Profundidade e altura escalam com o nível (setores frontais mais baixos para nunca tampar o gramado)
    const maxDepth = isCorner ? 66 : 68;
    const depth = level === 0 ? 50 : Math.round(34 + (level / 10) * (maxDepth - 34));
    const rawHeight = level === 0 ? 2 : 12 + level * 6.2;
    const height = isFront ? rawHeight * 0.62 : rawHeight;

    // Retângulo base do segmento no plano isométrico
    let x0 = 0;
    let x1 = 0;
    let y0 = 0;
    let y1 = 0;

    switch (sector) {
      case 'north':
        x0 = -PX;
        x1 = PX;
        y0 = -PY - depth;
        y1 = -PY;
        break;
      case 'south':
        x0 = -PX;
        x1 = PX;
        y0 = PY;
        y1 = PY + depth;
        break;
      case 'west':
        x0 = -PX - depth;
        x1 = -PX;
        y0 = -PY;
        y1 = PY;
        break;
      case 'east':
        x0 = PX;
        x1 = PX + depth;
        y0 = -PY;
        y1 = PY;
        break;
      case 'northwest':
        x0 = -PX - depth;
        x1 = -PX;
        y0 = -PY - depth;
        y1 = -PY;
        break;
      case 'northeast':
        x0 = PX;
        x1 = PX + depth;
        y0 = -PY - depth;
        y1 = -PY;
        break;
      case 'southwest':
        x0 = -PX - depth;
        x1 = -PX;
        y0 = PY;
        y1 = PY + depth;
        break;
      case 'southeast':
        x0 = PX;
        x1 = PX + depth;
        y0 = PY;
        y1 = PY + depth;
        break;
    }

    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const pinPos = iso(cx, cy, height + 10);

    // Cores conforme estágio arquitetônico
    const seatMainColor =
      level <= 1
        ? '#b45309' // Madeira rústica
        : level <= 3
          ? '#94a3b8' // Concreto
          : mixHex(primary, '#ffffff', 0.12); // Cores do clube!
    const seatDarkColor =
      level <= 1
        ? '#78350f'
        : level <= 3
          ? '#64748b'
          : darkenHex(primary, 0.72);
    const wallLight = level >= 8 ? '#e2e8f0' : level >= 4 ? '#f1f5f9' : '#cbd5e1';
    const wallShade = level >= 8 ? '#94a3b8' : level >= 4 ? '#cbd5e1' : '#94a3b8';

    // Degraus escalonados (apenas quando nível >= 1)
    const tierCount =
      level === 0 ? 0 : level === 1 ? 2 : level <= 3 ? 4 : level <= 5 ? 5 : 6;

    const renderTieredSeating = () => {
      if (level === 0) {
        return (
          <g>
            {/* Terreno vazio de terra/grama com demarcação de obra */}
            <polygon
              points={pts([
                [x0, y0, 0],
                [x1, y0, 0],
                [x1, y1, 0],
                [x0, y1, 0],
              ])}
              fill="#a3b18a"
              fillOpacity="0.55"
              stroke={active ? '#fbbf24' : '#64748b'}
              strokeWidth={active ? '2.5' : '1.4'}
              strokeDasharray="5 4"
            />
            {/* Estacas de madeira simples no alambrado */}
            <polygon
              points={pts([
                [x0 + 6, y0 + 6, 0],
                [x1 - 6, y0 + 6, 0],
                [x1 - 6, y1 - 6, 0],
                [x0 + 6, y1 - 6, 0],
              ])}
              fill="none"
              stroke="#92400e"
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
          </g>
        );
      }

      const steps = [];
      for (let i = 0; i < tierCount; i++) {
        const frac0 = i / tierCount;
        const frac1 = (i + 1) / tierCount;
        const zTop = ((i + 1) / tierCount) * height;
        const zBot = (i / tierCount) * height;

        const isSecondDeckGap = level >= 6 && i === Math.floor(tierCount / 2);
        const stepColor = isSecondDeckGap
          ? '#334155'
          : i % 2 === 0
            ? seatMainColor
            : mixHex(seatMainColor, '#ffffff', 0.14);

        const leftFace = i === tierCount - 1 && isFront ? wallLight : seatDarkColor;
        const rightFace =
          i === tierCount - 1 && isFront ? wallShade : darkenHex(seatDarkColor, 0.85);

        if (isCorner) {
          // Degrau em L contínuo: fecha perfeitamente o canto com as duas retas adjacentes
          const bandA =
            sector === 'northwest'
              ? { sx0: x1 - frac1 * depth, sx1: x1, sy0: y1 - frac1 * depth, sy1: y1 - frac0 * depth }
              : sector === 'northeast'
                ? { sx0: x0, sx1: x0 + frac1 * depth, sy0: y1 - frac1 * depth, sy1: y1 - frac0 * depth }
                : sector === 'southwest'
                  ? { sx0: x1 - frac1 * depth, sx1: x1, sy0: y0 + frac0 * depth, sy1: y0 + frac1 * depth }
                  : { sx0: x0, sx1: x0 + frac1 * depth, sy0: y0 + frac0 * depth, sy1: y0 + frac1 * depth };

          const bandB =
            sector === 'northwest'
              ? { sx0: x1 - frac1 * depth, sx1: x1 - frac0 * depth, sy0: y1 - frac0 * depth, sy1: y1 }
              : sector === 'northeast'
                ? { sx0: x0 + frac0 * depth, sx1: x0 + frac1 * depth, sy0: y1 - frac0 * depth, sy1: y1 }
                : sector === 'southwest'
                  ? { sx0: x1 - frac1 * depth, sx1: x1 - frac0 * depth, sy0: y0, sy1: y0 + frac0 * depth }
                  : { sx0: x0 + frac0 * depth, sx1: x0 + frac1 * depth, sy0: y0, sy1: y0 + frac0 * depth };

          steps.push(
            <g key={i}>
              <IsoBox
                x0={bandA.sx0}
                x1={bandA.sx1}
                y0={bandA.sy0}
                y1={bandA.sy1}
                z0={zBot}
                z1={zTop}
                topColor={stepColor}
                leftColor={leftFace}
                rightColor={rightFace}
              />
              {i > 0 && (
                <IsoBox
                  x0={bandB.sx0}
                  x1={bandB.sx1}
                  y0={bandB.sy0}
                  y1={bandB.sy1}
                  z0={zBot}
                  z1={zTop}
                  topColor={stepColor}
                  leftColor={leftFace}
                  rightColor={rightFace}
                />
              )}
            </g>,
          );
          continue;
        }

        // Degraus retos
        let sx0 = x0;
        let sx1 = x1;
        let sy0 = y0;
        let sy1 = y1;

        if (sector === 'north') {
          sy1 = y1 - frac0 * depth;
          sy0 = y1 - frac1 * depth;
        } else if (sector === 'south') {
          sy0 = y0 + frac0 * depth;
          sy1 = y0 + frac1 * depth;
        } else if (sector === 'west') {
          sx1 = x1 - frac0 * depth;
          sx0 = x1 - frac1 * depth;
        } else if (sector === 'east') {
          sx0 = x0 + frac0 * depth;
          sx1 = x0 + frac1 * depth;
        }

        steps.push(
          <IsoBox
            key={i}
            x0={sx0}
            x1={sx1}
            y0={sy0}
            y1={sy1}
            z0={zBot}
            z1={zTop}
            topColor={stepColor}
            leftColor={leftFace}
            rightColor={rightFace}
          />,
        );
      }

      // Parede externa sólida na base do bloco (para dar peso arquitetônico real)
      return (
        <g>
          {/* Sombra projetada no chão */}
          <polygon
            points={pts([
              [x0 - 4, y0 + 5, 0],
              [x1 + 6, y0 + 5, 0],
              [x1 + 6, y1 + 8, 0],
              [x0 - 4, y1 + 8, 0],
            ])}
            fill="rgba(15,23,42,0.22)"
          />

          {/* Base externa */}
          <IsoBox
            x0={x0}
            x1={x1}
            y0={y0}
            y1={y1}
            z0={0}
            z1={Math.max(6, height * 0.28)}
            topColor={seatDarkColor}
            leftColor={wallLight}
            rightColor={wallShade}
          />

          {/* Degraus da arquibancada */}
          {steps}

          {/* Túneis de acesso / vomitories nos setores retos (Nível >= 2) */}
          {!isCorner && !isFront && level >= 2 && (
            <g>
              {[-0.48, 0.48].map((offset, idx) => {
                const tx = sector === 'north' ? offset * PX : x1 - 12;
                const ty = sector === 'west' ? offset * PY : y1 - 12;
                const tz = height * 0.25;
                return (
                  <polygon
                    key={idx}
                    points={pts([
                      [tx - 9, ty, tz],
                      [tx + 9, ty, tz],
                      [tx + 9, ty, tz + 10],
                      [tx - 9, ty, tz + 10],
                    ])}
                    fill="#0f172a"
                    stroke="#cbd5e1"
                    strokeWidth="0.9"
                  />
                );
              })}
            </g>
          )}

          {/* Faixa decorativa na cor do clube na fachada frontal (Nível >= 4) */}
          {isFront && level >= 4 && (
            <polygon
              points={
                sector === 'south'
                  ? pts([
                      [x0 + 6, y1 + 0.5, height * 0.48],
                      [x1 - 6, y1 + 0.5, height * 0.48],
                      [x1 - 6, y1 + 0.5, height * 0.65],
                      [x0 + 6, y1 + 0.5, height * 0.65],
                    ])
                  : pts([
                      [x1 + 0.5, y0 + 6, height * 0.48],
                      [x1 + 0.5, y1 - 6, height * 0.48],
                      [x1 + 0.5, y1 - 6, height * 0.65],
                      [x1 + 0.5, y0 + 6, height * 0.65],
                    ])
              }
              fill={primary}
              fillOpacity="0.9"
            />
          )}

          {/* Camarote de vidro VIP + faixa LED (Nível >= 8) */}
          {level >= 8 && (
            <g>
              <IsoBox
                x0={sector === 'west' ? x0 : x0 + 2}
                x1={sector === 'east' ? x1 : x1 - 2}
                y0={sector === 'north' ? y0 : y0 + 2}
                y1={sector === 'south' ? y1 : y1 - 2}
                z0={height}
                z1={height + (isFront ? 6 : 11)}
                topColor="#38bdf8"
                leftColor="#7dd3fc"
                rightColor="#0284c7"
                stroke="#0f172a"
              />
              {/* Faixa LED luminosa na cor de destaque */}
              <polygon
                points={pts([
                  [x0, y0, height + (isFront ? 6.5 : 11.5)],
                  [x1, y0, height + (isFront ? 6.5 : 11.5)],
                  [x1, y1, height + (isFront ? 6.5 : 11.5)],
                  [x0, y1, height + (isFront ? 6.5 : 11.5)],
                ])}
                fill="none"
                stroke={accent}
                strokeWidth="2.2"
              />
            </g>
          )}

          {/* Cobertura / Teto moderno (Nível >= 6) */}
          {level >= 6 && (
            <g>
              {(() => {
                const roofZ = height + (level >= 8 ? (isFront ? 9 : 15) : isFront ? 5 : 9);
                const roofCoverage = level >= 8 ? 0.72 : 0.52;
                let rx0 = x0;
                let rx1 = x1;
                let ry0 = y0;
                let ry1 = y1;
                if (sector === 'north') ry1 = y0 + depth * roofCoverage;
                if (sector === 'south') ry0 = y1 - depth * roofCoverage;
                if (sector === 'west') rx1 = x0 + depth * roofCoverage;
                if (sector === 'east') rx0 = x1 - depth * roofCoverage;

                return (
                  <polygon
                    points={pts([
                      [rx0, ry0, roofZ],
                      [rx1, ry0, roofZ],
                      [rx1, ry1, roofZ],
                      [rx0, ry1, roofZ],
                    ])}
                    fill={level >= 8 ? '#f8fafc' : '#cbd5e1'}
                    fillOpacity={isFront ? 0.82 : 0.94}
                    stroke={level >= 8 ? primary : '#475569'}
                    strokeWidth="1.6"
                  />
                );
              })()}
            </g>
          )}

          {/* Torre cilíndrica / refletor de canto em níveis altos (Nível >= 7 nos cantos) */}
          {isCorner && level >= 7 && (
            <g>
              {(() => {
                const [tx, ty] = iso(cx, cy, height + 14);
                return (
                  <g transform={`translate(${tx}, ${ty})`}>
                    <rect x="-3" y="-22" width="6" height="22" rx="2" fill="#e2e8f0" stroke="#475569" strokeWidth="1" />
                    <rect x="-9" y="-28" width="18" height="7" rx="2" fill="#fef08a" stroke="#ca8a04" strokeWidth="1.2" />
                    <ellipse cx="0" cy="-24" rx="14" ry="5" fill="#fef08a" fillOpacity="0.28" />
                  </g>
                );
              })()}
            </g>
          )}
        </g>
      );
    };

    return (
      <g
        key={sector}
        onClick={() => onSelect({ kind: 'stand', sector })}
        onMouseEnter={() => setStandHover(sector, [cx, cy, height + 10])}
        onMouseLeave={() => setHovered(null)}
        className="cursor-pointer transition-opacity"
        style={{
          filter: active
            ? 'drop-shadow(0 0 8px rgba(251,191,36,0.9))'
            : undefined,
        }}
      >
        {renderTieredSeating()}

        {/* Destaque dourado de seleção */}
        {active && (
          <polygon
            points={pts([
              [x0, y0, height + 1],
              [x1, y0, height + 1],
              [x1, y1, height + 1],
              [x0, y1, height + 1],
            ])}
            fill="#fbbf24"
            fillOpacity="0.16"
            stroke="#fbbf24"
            strokeWidth="2.4"
          />
        )}

        {/* Pin flutuante compacto de nível */}
        <g transform={`translate(${pinPos[0]}, ${pinPos[1]})`}>
          <rect
            x="-15"
            y="-10"
            width="30"
            height="17"
            rx="8"
            fill={active ? '#fbbf24' : level === 0 ? 'rgba(15,23,42,0.72)' : 'rgba(15,23,42,0.86)'}
            stroke={active ? '#ffffff' : level === 0 ? '#94a3b8' : '#34d399'}
            strokeWidth="1.2"
          />
          <text
            x="0"
            y="2"
            textAnchor="middle"
            fill={active ? '#0f172a' : '#ffffff'}
            fontSize="9.5"
            fontWeight="800"
          >
            {level === 0 ? '+' : `N${level}`}
          </text>
        </g>
      </g>
    );
  };

  /**
   * Gramado isométrico evolutivo (Nível 1 a 10)
   */
  const renderPitch = () => {
    const pitchLevel = club.complex.pitchAndLighting;
    const active = isSelectedFacility('pitchAndLighting');
    const pw = 128;
    const ph = 78;

    const baseGrass =
      pitchLevel <= 2
        ? '#65a30d'
        : pitchLevel <= 4
          ? '#4d9b25'
          : pitchLevel <= 6
            ? '#3b9c2b'
            : '#2ea02c';

    // Ladrilhos para padrão listrado (Nv 5-6) ou xadrez (Nv 7-8) ou ondulado (Nv 9-10)
    const renderTurfPattern = () => {
      if (pitchLevel <= 2) {
        // Terrão / manchas de barro nas áreas e centro
        return (
          <g opacity="0.65">
            {[
              [-95, 0, 22],
              [95, 0, 22],
              [0, 0, 18],
              [-35, 34, 14],
              [42, -32, 15],
            ].map(([dx, dy, r], idx) => {
              const [sx, sy] = iso(dx, dy, 0.5);
              return (
                <ellipse
                  key={idx}
                  cx={sx}
                  cy={sy}
                  rx={r}
                  ry={r * 0.52}
                  fill="#a16207"
                />
              );
            })}
          </g>
        );
      }

      if (pitchLevel <= 4) return null;

      if (pitchLevel <= 6) {
        // Listras clássicas
        const stripes = [];
        const cols = 8;
        const step = (pw * 2) / cols;
        for (let i = 0; i < cols; i += 2) {
          const sx0 = -pw + i * step;
          const sx1 = sx0 + step;
          stripes.push(
            <polygon
              key={i}
              points={pts([
                [sx0, -ph, 0.2],
                [sx1, -ph, 0.2],
                [sx1, ph, 0.2],
                [sx0, ph, 0.2],
              ])}
              fill="#4ade80"
              fillOpacity="0.22"
            />,
          );
        }
        return <g>{stripes}</g>;
      }

      // Nível 7-10: Xadrez profissional (7-8) ou xadrez vibrante FIFA com brilho (9-10)
      const tiles = [];
      const cols = 10;
      const rows = 6;
      const dx = (pw * 2) / cols;
      const dy = (ph * 2) / rows;
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          if ((c + r) % 2 === 0) {
            const tx0 = -pw + c * dx;
            const tx1 = tx0 + dx;
            const ty0 = -ph + r * dy;
            const ty1 = ty0 + dy;
            tiles.push(
              <polygon
                key={`${c}-${r}`}
                points={pts([
                  [tx0, ty0, 0.2],
                  [tx1, ty0, 0.2],
                  [tx1, ty1, 0.2],
                  [tx0, ty1, 0.2],
                ])}
                fill={pitchLevel >= 9 ? '#86efac' : '#4ade80'}
                fillOpacity={pitchLevel >= 9 ? 0.28 : 0.2}
              />,
            );
          }
        }
      }
      return <g>{tiles}</g>;
    };

    const [centerX, centerY] = iso(0, 0, 0.5);

    return (
      <g
        onClick={() => onSelect({ kind: 'facility', key: 'pitchAndLighting' })}
        onMouseEnter={() => setFacilityHover('pitchAndLighting', [0, 0, 12])}
        onMouseLeave={() => setHovered(null)}
        className="cursor-pointer"
      >
        {/* Entorno gramado interno */}
        <polygon
          points={pts([
            [-PX, -PY, 0],
            [PX, -PY, 0],
            [PX, PY, 0],
            [-PX, PY, 0],
          ])}
          fill={pitchLevel <= 2 ? '#84a946' : '#3f8f29'}
        />

        {/* Campo de jogo */}
        <polygon
          points={pts([
            [-pw, -ph, 0.1],
            [pw, -ph, 0.1],
            [pw, ph, 0.1],
            [-pw, ph, 0.1],
          ])}
          fill={baseGrass}
          stroke={active ? '#fbbf24' : 'none'}
          strokeWidth={active ? '3' : '0'}
        />

        {renderTurfPattern()}

        {/* Linhas brancas oficiais */}
        <g
          fill="none"
          stroke={pitchLevel <= 2 ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.92)'}
          strokeWidth="1.6"
        >
          <polygon
            points={pts([
              [-pw, -ph, 0.3],
              [pw, -ph, 0.3],
              [pw, ph, 0.3],
              [-pw, ph, 0.3],
            ])}
          />
          {/* Linha central */}
          <polyline
            points={pts([
              [0, -ph, 0.3],
              [0, ph, 0.3],
            ])}
          />
          {/* Grande área esquerda */}
          <polyline
            points={pts([
              [-pw, -40, 0.3],
              [-pw + 38, -40, 0.3],
              [-pw + 38, 40, 0.3],
              [-pw, 40, 0.3],
            ])}
          />
          {/* Pequena área esquerda */}
          <polyline
            points={pts([
              [-pw, -18, 0.3],
              [-pw + 14, -18, 0.3],
              [-pw + 14, 18, 0.3],
              [-pw, 18, 0.3],
            ])}
          />
          {/* Grande área direita */}
          <polyline
            points={pts([
              [pw, -40, 0.3],
              [pw - 38, -40, 0.3],
              [pw - 38, 40, 0.3],
              [pw, 40, 0.3],
            ])}
          />
          {/* Pequena área direita */}
          <polyline
            points={pts([
              [pw, -18, 0.3],
              [pw - 14, -18, 0.3],
              [pw - 14, 18, 0.3],
              [pw, 18, 0.3],
            ])}
          />
        </g>

        {/* Círculo central em projeção elíptica */}
        <ellipse
          cx={centerX}
          cy={centerY}
          rx="27"
          ry="14.5"
          fill="none"
          stroke={pitchLevel <= 2 ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.92)'}
          strokeWidth="1.6"
        />
        <circle cx={centerX} cy={centerY} r="2.2" fill="#ffffff" />

        {/* Traves 3D com rede */}
        {[-1, 1].map((dir) => {
          const gx = dir * pw;
          const backX = dir * (pw + 7);
          return (
            <g key={dir}>
              <polygon
                points={pts([
                  [gx, -11, 0],
                  [backX, -11, 0],
                  [backX, 11, 0],
                  [gx, 11, 0],
                ])}
                fill="rgba(255,255,255,0.22)"
              />
              <polyline
                points={pts([
                  [gx, -11, 0],
                  [gx, -11, 12],
                  [gx, 11, 12],
                  [gx, 11, 0],
                ])}
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.1"
              />
              <polyline
                points={pts([
                  [gx, -11, 12],
                  [backX, -11, 9],
                  [backX, 11, 9],
                  [gx, 11, 12],
                ])}
                fill="none"
                stroke="rgba(255,255,255,0.65)"
                strokeWidth="1.1"
              />
            </g>
          );
        })}

        {/* Refletores básicos nos cantos do gramado quando nível >= 5 */}
        {pitchLevel >= 5 &&
          [
            [-PX + 8, -PY + 8],
            [PX - 8, -PY + 8],
          ].map(([fx, fy], idx) => {
            const [sx, sy] = iso(fx, fy, 0);
            return (
              <g key={idx} transform={`translate(${sx}, ${sy})`}>
                <line x1="0" y1="0" x2="0" y2="-30" stroke="#cbd5e1" strokeWidth="2.2" />
                <rect x="-7" y="-34" width="14" height="5" rx="1.5" fill="#fef08a" stroke="#eab308" />
                {pitchLevel >= 8 && (
                  <ellipse cx="0" cy="-31" rx="14" ry="6" fill="#fef08a" fillOpacity="0.3" />
                )}
              </g>
            );
          })}
      </g>
    );
  };

  /**
   * Prédios ao redor do Estádio (CT, DM, Marketing)
   */
  const renderTrainingCenter = () => {
    const level = club.complex.trainingCenter;
    const active = isSelectedFacility('trainingCenter');
    // Posição: inferior esquerdo (igual à imagem 3 de referência!)
    const x0 = -360;
    const x1 = -240;
    const y0 = 115;
    const y1 = 215;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const [px, py] = iso(cx, cy, 26);

    return (
      <g
        onClick={() => onSelect({ kind: 'facility', key: 'trainingCenter' })}
        onMouseEnter={() => setFacilityHover('trainingCenter', [cx, cy, 20])}
        onMouseLeave={() => setHovered(null)}
        className="cursor-pointer"
        style={{
          filter: active ? 'drop-shadow(0 0 8px rgba(251,191,36,0.9))' : undefined,
        }}
      >
        {/* Terreno do CT */}
        <polygon
          points={pts([
            [x0, y0, 0],
            [x1, y0, 0],
            [x1, y1, 0],
            [x0, y1, 0],
          ])}
          fill={level <= 2 ? '#c2a676' : level <= 5 ? '#4d9b25' : '#2ea02c'}
          stroke={active ? '#fbbf24' : '#ffffff'}
          strokeWidth={active ? '2.6' : '1.4'}
        />

        {/* Mini campo de treino */}
        <polygon
          points={pts([
            [x0 + 12, y0 + 12, 0.3],
            [x1 - 12, y0 + 12, 0.3],
            [x1 - 12, y1 - 12, 0.3],
            [x0 + 12, y1 - 12, 0.3],
          ])}
          fill="none"
          stroke="rgba(255,255,255,0.8)"
          strokeWidth="1.2"
        />
        <polyline
          points={pts([
            [cx, y0 + 12, 0.3],
            [cx, y1 - 12, 0.3],
          ])}
          fill="none"
          stroke="rgba(255,255,255,0.8)"
          strokeWidth="1.2"
        />

        {/* Cones / jogadores treinando */}
        {[
          [cx - 24, cy - 12],
          [cx - 6, cy + 14],
          [cx + 18, cy - 8],
          [cx + 26, cy + 16],
        ].map(([dx, dy], idx) => {
          const [sx, sy] = iso(dx, dy, 2);
          return (
            <circle
              key={idx}
              cx={sx}
              cy={sy}
              r="3"
              fill={idx % 2 === 0 ? primary : '#fbbf24'}
              stroke="#0f172a"
              strokeWidth="0.8"
            />
          );
        })}

        {/* Galpão / Prédio da Academia conforme nível do CT */}
        {level >= 2 && (
          <IsoBox
            x0={x0 + 4}
            x1={x0 + 52}
            y0={y0 - 24}
            y1={y0 - 2}
            z0={0}
            z1={10 + level * 2.4}
            topColor={level >= 7 ? '#38bdf8' : primary}
            leftColor="#f8fafc"
            rightColor="#cbd5e1"
          />
        )}

        <g transform={`translate(${px}, ${py})`}>
          <rect
            x="-32"
            y="-10"
            width="64"
            height="18"
            rx="9"
            fill={active ? '#fbbf24' : 'rgba(15,23,42,0.88)'}
            stroke={active ? '#ffffff' : '#fbbf24'}
            strokeWidth="1.3"
          />
          <text
            x="0"
            y="2.5"
            textAnchor="middle"
            fill={active ? '#0f172a' : '#ffffff'}
            fontSize="9.5"
            fontWeight="800"
          >
            CT • N{level}
          </text>
        </g>
      </g>
    );
  };

  const renderMedicalDept = () => {
    const level = club.complex.medicalDept;
    const active = isSelectedFacility('medicalDept');
    // Posição: esquerda-fundo ao lado do estádio (domo esportivo estilo imagem 3!)
    const cx = -275;
    const cy = -95;
    const [sx, sy] = iso(cx, cy, 0);
    const domeRadius = 18 + level * 1.4;

    return (
      <g
        onClick={() => onSelect({ kind: 'facility', key: 'medicalDept' })}
        onMouseEnter={() => setFacilityHover('medicalDept', [cx, cy, 34])}
        onMouseLeave={() => setHovered(null)}
        className="cursor-pointer"
        style={{
          filter: active ? 'drop-shadow(0 0 8px rgba(251,191,36,0.9))' : undefined,
        }}
      >
        {/* Base circular */}
        <ellipse
          cx={sx}
          cy={sy + 4}
          rx={domeRadius + 8}
          ry={(domeRadius + 8) * 0.55}
          fill="rgba(15,23,42,0.2)"
        />
        <ellipse
          cx={sx}
          cy={sy}
          rx={domeRadius + 4}
          ry={(domeRadius + 4) * 0.54}
          fill="#e2e8f0"
          stroke={active ? '#fbbf24' : '#64748b'}
          strokeWidth={active ? '2.5' : '1.4'}
        />

        {level <= 3 ? (
          /* Clínica / posto médico básico */
          <IsoBox
            x0={cx - 22}
            x1={cx + 22}
            y0={cy - 18}
            y1={cy + 18}
            z0={0}
            z1={16 + level * 2}
            topColor="#f8fafc"
            leftColor="#e2e8f0"
            rightColor="#cbd5e1"
          />
        ) : (
          /* Domo futurista de fisioterapia & ciência esportiva */
          <g>
            <path
              d={`M ${sx - domeRadius} ${sy} A ${domeRadius} ${domeRadius * 0.92} 0 0 1 ${sx + domeRadius} ${sy} Z`}
              fill={level >= 7 ? '#38bdf8' : '#7dd3fc'}
              stroke="#0369a1"
              strokeWidth="1.5"
            />
            <path
              d={`M ${sx - domeRadius * 0.5} ${sy - domeRadius * 0.35} A ${domeRadius * 0.55} ${domeRadius * 0.45} 0 0 1 ${sx + domeRadius * 0.3} ${sy - domeRadius * 0.65}`}
              fill="none"
              stroke="rgba(255,255,255,0.75)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Cruz médica */}
        <g transform={`translate(${sx}, ${sy - (level <= 3 ? 18 : domeRadius * 0.48)})`}>
          <rect x="-7" y="-2.5" width="14" height="5" rx="1" fill="#ef4444" />
          <rect x="-2.5" y="-7" width="5" height="14" rx="1" fill="#ef4444" />
        </g>

        <g transform={`translate(${sx}, ${sy - domeRadius - 14})`}>
          <rect
            x="-34"
            y="-10"
            width="68"
            height="18"
            rx="9"
            fill={active ? '#fbbf24' : 'rgba(15,23,42,0.88)'}
            stroke={active ? '#ffffff' : '#fb7185'}
            strokeWidth="1.3"
          />
          <text
            x="0"
            y="2.5"
            textAnchor="middle"
            fill={active ? '#0f172a' : '#ffffff'}
            fontSize="9.5"
            fontWeight="800"
          >
            DM • N{level}
          </text>
        </g>
      </g>
    );
  };

  const renderMarketingHQ = () => {
    const level = club.complex.adminMarketing;
    const active = isSelectedFacility('adminMarketing');
    // Posição: direita-frente / placa gigante de patrocinador + sede
    const cx = 295;
    const cy = 65;
    const [sx, sy] = iso(cx, cy, 0);
    const sponsorName = club.sponsors[0]?.brandName.split(' ')[0] ?? club.shortName;

    return (
      <g
        onClick={() => onSelect({ kind: 'facility', key: 'adminMarketing' })}
        onMouseEnter={() => setFacilityHover('adminMarketing', [cx, cy, 40])}
        onMouseLeave={() => setHovered(null)}
        className="cursor-pointer"
        style={{
          filter: active ? 'drop-shadow(0 0 8px rgba(251,191,36,0.9))' : undefined,
        }}
      >
        {/* Prédio Administrativo (aparece mais imponente conforme o nível) */}
        <IsoBox
          x0={cx - 28}
          x1={cx + 28}
          y0={cy - 22}
          y1={cy + 22}
          z0={0}
          z1={14 + level * 4.5}
          topColor={level >= 6 ? '#38bdf8' : primary}
          leftColor={level >= 6 ? '#e0f2fe' : '#f1f5f9'}
          rightColor={level >= 6 ? '#bae6fd' : '#cbd5e1'}
        />

        {/* Outdoor / Painel de Patrocínio gigante */}
        <g transform={`translate(${sx - 18}, ${sy - 20 - level * 4})`}>
          <line x1="-18" y1="16" x2="-18" y2="28" stroke="#64748b" strokeWidth="3" />
          <line x1="18" y1="16" x2="18" y2="28" stroke="#64748b" strokeWidth="3" />
          <rect
            x="-32"
            y="-14"
            width="64"
            height="30"
            rx="4"
            fill={level >= 6 ? '#0f172a' : '#ffffff'}
            stroke={active ? '#fbbf24' : primary}
            strokeWidth="2.4"
          />
          <text
            x="0"
            y="4"
            textAnchor="middle"
            fill={level >= 6 ? '#38bdf8' : primary}
            fontSize="10"
            fontWeight="900"
          >
            {sponsorName.slice(0, 8).toUpperCase()}
          </text>
        </g>

        <g transform={`translate(${sx}, ${sy + 30})`}>
          <rect
            x="-40"
            y="-10"
            width="80"
            height="18"
            rx="9"
            fill={active ? '#fbbf24' : 'rgba(15,23,42,0.88)'}
            stroke={active ? '#ffffff' : '#38bdf8'}
            strokeWidth="1.3"
          />
          <text
            x="0"
            y="2.5"
            textAnchor="middle"
            fill={active ? '#0f172a' : '#ffffff'}
            fontSize="9.5"
            fontWeight="800"
          >
            MKT • N{level}
          </text>
        </g>
      </g>
    );
  };

  const totalCapacity = calculateStadiumCapacity(stands);
  const passionHearts = Math.max(1, Math.min(5, Math.round(club.prestige / 20)));

  return (
    <div className="relative overflow-hidden rounded-2xl border border-emerald-900/60 bg-sky-200 shadow-2xl select-none">
      <svg
        viewBox="0 0 1100 640"
        className="block h-auto w-full"
        role="img"
        aria-label={`Complexo Esportivo do ${club.name}`}
      >
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="55%" stopColor="#bae6fd" />
            <stop offset="100%" stopColor="#dcfce7" />
          </linearGradient>
          <linearGradient id="terrainGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#84cc16" />
            <stop offset="50%" stopColor="#65a30d" />
            <stop offset="100%" stopColor="#4d7c0f" />
          </linearGradient>
        </defs>

        {/* Céu & Horizonte */}
        <rect x="0" y="0" width="1100" height="175" fill="url(#skyGrad)" />
        {/* Nuvens fofas */}
        <g fill="#ffffff" fillOpacity="0.82">
          <ellipse cx="190" cy="48" rx="46" ry="15" />
          <ellipse cx="222" cy="44" rx="34" ry="14" />
          <ellipse cx="760" cy="36" rx="52" ry="14" />
          <ellipse cx="805" cy="40" rx="32" ry="12" />
        </g>

        {/* Lago / rio no horizonte */}
        <path
          d="M 180 120 Q 450 92 780 115 L 880 150 L 140 155 Z"
          fill="#38bdf8"
          fillOpacity="0.65"
        />

        {/* Colinas verdes do terreno */}
        <path
          d="M 0 132 Q 260 105 560 124 T 1100 118 L 1100 640 L 0 640 Z"
          fill="url(#terrainGrad)"
        />

        {/* Cidade ao fundo (topo direito — interativa como na imagem 3!) */}
        <g
          onMouseEnter={() =>
            setHovered({
              title: 'Cidade & Torcida',
              subtitle: `Onde os torcedores do ${club.shortName} moram`,
              stat: `Capacidade: ${totalCapacity.toLocaleString('pt-BR')} • Paixão: ${'❤️'.repeat(passionHearts)}`,
              badge: `Prestígio ${club.prestige}`,
              x: 915,
              y: 118,
            })
          }
          onMouseLeave={() => setHovered(null)}
          className="cursor-pointer"
        >
          {/* Ruas da cidade */}
          <polygon points="820,130 1080,105 1100,195 860,210" fill="#64748b" fillOpacity="0.45" />
          {/* Prédios estilizados */}
          <rect x="855" y="74" width="26" height="44" fill="#f1f5f9" stroke="#94a3b8" />
          <rect x="886" y="58" width="32" height="60" fill="#e2e8f0" stroke="#94a3b8" />
          <rect x="924" y="82" width="24" height="36" fill="#fef3c7" stroke="#b45309" />
          <polygon points="922,82 936,68 950,82" fill="#dc2626" />
          <rect x="960" y="66" width="36" height="54" fill="#cbd5e1" stroke="#64748b" />
          <rect x="1004" y="88" width="28" height="34" fill="#fde68a" stroke="#b45309" />
          <polygon points="1002,88 1018,74 1034,88" fill="#ea580c" />
        </g>

        {/* Estradas de terra / acesso ao estádio */}
        <polygon
          points={pts([
            [-460, 48, 0],
            [460, 48, 0],
            [460, 74, 0],
            [-460, 74, 0],
          ])}
          fill="#c2a676"
          fillOpacity="0.82"
        />
        <polygon
          points={pts([
            [-215, -340, 0],
            [-185, -340, 0],
            [-185, 360, 0],
            [-215, 360, 0],
          ])}
          fill="#c2a676"
          fillOpacity="0.82"
        />
        {/* Calçadão em volta do estádio */}
        <polygon
          points={pts([
            [-248, -196, 0],
            [248, -196, 0],
            [248, 196, 0],
            [-248, 196, 0],
          ])}
          fill="#d6c39f"
          fillOpacity="0.72"
          stroke="#a89068"
          strokeWidth="1.5"
        />

        {/* Árvores ao fundo */}
        <Tree x={-290} y={-230} scale={0.9} />
        <Tree x={-120} y={-255} scale={0.95} />
        <Tree x={75} y={-250} scale={0.85} />
        <Tree x={250} y={-215} scale={1.0} />
        <Tree x={320} y={-110} scale={0.9} />

        {/* Prédios atrás / laterais */}
        {renderMedicalDept()}

        {/* Estádio em ordem isométrica (Painter's Algorithm):
            1) Canto traseiro (northwest)
            2) Retas traseiras (north, west)
            3) Cantos laterais (northeast, southwest)
            4) Gramado central
            5) Retas frontais (east, south)
            6) Canto frontal (southeast)
        */}
        {renderStandSegment('northwest')}
        {renderStandSegment('north')}
        {renderStandSegment('west')}
        {renderStandSegment('northeast')}
        {renderStandSegment('southwest')}

        {renderPitch()}

        {renderStandSegment('east')}
        {renderStandSegment('south')}
        {renderStandSegment('southeast')}

        {/* Prédios frontais & árvores em primeiro plano */}
        {renderTrainingCenter()}
        {renderMarketingHQ()}

        <Tree x={-385} y={20} scale={1.05} />
        <Tree x={-165} y={248} scale={1.1} />
        <Tree x={135} y={258} scale={1.05} />
        <Tree x={365} y={195} scale={1.0} />
      </svg>

      {/* Card flutuante estilo jogo ao passar o mouse (inspirado no balão da imagem 3!) */}
      {hovered && (
        <div
          className="pointer-events-none absolute z-20 w-56 -translate-x-1/2 -translate-y-full rounded-xl border-2 border-slate-300 bg-white/95 p-3 text-slate-900 shadow-xl backdrop-blur"
          style={{
            left: `${Math.min(84, Math.max(16, (hovered.x / 1100) * 100))}%`,
            top: `${Math.max(18, (hovered.y / 640) * 100 - 2)}%`,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-slate-900">{hovered.title}</span>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
              style={{ backgroundColor: primary }}
            >
              {hovered.badge}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] font-semibold text-slate-600">
            {hovered.subtitle}
          </div>
          <div className="mt-1.5 border-t border-slate-200 pt-1.5 text-[11px] font-bold text-emerald-700">
            {hovered.stat}
          </div>
        </div>
      )}

      {/* Selo de identidade discreto no canto superior esquerdo do mapa */}
      <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-xl border border-white/40 bg-slate-950/70 px-3 py-1.5 backdrop-blur">
        <span
          className="h-2.5 w-2.5 rounded-full ring-2 ring-white/50"
          style={{ backgroundColor: primary }}
        />
        <span className="text-xs font-extrabold text-white">
          Arena {club.name}
        </span>
        <span
          className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300"
          style={{ borderColor: secondary }}
        >
          {totalCapacity.toLocaleString('pt-BR')} lug.
        </span>
      </div>
    </div>
  );
}
