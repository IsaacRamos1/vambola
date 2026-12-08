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

const VIEW_W = 1200;
const VIEW_H = 740;
const OX = 610;
const OY = 415;
const COS = 0.866;
const SIN = 0.45;

const INK = '#1e293b';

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
  strokeWidth?: number;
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
  stroke = INK,
  strokeWidth = 1.35,
}: BoxProps) {
  return (
    <g strokeLinejoin="round">
      <polygon
        points={pts([
          [x0, y1, z0],
          [x1, y1, z0],
          [x1, y1, z1],
          [x0, y1, z1],
        ])}
        fill={leftColor}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
      <polygon
        points={pts([
          [x1, y0, z0],
          [x1, y1, z0],
          [x1, y1, z1],
          [x1, y0, z1],
        ])}
        fill={rightColor}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
      <polygon
        points={pts([
          [x0, y0, z1],
          [x1, y0, z1],
          [x1, y1, z1],
          [x0, y1, z1],
        ])}
        fill={topColor}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    </g>
  );
}

function CartoonTree({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  const [sx, sy] = iso(x, y, 0);
  return (
    <g transform={`translate(${sx}, ${sy}) scale(${scale})`}>
      <ellipse cx="5" cy="2" rx="14" ry="6.5" fill="rgba(15,23,42,0.2)" />
      <rect
        x="-3.5"
        y="-14"
        width="7"
        height="16"
        rx="2.5"
        fill="#92400e"
        stroke={INK}
        strokeWidth="1.6"
      />
      <circle cx="0" cy="-23" r="13" fill="#4d7c0f" stroke={INK} strokeWidth="1.8" />
      <circle cx="-5" cy="-26" r="8.5" fill="#84cc16" />
      <circle cx="5" cy="-20" r="6.5" fill="#3f6212" />
      <ellipse cx="-7" cy="-29" rx="3" ry="1.8" fill="#bef264" />
    </g>
  );
}

function CartoonCloud({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <path
        d="M -38 10 C -48 10 -52 -4 -40 -8 C -38 -22 -18 -26 -8 -16 C 0 -28 24 -26 28 -12 C 42 -12 46 2 36 10 Z"
        fill="#ffffff"
        stroke="#bae6fd"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M -34 7 L 32 7"
        stroke="#e0f2fe"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </g>
  );
}

const PX = 148;
const PY = 96;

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
          ? 'Terreno vazio — clique para construir'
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
   * 8 Segmentos do Estádio com salto arquitetônico dramático e imponente (N0 → N10):
   * N0: Terreno baldio / estacas
   * N1: Madeira rústica bem baixa (várzea)
   * N2-N3: Concreto municipal + escadarias amarelas + placas de campo
   * N4-N5: Setor colorido do clube + pilares + bandeiras tremulando
   * N6: Marquise metálica inclinada com treliças + sombra projetada
   * N7: Anel Duplo + guarda-corpo de vidro + torres de refletores nos cantos
   * N8: Camarotes VIP panorâmicos de vidro + faixa LED neon + fachada moderna
   * N9: Mega-Arena com teto arqueado nervurado + torres espirais douradas nos cantos
   * N10: Arena Monumental Lendária com coroa iluminada, claraboias translúcidas e fachos de luz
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

    // Curva exponencial de imponência: N1 minúsculo (14px) até N10 monumental (134px!)
    const depthTable = [42, 34, 46, 54, 62, 68, 74, 80, 86, 90, 94];
    const heightTable = [0, 14, 25, 36, 50, 62, 76, 92, 108, 122, 136];

    const depth = depthTable[level] ?? 42;
    const rawHeight = heightTable[level] ?? 0;
    // Setores frontais usam cutaway suave (56%) para exibir fachada imponente sem esconder o gramado
    const height = isFront ? rawHeight * 0.56 : rawHeight;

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

    // Altura visual do topo incluindo cobertura/camarote para posicionar o pin
    const roofExtra =
      level >= 10
        ? isFront
          ? 20
          : 34
        : level >= 8
          ? isFront
            ? 14
            : 24
          : level >= 6
            ? isFront
              ? 8
              : 14
            : 0;
    const pinPos = iso(cx, cy, height + roofExtra + 12);

    // Paleta cartoon por tier
    const seatMainColor =
      level <= 1
        ? '#c26d1f' // Madeira quente
        : level <= 3
          ? '#a8b5c4' // Concreto limpo
          : mixHex(primary, '#ffffff', 0.08); // Cores vibrantes do clube
    const seatDarkColor =
      level <= 1
        ? '#78350f'
        : level <= 3
          ? '#64748b'
          : darkenHex(primary, 0.72);
    const facadeLight = level >= 9 ? '#f8fafc' : level >= 6 ? '#f1f5f9' : '#e2e8f0';
    const facadeShade = level >= 9 ? '#cbd5e1' : level >= 6 ? '#cbd5e1' : '#94a3b8';

    const tierCount =
      level === 0
        ? 0
        : level === 1
          ? 2
          : level === 2
            ? 4
            : level === 3
              ? 5
              : level <= 5
                ? 6
                : level <= 7
                  ? 8
                  : 9;

    const renderStandBody = () => {
      if (level === 0) {
        return (
          <g>
            {/* Terreno baldio / área de construção demarcada */}
            <polygon
              points={pts([
                [x0, y0, 0],
                [x1, y0, 0],
                [x1, y1, 0],
                [x0, y1, 0],
              ])}
              fill="#a3b18a"
              fillOpacity="0.6"
              stroke={active ? '#fbbf24' : '#475569'}
              strokeWidth={active ? '3' : '1.6'}
              strokeDasharray="6 4"
            />
            {/* Estacas rústicas de cerca */}
            <polygon
              points={pts([
                [x0 + 7, y0 + 7, 0],
                [x1 - 7, y0 + 7, 0],
                [x1 - 7, y1 - 7, 0],
                [x0 + 7, y1 - 7, 0],
              ])}
              fill="none"
              stroke="#78350f"
              strokeOpacity="0.45"
              strokeWidth="1.5"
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

        // Divisão de 2º anel (N7+) e faixa VIP intermediária (N8+)
        const isDeckDivider = level >= 7 && i === Math.floor(tierCount / 2);
        const isVipRibbon = level >= 8 && i === Math.floor(tierCount / 2) + 1;

        const stepColor = isDeckDivider
          ? '#1e293b'
          : isVipRibbon
            ? '#38bdf8'
            : i % 2 === 0
              ? seatMainColor
              : mixHex(seatMainColor, '#ffffff', 0.18);

        const leftFace = i === tierCount - 1 && isFront ? facadeLight : seatDarkColor;
        const rightFace =
          i === tierCount - 1 && isFront ? facadeShade : darkenHex(seatDarkColor, 0.84);

        if (isCorner) {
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
                strokeWidth={1.1}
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
                  strokeWidth={1.1}
                />
              )}
            </g>,
          );
          continue;
        }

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
            strokeWidth={1.1}
          />,
        );
      }

      // Cobertura / Marquise / Teto Arqueado Monumental (N6 → N10)
      const renderRoofCanopy = () => {
        if (level < 6) return null;

        const roofZBack = height + (level >= 8 ? (isFront ? 12 : 22) : isFront ? 7 : 13);
        const roofZFront =
          level >= 9 ? roofZBack + (isFront ? 5 : 9) : roofZBack - (isFront ? 1 : 3);
        const coverage =
          level >= 10 ? 0.88 : level >= 9 ? 0.8 : level >= 8 ? 0.72 : level >= 7 ? 0.62 : 0.48;

        let rx0 = x0;
        let rx1 = x1;
        let ry0 = y0;
        let ry1 = y1;
        if (sector === 'north') ry1 = y0 + depth * coverage;
        if (sector === 'south') ry0 = y1 - depth * coverage;
        if (sector === 'west') rx1 = x0 + depth * coverage;
        if (sector === 'east') rx0 = x1 - depth * coverage;

        const roofPolyPoints: Pt3[] =
          sector === 'north'
            ? [
                [rx0, ry0, roofZBack],
                [rx1, ry0, roofZBack],
                [rx1, ry1, roofZFront],
                [rx0, ry1, roofZFront],
              ]
            : sector === 'south'
              ? [
                  [rx0, ry0, roofZFront],
                  [rx1, ry0, roofZFront],
                  [rx1, ry1, roofZBack],
                  [rx0, ry1, roofZBack],
                ]
              : sector === 'west'
                ? [
                    [rx0, ry0, roofZBack],
                    [rx1, ry0, roofZFront],
                    [rx1, ry1, roofZFront],
                    [rx0, ry1, roofZBack],
                  ]
                : sector === 'east'
                  ? [
                      [rx0, ry0, roofZFront],
                      [rx1, ry0, roofZBack],
                      [rx1, ry1, roofZBack],
                      [rx0, ry1, roofZFront],
                    ]
                  : [
                      [rx0, ry0, roofZBack],
                      [rx1, ry0, roofZBack],
                      [rx1, ry1, roofZBack],
                      [rx0, ry1, roofZBack],
                    ];

        const roofFill =
          level >= 10
            ? '#f8fafc'
            : level >= 8
              ? '#e0f2fe'
              : level >= 7
                ? '#e2e8f0'
                : '#cbd5e1';

        return (
          <g>
            {/* Pilares/treliças de sustentação da marquise */}
            {!isFront && (
              <g stroke={INK} strokeWidth="2.4" strokeLinecap="round">
                {[-0.75, 0, 0.75].map((t, idx) => {
                  const px = sector === 'north' ? t * (PX - 18) : x0 + 6;
                  const py = sector === 'west' ? t * (PY - 14) : y0 + 6;
                  if (isCorner && idx !== 1) return null;
                  const [bx, by] = iso(isCorner ? cx : px, isCorner ? cy : py, height);
                  const [tx, ty] = iso(isCorner ? cx : px, isCorner ? cy : py, roofZBack);
                  return <line key={idx} x1={bx} y1={by} x2={tx} y2={ty} />;
                })}
              </g>
            )}

            {/* Placa principal da cobertura */}
            <polygon
              points={pts(roofPolyPoints)}
              fill={roofFill}
              fillOpacity={isFront ? 0.86 : 0.96}
              stroke={INK}
              strokeWidth="2"
              strokeLinejoin="round"
            />

            {/* Claraboias / nervuras arquitetônicas de mega-arena (N9–N10) */}
            {level >= 9 && !isCorner && (
              <g>
                {[-0.6, -0.2, 0.2, 0.6].map((t, idx) => {
                  if (sector === 'north' || sector === 'south') {
                    const lx = t * PX;
                    return (
                      <polyline
                        key={idx}
                        points={pts([
                          [lx, ry0, roofZBack + 0.5],
                          [lx, ry1, roofZFront + 0.5],
                        ])}
                        fill="none"
                        stroke={level >= 10 ? primary : '#64748b'}
                        strokeWidth={level >= 10 ? '2.4' : '1.5'}
                      />
                    );
                  }
                  const ly = t * PY;
                  return (
                    <polyline
                      key={idx}
                      points={pts([
                        [rx0, ly, sector === 'west' ? roofZBack + 0.5 : roofZFront + 0.5],
                        [rx1, ly, sector === 'west' ? roofZFront + 0.5 : roofZBack + 0.5],
                      ])}
                      fill="none"
                      stroke={level >= 10 ? primary : '#64748b'}
                      strokeWidth={level >= 10 ? '2.4' : '1.5'}
                    />
                  );
                })}
              </g>
            )}

            {/* Faixa colorida / Coroa LED luminosa no topo (N8–N10) */}
            <polygon
              points={pts(roofPolyPoints)}
              fill="none"
              stroke={level >= 10 ? accent : level >= 8 ? '#38bdf8' : primary}
              strokeWidth={level >= 10 ? '3.4' : '2.2'}
              strokeLinejoin="round"
            />

            {/* Claraboia translúcida central exclusiva do Nível 10! */}
            {level >= 10 && !isCorner && (
              <polygon
                points={pts([
                  [rx0 + 18, ry0 + 10, roofZBack + 1.5],
                  [rx1 - 18, ry0 + 10, roofZBack + 1.5],
                  [rx1 - 18, ry1 - 10, roofZFront + 1.5],
                  [rx0 + 18, ry1 - 10, roofZFront + 1.5],
                ])}
                fill="#7dd3fc"
                fillOpacity="0.45"
                stroke="#0284c7"
                strokeWidth="1.2"
              />
            )}
          </g>
        );
      };

      // Torres Arquitetônicas / Refletores / Torres Espirais Douradas nos Cantos (N7–N10)
      const renderCornerMonument = () => {
        if (!isCorner || level < 7) return null;
        const [tx, ty] = iso(cx, cy, height + (level >= 9 ? 20 : 12));

        return (
          <g transform={`translate(${tx}, ${ty})`}>
            {/* Torre Espiral Dourada (estilo imagem 1 do Bola Social Soccer!) no N9–N10 */}
            {level >= 9 && (
              <g transform="translate(0, 26)">
                <rect
                  x="-11"
                  y="-46"
                  width="22"
                  height="46"
                  rx="6"
                  fill="#facc15"
                  stroke={INK}
                  strokeWidth="2"
                />
                {[-38, -30, -22, -14, -6].map((ry) => (
                  <line
                    key={ry}
                    x1="-10"
                    y1={ry}
                    x2="10"
                    y2={ry + 3}
                    stroke="#a16207"
                    strokeWidth="2.2"
                  />
                ))}
                <ellipse
                  cx="0"
                  cy="-46"
                  rx="11"
                  ry="4.5"
                  fill="#fef08a"
                  stroke={INK}
                  strokeWidth="1.6"
                />
              </g>
            )}

            {/* Mastro de refletor de arena (N7+) */}
            <rect
              x="-3.5"
              y={level >= 9 ? '-52' : '-34'}
              width="7"
              height={level >= 9 ? '30' : '34'}
              rx="2"
              fill="#e2e8f0"
              stroke={INK}
              strokeWidth="1.6"
            />
            <rect
              x="-13"
              y={level >= 9 ? '-62' : '-42'}
              width="26"
              height="11"
              rx="3"
              fill="#fef08a"
              stroke={INK}
              strokeWidth="1.8"
            />
            {/* Pontos de LED no refletor */}
            {[-7, 0, 7].map((lx) => (
              <circle
                key={lx}
                cx={lx}
                cy={level >= 9 ? -56.5 : -36.5}
                r="2"
                fill="#ffffff"
              />
            ))}
            {/* Halo luminoso & facho suave no N10 */}
            {level >= 10 && (
              <polygon
                points="-14,-62 14,-62 28,-102 -28,-102"
                fill="#fef08a"
                fillOpacity="0.22"
              />
            )}
          </g>
        );
      };

      return (
        <g>
          {/* Sombra cartoon projetada no chão */}
          <polygon
            points={pts([
              [x0 - 6, y0 + 8, 0],
              [x1 + 10, y0 + 8, 0],
              [x1 + 10, y1 + 12, 0],
              [x0 - 6, y1 + 12, 0],
            ])}
            fill="rgba(15,23,42,0.24)"
          />

          {/* Base sólida externa */}
          <IsoBox
            x0={x0}
            x1={x1}
            y0={y0}
            y1={y1}
            z0={0}
            z1={Math.max(8, height * 0.34)}
            topColor={seatDarkColor}
            leftColor={facadeLight}
            rightColor={facadeShade}
            strokeWidth={1.6}
          />

          {/* Arquibancadas em degraus */}
          {steps}

          {/* Escadarias pintadas e túneis de acesso (N2+ nas retas traseiras) */}
          {!isCorner && !isFront && level >= 2 && (
            <g>
              {[-0.52, 0, 0.52].map((offset, idx) => {
                if (level < 4 && idx === 1) return null;
                const tx = sector === 'north' ? offset * PX : x1 - 12;
                const ty = sector === 'west' ? offset * PY : y1 - 12;
                const tz = height * 0.24;
                return (
                  <g key={idx}>
                    {/* Túnel escuro */}
                    <polygon
                      points={pts([
                        [tx - 9, ty, tz],
                        [tx + 9, ty, tz],
                        [tx + 9, ty, tz + 12],
                        [tx - 9, ty, tz + 12],
                      ])}
                      fill="#0f172a"
                      stroke="#e2e8f0"
                      strokeWidth="1.2"
                    />
                    {/* Escada amarela/branca subindo a arquibancada (N3+) */}
                    {level >= 3 && sector === 'north' && (
                      <polygon
                        points={pts([
                          [tx - 3, y1 - 4, 4],
                          [tx + 3, y1 - 4, 4],
                          [tx + 3, y0 + 6, height],
                          [tx - 3, y0 + 6, height],
                        ])}
                        fill="#fef08a"
                        fillOpacity="0.65"
                      />
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {/* Fachada frontal expressiva (faixa do clube + janelas VIP + pilares) */}
          {isFront && level >= 4 && (
            <g>
              {/* Faixa vibrante do clube na fachada */}
              <polygon
                points={
                  sector === 'south'
                    ? pts([
                        [x0 + 4, y1 + 0.6, height * 0.52],
                        [x1 - 4, y1 + 0.6, height * 0.52],
                        [x1 - 4, y1 + 0.6, height * 0.72],
                        [x0 + 4, y1 + 0.6, height * 0.72],
                      ])
                    : pts([
                        [x1 + 0.6, y0 + 4, height * 0.52],
                        [x1 + 0.6, y1 - 4, height * 0.52],
                        [x1 + 0.6, y1 - 4, height * 0.72],
                        [x1 + 0.6, y0 + 4, height * 0.72],
                      ])
                }
                fill={primary}
                stroke={INK}
                strokeWidth="1.2"
              />
              {/* Painéis de vidro panorâmico na fachada externa (N8+) */}
              {level >= 8 && (
                <polygon
                  points={
                    sector === 'south'
                      ? pts([
                          [x0 + 14, y1 + 0.8, height * 0.14],
                          [x1 - 14, y1 + 0.8, height * 0.14],
                          [x1 - 14, y1 + 0.8, height * 0.44],
                          [x0 + 14, y1 + 0.8, height * 0.44],
                        ])
                      : pts([
                          [x1 + 0.8, y0 + 14, height * 0.14],
                          [x1 + 0.8, y1 - 14, height * 0.14],
                          [x1 + 0.8, y1 - 14, height * 0.44],
                          [x1 + 0.8, y0 + 14, height * 0.44],
                        ])
                  }
                  fill="#7dd3fc"
                  fillOpacity="0.88"
                  stroke="#0284c7"
                  strokeWidth="1.4"
                />
              )}
            </g>
          )}

          {/* Bandeirinhas do clube no topo (N4–N5) */}
          {level >= 4 && level <= 5 && !isCorner && !isFront && (
            <g>
              {[-0.65, 0, 0.65].map((t, idx) => {
                const fx = sector === 'north' ? t * PX : x0 + 6;
                const fy = sector === 'west' ? t * PY : y0 + 6;
                const [bx, by] = iso(fx, fy, height);
                return (
                  <g key={idx} transform={`translate(${bx}, ${by})`}>
                    <line x1="0" y1="0" x2="0" y2="-16" stroke={INK} strokeWidth="1.8" />
                    <polygon
                      points="0,-16 14,-12 0,-7"
                      fill={idx % 2 === 0 ? primary : accent}
                      stroke={INK}
                      strokeWidth="1"
                    />
                  </g>
                );
              })}
            </g>
          )}

          {/* Anel de Camarotes VIP em Vidro (N8+) */}
          {level >= 8 && (
            <IsoBox
              x0={sector === 'west' ? x0 : x0 + 3}
              x1={sector === 'east' ? x1 : x1 - 3}
              y0={sector === 'north' ? y0 : y0 + 3}
              y1={sector === 'south' ? y1 : y1 - 3}
              z0={height}
              z1={height + (isFront ? 8 : 15)}
              topColor="#7dd3fc"
              leftColor="#38bdf8"
              rightColor="#0284c7"
              stroke={INK}
              strokeWidth={1.5}
            />
          )}

          {/* Cobertura / Teto Monumental (N6–N10) */}
          {renderRoofCanopy()}

          {/* Torres Espirais Douradas & Refletores nos Cantos (N7–N10) */}
          {renderCornerMonument()}
        </g>
      );
    };

    return (
      <g
        key={sector}
        onClick={() => onSelect({ kind: 'stand', sector })}
        onMouseEnter={() => setStandHover(sector, [cx, cy, height + roofExtra + 12])}
        onMouseLeave={() => setHovered(null)}
        className="cursor-pointer"
        style={{
          filter: active ? 'drop-shadow(0 0 10px rgba(251,191,36,0.95))' : undefined,
        }}
      >
        {renderStandBody()}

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
            strokeWidth="2.8"
          />
        )}

        {/* Pin cartoon de nível */}
        <g transform={`translate(${pinPos[0]}, ${pinPos[1]})`}>
          <rect
            x="-17"
            y="-10"
            width="34"
            height="19"
            rx="9.5"
            fill={active ? '#fbbf24' : level === 0 ? 'rgba(15,23,42,0.75)' : '#0f172a'}
            stroke={active ? '#ffffff' : level >= 8 ? '#38bdf8' : level === 0 ? '#cbd5e1' : '#34d399'}
            strokeWidth="1.8"
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            fill={active ? '#0f172a' : '#ffffff'}
            fontSize="10"
            fontWeight="900"
          >
            {level === 0 ? '+' : `N${level}`}
          </text>
        </g>
      </g>
    );
  };

  /**
   * Gramado isométrico evolutivo (N1–N10)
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
            : '#22a03c';

    const renderTurfPattern = () => {
      if (pitchLevel <= 2) {
        return (
          <g opacity="0.68">
            {[
              [-95, 0, 23],
              [95, 0, 23],
              [0, 0, 19],
              [-38, 34, 15],
              [44, -32, 16],
            ].map(([dx, dy, r], idx) => {
              const [sx, sy] = iso(dx, dy, 0.5);
              return (
                <ellipse key={idx} cx={sx} cy={sy} rx={r} ry={r * 0.5} fill="#a16207" />
              );
            })}
          </g>
        );
      }

      if (pitchLevel <= 4) return null;

      if (pitchLevel <= 6) {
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
              fillOpacity="0.24"
            />,
          );
        }
        return <g>{stripes}</g>;
      }

      // N7-N8: Xadrez clássico | N9-N10: Xadrez/Ondulado FIFA vibrante com brilho
      const tiles = [];
      const cols = pitchLevel >= 9 ? 12 : 10;
      const rows = 6;
      const dx = (pw * 2) / cols;
      const dy = (ph * 2) / rows;
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const activeTile =
            pitchLevel >= 9 ? (c + (r % 2 === 0 ? 0 : 1)) % 2 === 0 : (c + r) % 2 === 0;
          if (activeTile) {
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
                fillOpacity={pitchLevel >= 9 ? 0.3 : 0.22}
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
        <polygon
          points={pts([
            [-PX, -PY, 0],
            [PX, -PY, 0],
            [PX, PY, 0],
            [-PX, PY, 0],
          ])}
          fill={pitchLevel <= 2 ? '#84a946' : '#358c28'}
        />

        <polygon
          points={pts([
            [-pw, -ph, 0.1],
            [pw, -ph, 0.1],
            [pw, ph, 0.1],
            [-pw, ph, 0.1],
          ])}
          fill={baseGrass}
          stroke={active ? '#fbbf24' : 'none'}
          strokeWidth={active ? '3.5' : '0'}
        />

        {renderTurfPattern()}

        {/* Linhas do campo */}
        <g
          fill="none"
          stroke={pitchLevel <= 2 ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.95)'}
          strokeWidth="1.8"
        >
          <polygon
            points={pts([
              [-pw, -ph, 0.3],
              [pw, -ph, 0.3],
              [pw, ph, 0.3],
              [-pw, ph, 0.3],
            ])}
          />
          <polyline
            points={pts([
              [0, -ph, 0.3],
              [0, ph, 0.3],
            ])}
          />
          <polyline
            points={pts([
              [-pw, -40, 0.3],
              [-pw + 38, -40, 0.3],
              [-pw + 38, 40, 0.3],
              [-pw, 40, 0.3],
            ])}
          />
          <polyline
            points={pts([
              [-pw, -18, 0.3],
              [-pw + 14, -18, 0.3],
              [-pw + 14, 18, 0.3],
              [-pw, 18, 0.3],
            ])}
          />
          <polyline
            points={pts([
              [pw, -40, 0.3],
              [pw - 38, -40, 0.3],
              [pw - 38, 40, 0.3],
              [pw, 40, 0.3],
            ])}
          />
          <polyline
            points={pts([
              [pw, -18, 0.3],
              [pw - 14, -18, 0.3],
              [pw - 14, 18, 0.3],
              [pw, 18, 0.3],
            ])}
          />
        </g>

        <ellipse
          cx={centerX}
          cy={centerY}
          rx="27"
          ry="14.5"
          fill="none"
          stroke={pitchLevel <= 2 ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.95)'}
          strokeWidth="1.8"
        />
        <circle cx={centerX} cy={centerY} r="2.5" fill="#ffffff" />

        {/* Traves 3D */}
        {[-1, 1].map((dir) => {
          const gx = dir * pw;
          const backX = dir * (pw + 8);
          return (
            <g key={dir}>
              <polygon
                points={pts([
                  [gx, -11, 0],
                  [backX, -11, 0],
                  [backX, 11, 0],
                  [gx, 11, 0],
                ])}
                fill="rgba(255,255,255,0.28)"
              />
              <polyline
                points={pts([
                  [gx, -11, 0],
                  [gx, -11, 13],
                  [gx, 11, 13],
                  [gx, 11, 0],
                ])}
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <polyline
                points={pts([
                  [gx, -11, 13],
                  [backX, -11, 10],
                  [backX, 11, 10],
                  [gx, 11, 13],
                ])}
                fill="none"
                stroke="rgba(255,255,255,0.72)"
                strokeWidth="1.3"
              />
            </g>
          );
        })}

        {/* Refletores de campo (N5+) */}
        {pitchLevel >= 5 &&
          [
            [-PX + 8, -PY + 8],
            [PX - 8, -PY + 8],
          ].map(([fx, fy], idx) => {
            const [sx, sy] = iso(fx, fy, 0);
            return (
              <g key={idx} transform={`translate(${sx}, ${sy})`}>
                <line x1="0" y1="0" x2="0" y2="-32" stroke={INK} strokeWidth="3.2" />
                <line x1="0" y1="0" x2="0" y2="-32" stroke="#e2e8f0" strokeWidth="1.6" />
                <rect
                  x="-8"
                  y="-37"
                  width="16"
                  height="6"
                  rx="2"
                  fill="#fef08a"
                  stroke={INK}
                  strokeWidth="1.4"
                />
                {pitchLevel >= 8 && (
                  <ellipse cx="0" cy="-34" rx="16" ry="7" fill="#fef08a" fillOpacity="0.34" />
                )}
              </g>
            );
          })}
      </g>
    );
  };

  /**
   * CENTRO DE TREINAMENTO (CT) — Lateral esquerda ampla (livre mesmo no Estádio N10!)
   */
  const renderTrainingCenter = () => {
    const level = club.complex.trainingCenter;
    const active = isSelectedFacility('trainingCenter');
    const x0 = -455;
    const x1 = -330;
    const y0 = 10;
    const y1 = 105;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const [px, py] = iso(cx, cy, 46 + level * 2);

    return (
      <g
        onClick={() => onSelect({ kind: 'facility', key: 'trainingCenter' })}
        onMouseEnter={() => setFacilityHover('trainingCenter', [cx, cy, 36])}
        onMouseLeave={() => setHovered(null)}
        className="cursor-pointer"
        style={{
          filter: active ? 'drop-shadow(0 0 10px rgba(251,191,36,0.95))' : undefined,
        }}
      >
        {/* Sombra e pátio */}
        <polygon
          points={pts([
            [x0 - 8, y0 - 8, 0],
            [x1 + 8, y0 - 8, 0],
            [x1 + 8, y1 + 8, 0],
            [x0 - 8, y1 + 8, 0],
          ])}
          fill="#d6c39f"
          stroke={INK}
          strokeWidth="1.6"
        />

        {/* Mini campo de treino */}
        <polygon
          points={pts([
            [x0, y0, 0.2],
            [x1, y0, 0.2],
            [x1, y1, 0.2],
            [x0, y1, 0.2],
          ])}
          fill={level <= 2 ? '#c2a676' : level <= 5 ? '#4d9b25' : '#22c55e'}
          stroke={active ? '#fbbf24' : INK}
          strokeWidth={active ? '3' : '1.8'}
        />

        {/* Linhas do mini campo */}
        <polygon
          points={pts([
            [x0 + 10, y0 + 10, 0.4],
            [x1 - 10, y0 + 10, 0.4],
            [x1 - 10, y1 - 10, 0.4],
            [x0 + 10, y1 - 10, 0.4],
          ])}
          fill="none"
          stroke="rgba(255,255,255,0.88)"
          strokeWidth="1.4"
        />
        <polyline
          points={pts([
            [cx, y0 + 10, 0.4],
            [cx, y1 - 10, 0.4],
          ])}
          fill="none"
          stroke="rgba(255,255,255,0.88)"
          strokeWidth="1.4"
        />

        {/* Bonequinhos cartoon treinando + cones laranjas */}
        {[
          [cx - 28, cy - 12, primary],
          [cx - 8, cy + 14, '#fbbf24'],
          [cx + 18, cy - 8, primary],
          [cx + 30, cy + 16, '#f97316'],
        ].map(([dx, dy, col], idx) => {
          const [sx, sy] = iso(dx as number, dy as number, 2);
          return (
            <g key={idx} transform={`translate(${sx}, ${sy})`}>
              <ellipse cx="0" cy="2" rx="4" ry="2" fill="rgba(15,23,42,0.25)" />
              <circle cx="0" cy="-3" r="4.2" fill={col as string} stroke={INK} strokeWidth="1.4" />
            </g>
          );
        })}

        {/* Evolução do prédio da Academia ao lado do mini campo */}
        {level >= 2 && (
          <g>
            {/* Prédio base */}
            <IsoBox
              x0={x0}
              x1={x0 + (level >= 6 ? 72 : 52)}
              y0={y0 - (level >= 6 ? 42 : 28)}
              y1={y0 - 4}
              z0={0}
              z1={14 + level * 4.2}
              topColor={level >= 8 ? '#38bdf8' : primary}
              leftColor="#f8fafc"
              rightColor="#cbd5e1"
              strokeWidth={1.8}
            />
            {/* Telhado inclinado / detalhe cartoon */}
            {level >= 4 && (
              <IsoBox
                x0={x0 + 6}
                x1={x0 + (level >= 6 ? 66 : 46)}
                y0={y0 - (level >= 6 ? 38 : 24)}
                y1={y0 - 8}
                z0={14 + level * 4.2}
                z1={20 + level * 4.4}
                topColor={level >= 8 ? accent : secondary}
                leftColor={primary}
                rightColor={darkenHex(primary, 0.78)}
                strokeWidth={1.6}
              />
            )}
            {/* Janelas de vidro da academia (N6+) */}
            {level >= 6 && (
              <polygon
                points={pts([
                  [x0 + 8, y0 - 3.5, 10],
                  [x0 + 62, y0 - 3.5, 10],
                  [x0 + 62, y0 - 3.5, 24],
                  [x0 + 8, y0 - 3.5, 24],
                ])}
                fill="#7dd3fc"
                stroke={INK}
                strokeWidth="1.4"
              />
            )}
          </g>
        )}

        {/* Pin do CT */}
        <g transform={`translate(${px}, ${py})`}>
          <rect
            x="-36"
            y="-11"
            width="72"
            height="21"
            rx="10.5"
            fill={active ? '#fbbf24' : '#0f172a'}
            stroke={active ? '#ffffff' : '#fbbf24'}
            strokeWidth="2"
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            fill={active ? '#0f172a' : '#ffffff'}
            fontSize="10.5"
            fontWeight="900"
          >
            CT • N{level}
          </text>
        </g>
      </g>
    );
  };

  /**
   * DEPARTAMENTO MÉDICO & FISIO (DM) — MOVIDO PARA O LADO INFERIOR ESQUERDO!
   * Evolução cartoon:
   * N1-N2: Tenda médica + pequena ambulância fofa
   * N3-N5: Clínica moderna com telhado arredondado + ambulância
   * N6-N8: Domo de vidro de ciência esportiva + ala de fisioterapia
   * N9-N10: Complexo Bio-Lab com domo duplo brilhante + heliponto (H)!
   */
  const renderMedicalDept = () => {
    const level = club.complex.medicalDept;
    const active = isSelectedFacility('medicalDept');
    // Posição: INFERIOR ESQUERDO em primeiro plano (totalmente visível em todos os níveis!)
    const cx = -180;
    const cy = 315;
    const [sx, sy] = iso(cx, cy, 0);
    const domeRadius = 24 + level * 1.9;

    return (
      <g
        onClick={() => onSelect({ kind: 'facility', key: 'medicalDept' })}
        onMouseEnter={() => setFacilityHover('medicalDept', [cx, cy, 48])}
        onMouseLeave={() => setHovered(null)}
        className="cursor-pointer"
        style={{
          filter: active ? 'drop-shadow(0 0 10px rgba(251,191,36,0.95))' : undefined,
        }}
      >
        {/* Pátio asfaltado/claro da clínica */}
        <polygon
          points={pts([
            [cx - 64, cy - 52, 0],
            [cx + 64, cy - 52, 0],
            [cx + 64, cy + 52, 0],
            [cx - 64, cy + 52, 0],
          ])}
          fill="#e2e8f0"
          stroke={active ? '#fbbf24' : INK}
          strokeWidth={active ? '3' : '1.8'}
          strokeLinejoin="round"
        />

        {level <= 2 ? (
          /* N1–N2: Posto médico / tenda cartoon com toldo vermelho e branco */
          <g>
            <IsoBox
              x0={cx - 32}
              x1={cx + 22}
              y0={cy - 24}
              y1={cy + 20}
              z0={0}
              z1={20 + level * 3}
              topColor="#ffffff"
              leftColor="#f1f5f9"
              rightColor="#cbd5e1"
              strokeWidth={1.8}
            />
            {/* Faixa vermelha da tenda */}
            <IsoBox
              x0={cx - 34}
              x1={cx + 24}
              y0={cy - 26}
              y1={cy + 22}
              z0={18 + level * 3}
              z1={25 + level * 3}
              topColor="#ef4444"
              leftColor="#dc2626"
              rightColor="#b91c1c"
              strokeWidth={1.7}
            />
          </g>
        ) : level <= 5 ? (
          /* N3–N5: Clínica Esportiva Cartoon com janelas ciano e fachada ampla */
          <g>
            <IsoBox
              x0={cx - 44}
              x1={cx + 34}
              y0={cy - 32}
              y1={cy + 26}
              z0={0}
              z1={26 + level * 4}
              topColor="#f8fafc"
              leftColor="#ffffff"
              rightColor="#cbd5e1"
              strokeWidth={2}
            />
            {/* Janela panorâmica ciano */}
            <polygon
              points={pts([
                [cx - 34, cy + 26.5, 10],
                [cx + 24, cy + 26.5, 10],
                [cx + 24, cy + 26.5, 22],
                [cx - 34, cy + 26.5, 22],
              ])}
              fill="#7dd3fc"
              stroke={INK}
              strokeWidth="1.5"
            />
            {/* Topo decorativo */}
            <IsoBox
              x0={cx - 38}
              x1={cx + 28}
              y0={cy - 26}
              y1={cy + 20}
              z0={26 + level * 4}
              z1={32 + level * 4}
              topColor="#e0f2fe"
              leftColor="#fb7185"
              rightColor="#e11d48"
              strokeWidth={1.7}
            />
          </g>
        ) : (
          /* N6–N10: Domo Futurista de Ciência Esportiva + Ala + Heliponto no N9-N10 */
          <g>
            {/* Ala lateral branca + heliponto no N9-N10 */}
            <IsoBox
              x0={cx + 12}
              x1={cx + 56}
              y0={cy - 38}
              y1={cy + 28}
              z0={0}
              z1={22 + level * 3}
              topColor={level >= 9 ? '#334155' : '#f1f5f9'}
              leftColor="#f8fafc"
              rightColor="#cbd5e1"
              strokeWidth={1.8}
            />
            {level >= 9 && (() => {
              const [hx, hy] = iso(cx + 34, cy - 5, 22 + level * 3);
              return (
                <g transform={`translate(${hx}, ${hy})`}>
                  <ellipse
                    cx="0"
                    cy="0"
                    rx="15"
                    ry="8"
                    fill="#1e293b"
                    stroke="#facc15"
                    strokeWidth="2"
                  />
                  <text
                    x="0"
                    y="3.5"
                    textAnchor="middle"
                    fill="#facc15"
                    fontSize="11"
                    fontWeight="900"
                  >
                    H
                  </text>
                </g>
              );
            })()}

            {/* Domo principal de vidro */}
            <ellipse
              cx={sx - 12}
              cy={sy + 2}
              rx={domeRadius + 4}
              ry={(domeRadius + 4) * 0.52}
              fill="#cbd5e1"
              stroke={INK}
              strokeWidth="2"
            />
            <path
              d={`M ${sx - 12 - domeRadius} ${sy} A ${domeRadius} ${domeRadius * 0.96} 0 0 1 ${sx - 12 + domeRadius} ${sy} Z`}
              fill={level >= 9 ? '#38bdf8' : '#7dd3fc'}
              stroke={INK}
              strokeWidth="2.2"
            />
            {/* Nervura & reflexo cartoon no domo */}
            <path
              d={`M ${sx - 12 - domeRadius * 0.58} ${sy - domeRadius * 0.34} A ${domeRadius * 0.58} ${domeRadius * 0.5} 0 0 1 ${sx - 12 + domeRadius * 0.25} ${sy - domeRadius * 0.68}`}
              fill="none"
              stroke="#ffffff"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d={`M ${sx - 12} ${sy - domeRadius * 0.96} L ${sx - 12} ${sy}`}
              stroke="#0369a1"
              strokeWidth="1.4"
              strokeOpacity="0.55"
            />
          </g>
        )}

        {/* Ambulância cartoon estacionada na frente do DM */}
        <g>
          <IsoBox
            x0={cx - 46}
            x1={cx - 18}
            y0={cy + 30}
            y1={cy + 44}
            z0={0}
            z1={11}
            topColor="#ffffff"
            leftColor="#f8fafc"
            rightColor="#cbd5e1"
            strokeWidth={1.5}
          />
          {(() => {
            const [ax, ay] = iso(cx - 32, cy + 37, 13);
            return (
              <circle cx={ax} cy={ay} r="3" fill="#ef4444" stroke={INK} strokeWidth="1" />
            );
          })()}
        </g>

        {/* Emblema gigante da Cruz Vermelha */}
        <g
          transform={`translate(${sx - (level >= 6 ? 12 : 4)}, ${
            sy - (level <= 2 ? 32 : level <= 5 ? 36 + level * 3 : domeRadius * 0.55)
          })`}
        >
          <circle cx="0" cy="0" r="12" fill="#ffffff" stroke={INK} strokeWidth="1.8" />
          <rect x="-7.5" y="-2.5" width="15" height="5" rx="1" fill="#ef4444" />
          <rect x="-2.5" y="-7.5" width="5" height="15" rx="1" fill="#ef4444" />
        </g>

        {/* Pin do DM */}
        <g transform={`translate(${sx}, ${sy + 48})`}>
          <rect
            x="-40"
            y="-11"
            width="80"
            height="21"
            rx="10.5"
            fill={active ? '#fbbf24' : '#0f172a'}
            stroke={active ? '#ffffff' : '#fb7185'}
            strokeWidth="2"
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            fill={active ? '#0f172a' : '#ffffff'}
            fontSize="10.5"
            fontWeight="900"
          >
            DM • N{level}
          </text>
        </g>
      </g>
    );
  };

  /**
   * PRÉDIO ADMINISTRATIVO & MARKETING — Lado inferior direito (estilo cartoon + torre de vidro!)
   */
  const renderMarketingHQ = () => {
    const level = club.complex.adminMarketing;
    const active = isSelectedFacility('adminMarketing');
    const cx = 372;
    const cy = 52;
    const [sx, sy] = iso(cx, cy, 0);
    const sponsorName = club.sponsors[0]?.brandName.split(' ')[0] ?? club.shortName;

    const towerHeight = 16 + level * 8.5; // Evolui de quiosque baixo (24px) até arranha-céu (101px)!

    return (
      <g
        onClick={() => onSelect({ kind: 'facility', key: 'adminMarketing' })}
        onMouseEnter={() => setFacilityHover('adminMarketing', [cx, cy, towerHeight + 25])}
        onMouseLeave={() => setHovered(null)}
        className="cursor-pointer"
        style={{
          filter: active ? 'drop-shadow(0 0 10px rgba(251,191,36,0.95))' : undefined,
        }}
      >
        {/* Praça da sede */}
        <polygon
          points={pts([
            [cx - 56, cy - 48, 0],
            [cx + 56, cy - 48, 0],
            [cx + 56, cy + 48, 0],
            [cx - 56, cy + 48, 0],
          ])}
          fill="#cbd5e1"
          stroke={active ? '#fbbf24' : INK}
          strokeWidth={active ? '3' : '1.6'}
        />

        {/* Torre comercial evolutiva */}
        <IsoBox
          x0={cx - 32}
          x1={cx + 32}
          y0={cy - 26}
          y1={cy + 26}
          z0={0}
          z1={towerHeight}
          topColor={level >= 8 ? '#38bdf8' : primary}
          leftColor={level >= 6 ? '#bae6fd' : '#f8fafc'}
          rightColor={level >= 6 ? '#7dd3fc' : '#cbd5e1'}
          strokeWidth={2}
        />

        {/* Andares / janelas cartoon na torre (N4+) */}
        {level >= 4 &&
          Array.from({ length: Math.min(5, Math.floor(level / 2)) }).map((_, floor) => {
            const fz = 12 + floor * 16;
            if (fz + 8 > towerHeight) return null;
            return (
              <polygon
                key={floor}
                points={pts([
                  [cx - 24, cy + 26.6, fz],
                  [cx + 24, cy + 26.6, fz],
                  [cx + 24, cy + 26.6, fz + 8],
                  [cx - 24, cy + 26.6, fz + 8],
                ])}
                fill={level >= 8 ? '#0284c7' : '#38bdf8'}
                stroke={INK}
                strokeWidth="1.2"
              />
            );
          })}

        {/* Coroa VIP no topo da torre (N8+) */}
        {level >= 8 && (
          <IsoBox
            x0={cx - 20}
            x1={cx + 20}
            y0={cy - 16}
            y1={cy + 16}
            z0={towerHeight}
            z1={towerHeight + 14}
            topColor={accent}
            leftColor={primary}
            rightColor={darkenHex(primary, 0.78)}
            strokeWidth={1.8}
          />
        )}

        {/* Outdoor / Megapainel de Patrocínio gigante */}
        <g transform={`translate(${sx - 18}, ${sy - towerHeight - 16})`}>
          <line x1="-22" y1="12" x2="-22" y2="26" stroke={INK} strokeWidth="3.5" />
          <line x1="22" y1="12" x2="22" y2="26" stroke={INK} strokeWidth="3.5" />
          <rect
            x="-40"
            y="-18"
            width="80"
            height="34"
            rx="6"
            fill={level >= 6 ? '#0f172a' : '#ffffff'}
            stroke={active ? '#fbbf24' : level >= 6 ? '#38bdf8' : INK}
            strokeWidth="2.6"
          />
          <text
            x="0"
            y="4"
            textAnchor="middle"
            fill={level >= 6 ? '#38bdf8' : primary}
            fontSize="12"
            fontWeight="900"
          >
            {sponsorName.slice(0, 9).toUpperCase()}
          </text>
        </g>

        {/* Pin do Marketing */}
        <g transform={`translate(${sx}, ${sy + 42})`}>
          <rect
            x="-44"
            y="-11"
            width="88"
            height="21"
            rx="10.5"
            fill={active ? '#fbbf24' : '#0f172a'}
            stroke={active ? '#ffffff' : '#38bdf8'}
            strokeWidth="2"
          />
          <text
            x="0"
            y="3"
            textAnchor="middle"
            fill={active ? '#0f172a' : '#ffffff'}
            fontSize="10.5"
            fontWeight="900"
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
    <div className="relative overflow-hidden rounded-2xl border-2 border-emerald-900/70 bg-sky-200 shadow-2xl select-none">
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="block h-auto w-full"
        role="img"
        aria-label={`Complexo Esportivo do ${club.name}`}
      >
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="55%" stopColor="#bae6fd" />
            <stop offset="100%" stopColor="#ecfccb" />
          </linearGradient>
          <linearGradient id="terrainGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#a3e635" />
            <stop offset="45%" stopColor="#65a30d" />
            <stop offset="100%" stopColor="#3f6212" />
          </linearGradient>
        </defs>

        {/* Céu cartoon vibrante */}
        <rect x="0" y="0" width={VIEW_W} height="205" fill="url(#skyGrad)" />
        <CartoonCloud x={180} y={56} scale={1.1} />
        <CartoonCloud x={490} y={42} scale={0.85} />
        <CartoonCloud x={850} y={48} scale={1.0} />

        {/* Baía / Lago azul no horizonte */}
        <path
          d="M 120 150 Q 480 112 860 142 L 960 185 L 80 185 Z"
          fill="#38bdf8"
          stroke="#0284c7"
          strokeWidth="1.5"
        />

        {/* Colinas verdes em camadas */}
        <path
          d="M 0 165 Q 290 125 600 152 T 1200 145 L 1200 740 L 0 740 Z"
          fill="url(#terrainGrad)"
        />
        <path
          d="M 0 170 Q 290 130 600 156 T 1200 148"
          fill="none"
          stroke="#4d7c0f"
          strokeWidth="2.5"
          strokeOpacity="0.5"
        />

        {/* Cidade cartoon ao fundo (topo direito) */}
        <g
          onMouseEnter={() =>
            setHovered({
              title: 'Cidade & Torcida',
              subtitle: `Onde os torcedores do ${club.shortName} moram`,
              stat: `Capacidade: ${totalCapacity.toLocaleString('pt-BR')} • Paixão: ${'❤️'.repeat(passionHearts)}`,
              badge: `Prestígio ${club.prestige}`,
              x: 1015,
              y: 135,
            })
          }
          onMouseLeave={() => setHovered(null)}
          className="cursor-pointer"
        >
          <polygon points="905,155 1175,132 1200,220 945,235" fill="#64748b" fillOpacity="0.48" />
          {/* Prédios cartoon com janelinhas e telhados */}
          {[
            { x: 935, y: 92, w: 30, h: 52, fill: '#f8fafc', roof: null },
            { x: 970, y: 72, w: 36, h: 72, fill: '#e2e8f0', roof: null },
            { x: 1012, y: 104, w: 30, h: 40, fill: '#fef3c7', roof: '#ef4444' },
            { x: 1050, y: 80, w: 40, h: 64, fill: '#dbeafe', roof: null },
            { x: 1098, y: 108, w: 32, h: 38, fill: '#fde68a', roof: '#f97316' },
          ].map((b, i) => (
            <g key={i}>
              <rect
                x={b.x}
                y={b.y}
                width={b.w}
                height={b.h}
                rx="2"
                fill={b.fill}
                stroke={INK}
                strokeWidth="2"
              />
              {b.roof && (
                <polygon
                  points={`${b.x - 4},${b.y} ${b.x + b.w / 2},${b.y - 16} ${b.x + b.w + 4},${b.y}`}
                  fill={b.roof}
                  stroke={INK}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              )}
              <rect x={b.x + 6} y={b.y + 8} width="6" height="6" fill="#38bdf8" />
              <rect x={b.x + b.w - 12} y={b.y + 8} width="6" height="6" fill="#38bdf8" />
              <rect x={b.x + 6} y={b.y + 20} width="6" height="6" fill="#38bdf8" />
              <rect x={b.x + b.w - 12} y={b.y + 20} width="6" height="6" fill="#38bdf8" />
            </g>
          ))}
        </g>

        {/* Estradas de acesso cartoon */}
        <polygon
          points={pts([
            [-520, 44, 0],
            [520, 44, 0],
            [520, 74, 0],
            [-520, 74, 0],
          ])}
          fill="#d6ba8a"
          stroke="#a18254"
          strokeWidth="1.6"
        />
        <polygon
          points={pts([
            [-235, -360, 0],
            [-202, -360, 0],
            [-202, 390, 0],
            [-235, 390, 0],
          ])}
          fill="#d6ba8a"
          stroke="#a18254"
          strokeWidth="1.6"
        />

        {/* Esplanada / Calçadão em volta do estádio */}
        <polygon
          points={pts([
            [-268, -214, 0],
            [268, -214, 0],
            [268, 214, 0],
            [-268, 214, 0],
          ])}
          fill="#e2d1b3"
          fillOpacity="0.82"
          stroke="#a18254"
          strokeWidth="2"
        />

        {/* Árvores ao fundo */}
        <CartoonTree x={-310} y={-245} scale={0.9} />
        <CartoonTree x={-130} y={-275} scale={0.95} />
        <CartoonTree x={90} y={-265} scale={0.9} />
        <CartoonTree x={285} y={-225} scale={1.05} />
        <CartoonTree x={355} y={-105} scale={0.95} />

        {/* Estádio em ordem isométrica (Painter's Algorithm) */}
        {renderStandSegment('northwest')}
        {renderStandSegment('north')}
        {renderStandSegment('west')}
        {renderStandSegment('northeast')}
        {renderStandSegment('southwest')}

        {renderPitch()}

        {renderStandSegment('east')}
        {renderStandSegment('south')}
        {renderStandSegment('southeast')}

        {/* Prédios em primeiro plano: CT (esquerda), DM (INFERIOR ESQUERDO) e Marketing (INFERIOR DIREITO) */}
        {renderTrainingCenter()}
        {renderMedicalDept()}
        {renderMarketingHQ()}

        <CartoonTree x={-465} y={145} scale={1.05} />
        <CartoonTree x={-45} y={325} scale={1.1} />
        <CartoonTree x={175} y={288} scale={1.08} />
        <CartoonTree x={445} y={195} scale={1.0} />
      </svg>

      {/* Balão flutuante estilo jogo ao passar o mouse */}
      {hovered && (
        <div
          className="pointer-events-none absolute z-20 w-60 -translate-x-1/2 -translate-y-full rounded-xl border-2 border-slate-800 bg-white/95 p-3 text-slate-900 shadow-2xl backdrop-blur"
          style={{
            left: `${Math.min(84, Math.max(16, (hovered.x / VIEW_W) * 100))}%`,
            top: `${Math.max(18, (hovered.y / VIEW_H) * 100 - 2)}%`,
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

      {/* Selo de identidade no canto superior esquerdo */}
      <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-xl border-2 border-white/40 bg-slate-950/75 px-3 py-1.5 backdrop-blur">
        <span
          className="h-3 w-3 rounded-full ring-2 ring-white/60"
          style={{ backgroundColor: primary }}
        />
        <span className="text-xs font-black text-white">Arena {club.name}</span>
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
