import { useState } from 'react';
import complexBg from '../assets/complex-bg.jpg';
import { STADIUM_LV1_STANDS } from '../assets/stadium/lv1';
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

const VIEW_W = 1600;
const VIEW_H = 842;

// Centro e dimensões exatas da praça circular de pedra do background.jpeg (1600x842)
const SCX = 756;
const SCY = 450;
const RX_INNER = 178;
const RY_INNER = 90;

// Contorno quente de arte cartoon combinando com o traço do background.jpeg
const INK = '#3b2f23';

// Coordenadas e proporções calibradas dos 8 sprites recortados de estadio_campo_nivel_1.png
// encaixados na praça circular central (SCX=756, SCY=450)
const LV1_STAND_LAYOUT: Record<
  StandSector,
  { x: number; y: number; w: number; h: number; pinX: number; pinY: number }
> = {
  north: { x: 644, y: 288, w: 224, h: 115, pinX: 756, pinY: 314 },
  northeast: { x: 826, y: 266, w: 168, h: 163, pinX: 922, pinY: 332 },
  east: { x: 890, y: 368, w: 124, h: 162, pinX: 974, pinY: 448 },
  southeast: { x: 824, y: 462, w: 174, h: 135, pinX: 930, pinY: 546 },
  south: { x: 638, y: 492, w: 236, h: 107, pinX: 756, pinY: 562 },
  southwest: { x: 514, y: 462, w: 174, h: 136, pinX: 582, pinY: 546 },
  west: { x: 498, y: 368, w: 124, h: 162, pinX: 538, pinY: 448 },
  northwest: { x: 518, y: 296, w: 168, h: 133, pinX: 590, pinY: 332 },
};

// 8 segmentos radiais de 43° (com 2° de respiro entre setores — zero sobreposição matemática!)
const SECTOR_ANGLES: Record<StandSector, [number, number]> = {
  north: [-111.5, -68.5],
  northeast: [-66.5, -23.5],
  east: [-21.5, 21.5],
  southeast: [23.5, 66.5],
  south: [68.5, 111.5],
  southwest: [113.5, 156.5],
  west: [158.5, 201.5],
  northwest: [-156.5, -113.5],
};

function ePt(angleDeg: number, rx: number, ry: number, z = 0): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [SCX + Math.cos(rad) * rx, SCY + Math.sin(rad) * ry - z];
}

function fmtPt([x, y]: [number, number]): string {
  return `${x.toFixed(1)},${y.toFixed(1)}`;
}

/**
 * Gera um arco anular elíptico suave em 2.5D entre (rxIn, ryIn, zIn) e (rxOut, ryOut, zOut).
 */
function annularArcPath(
  a0: number,
  a1: number,
  rxIn: number,
  ryIn: number,
  rxOut: number,
  ryOut: number,
  zIn: number,
  zOut: number,
): string {
  const p0In = ePt(a0, rxIn, ryIn, zIn);
  const p1In = ePt(a1, rxIn, ryIn, zIn);
  const p1Out = ePt(a1, rxOut, ryOut, zOut);
  const p0Out = ePt(a0, rxOut, ryOut, zOut);
  return [
    `M ${fmtPt(p0In)}`,
    `A ${rxIn.toFixed(1)} ${ryIn.toFixed(1)} 0 0 1 ${fmtPt(p1In)}`,
    `L ${fmtPt(p1Out)}`,
    `A ${rxOut.toFixed(1)} ${ryOut.toFixed(1)} 0 0 0 ${fmtPt(p0Out)}`,
    'Z',
  ].join(' ');
}

/**
 * Gera uma parede cilíndrica curva ligando a mesma elipse de zBot até zTop.
 */
function curvedWallPath(
  a0: number,
  a1: number,
  rx: number,
  ry: number,
  zBot: number,
  zTop: number,
): string {
  const p0Bot = ePt(a0, rx, ry, zBot);
  const p1Bot = ePt(a1, rx, ry, zBot);
  const p1Top = ePt(a1, rx, ry, zTop);
  const p0Top = ePt(a0, rx, ry, zTop);
  return [
    `M ${fmtPt(p0Bot)}`,
    `A ${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 1 ${fmtPt(p1Bot)}`,
    `L ${fmtPt(p1Top)}`,
    `A ${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 0 ${fmtPt(p0Top)}`,
    'Z',
  ].join(' ');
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

  const setStandHover = (sector: StandSector, sx: number, sy: number) => {
    const level = stands[sector];
    setHovered({
      title: STAND_LABELS[sector],
      subtitle: getStandTierName(level),
      stat:
        level === 0
          ? 'Terreno livre — clique para construir'
          : `${getSectorCapacity(sector, level).toLocaleString('pt-BR')} lugares`,
      badge: level === 0 ? 'Vazio' : `Nv. ${level}/10`,
      x: sx,
      y: sy,
    });
  };

  const setFacilityHover = (key: FacilityKey, sx: number, sy: number) => {
    const level = club.complex[key];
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
   * Renderiza cada um dos 8 arcos curvos do estádio oval encaixado na praça circular!
   * Salto visual imponente do N0 (terreno) até o N10 (Mega-Arena curva com teto de vidro,
   * anel LED, torres espirais douradas e fachos de luz).
   */
  const renderCurvedStand = (sector: StandSector) => {
    const level = stands[sector];
    const active = isSelectedStand(sector);

    // Nível 1: usa os sprites ilustrados recortados de estadio_campo_nivel_1.png!
    if (level === 1) {
      const box = LV1_STAND_LAYOUT[sector];
      return (
        <g
          key={sector}
          onClick={() => onSelect({ kind: 'stand', sector })}
          onMouseEnter={() => setStandHover(sector, box.pinX, box.pinY)}
          onMouseLeave={() => setHovered(null)}
          className="cursor-pointer transition-transform"
          style={{
            filter: active
              ? 'drop-shadow(0 0 10px rgba(251,191,36,0.95))'
              : 'drop-shadow(0 4px 5px rgba(15,23,42,0.28))',
          }}
        >
          <image
            href={STADIUM_LV1_STANDS[sector]}
            x={box.x}
            y={box.y}
            width={box.w}
            height={box.h}
            preserveAspectRatio="xMidYMid meet"
          />
          <g transform={`translate(${box.pinX}, ${box.pinY})`}>
            <rect
              x="-16"
              y="-9"
              width="32"
              height="18"
              rx="9"
              fill={active ? '#fbbf24' : 'rgba(15,23,42,0.82)'}
              stroke={active ? '#ffffff' : '#4ade80'}
              strokeWidth="1.8"
            />
            <text
              x="0"
              y="3"
              textAnchor="middle"
              fill={active ? '#0f172a' : '#ffffff'}
              fontSize="9.5"
              fontWeight="900"
            >
              N1
            </text>
          </g>
        </g>
      );
    }

    const [a0, a1] = SECTOR_ANGLES[sector];
    const midA = (a0 + a1) / 2;

    const isFrontArc =
      sector === 'south' || sector === 'southwest' || sector === 'southeast';
    const isCornerArc =
      sector === 'northeast' ||
      sector === 'southeast' ||
      sector === 'southwest' ||
      sector === 'northwest';

    // Expansão radial e vertical progressiva (fica 100% dentro da praça circular de pedra 308x165!)
    const extraRxTable = [44, 38, 52, 62, 72, 80, 88, 95, 102, 108, 114];
    const extraRyTable = [24, 21, 28, 34, 40, 45, 50, 54, 58, 62, 66];
    const heightTable = [0, 12, 24, 34, 48, 60, 74, 88, 102, 116, 130];

    const rxOut = RX_INNER + (extraRxTable[level] ?? 44);
    const ryOut = RY_INNER + (extraRyTable[level] ?? 24);
    const rawH = heightTable[level] ?? 0;
    // Cutaway suave nos 3 arcos frontais para exibir a fachada curva imponente sem esconder o gramado
    const h = isFrontArc ? rawH * 0.54 : rawH;

    const roofExtra =
      level >= 10
        ? isFrontArc
          ? 16
          : 28
        : level >= 8
          ? isFrontArc
            ? 12
            : 20
          : level >= 6
            ? isFrontArc
              ? 6
              : 12
            : 0;

    const pinRFrac = isFrontArc ? 0.72 : 0.62;
    const pinRx = RX_INNER + (rxOut - RX_INNER) * pinRFrac;
    const pinRy = RY_INNER + (ryOut - RY_INNER) * pinRFrac;
    const [pinX, pinY] = ePt(midA, pinRx, pinRy, h + roofExtra + 10);

    // Cores cartoonescas quentes
    const seatMain =
      level <= 1
        ? '#c77a32' // Madeira rústica quente
        : level <= 3
          ? '#a8b5c2' // Concreto limpo
          : mixHex(primary, '#ffffff', 0.08); // Cores vibrantes do clube
    const seatShade =
      level <= 1
        ? '#8c4c17'
        : level <= 3
          ? '#758596'
          : darkenHex(primary, 0.72);
    const facadeMain = level >= 9 ? '#f8fafc' : level >= 6 ? '#f1f5f9' : '#e7e2d5';
    const facadeDark = level >= 9 ? '#cbd5e1' : level >= 6 ? '#cbd5e1' : '#c6bfb0';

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

    const renderBody = () => {
      if (level === 0) {
        return (
          <g>
            {/* Arco de terreno livre sobre a areia da praça */}
            <path
              d={annularArcPath(a0, a1, RX_INNER + 4, RY_INNER + 2, RX_INNER + 54, RY_INNER + 28, 0, 0)}
              fill="#d8c39e"
              fillOpacity="0.45"
              stroke={active ? '#f59e0b' : '#8b7355'}
              strokeWidth={active ? '3' : '1.8'}
              strokeDasharray="7 5"
            />
            {/* Estacas fofas de madeira marcando o lote */}
            {[a0 + 6, midA, a1 - 6].map((ang, idx) => {
              const [sx, sy] = ePt(ang, RX_INNER + 50, RY_INNER + 26, 0);
              return (
                <rect
                  key={idx}
                  x={sx - 2.5}
                  y={sy - 9}
                  width="5"
                  height="10"
                  rx="1.5"
                  fill="#a16207"
                  stroke={INK}
                  strokeWidth="1.2"
                />
              );
            })}
          </g>
        );
      }

      // 1. Degraus curvos concêntricos (subindo do gramado para a borda externa)
      const tiers = [];
      for (let i = 0; i < tierCount; i++) {
        const t0 = i / tierCount;
        const t1 = (i + 1) / tierCount;
        const rInX = RX_INNER + (rxOut - RX_INNER) * t0;
        const rInY = RY_INNER + (ryOut - RY_INNER) * t0;
        const rOutX = RX_INNER + (rxOut - RX_INNER) * t1;
        const rOutY = RY_INNER + (ryOut - RY_INNER) * t1;
        const z0 = h * t0;
        const z1 = h * t1;

        const isMidConcourse = level >= 7 && i === Math.floor(tierCount / 2);
        const isVipGlassBand = level >= 8 && i === Math.floor(tierCount / 2) + 1;

        const fill = isMidConcourse
          ? '#273449'
          : isVipGlassBand
            ? '#38bdf8'
            : i % 2 === 0
              ? seatMain
              : mixHex(seatMain, '#ffffff', 0.2);

        tiers.push(
          <g key={i}>
            {/* Espelho vertical de cada degrau para dar profundidade 3D real */}
            {!isFrontArc && (
              <path
                d={curvedWallPath(a0, a1, rInX, rInY, z0, z1)}
                fill={seatShade}
                stroke={INK}
                strokeWidth="0.9"
              />
            )}
            {/* Superfície curva do degrau */}
            <path
              d={annularArcPath(a0, a1, rInX, rInY, rOutX, rOutY, z1, z1)}
              fill={fill}
              stroke={INK}
              strokeWidth="1.05"
            />
          </g>,
        );
      }

      // 2. Paredes radiais laterais (tampas 3D nas extremidades a0 e a1 do setor)
      const sideCap = (ang: number, shade: string) => {
        const pInBot = ePt(ang, RX_INNER, RY_INNER, 0);
        const pOutBot = ePt(ang, rxOut, ryOut, 0);
        const pOutTop = ePt(ang, rxOut, ryOut, h);
        const pInTop = ePt(ang, RX_INNER, RY_INNER, Math.max(4, h * 0.14));
        return (
          <polygon
            points={`${fmtPt(pInBot)} ${fmtPt(pOutBot)} ${fmtPt(pOutTop)} ${fmtPt(pInTop)}`}
            fill={shade}
            stroke={INK}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        );
      };

      // 3. Fachada externa curva (muito visível nos setores frontais e laterais!)
      const renderExteriorShell = () => (
        <g>
          {/* Sombra curva macia na praça */}
          <path
            d={annularArcPath(a0, a1, rxOut - 4, ryOut - 2, rxOut + 12, ryOut + 8, 0, 0)}
            fill="rgba(30,41,59,0.22)"
          />
          {/* Parede cilíndrica externa principal */}
          <path
            d={curvedWallPath(a0, a1, rxOut, ryOut, 0, h)}
            fill={isFrontArc ? facadeMain : facadeDark}
            stroke={INK}
            strokeWidth="2"
          />
          {/* Faixa curva colorida do clube na fachada (N4+) */}
          {level >= 4 && (
            <path
              d={curvedWallPath(a0, a1, rxOut + 0.5, ryOut + 0.3, h * 0.56, h * 0.78)}
              fill={primary}
              stroke={INK}
              strokeWidth="1.3"
            />
          )}
          {/* Janelas panorâmicas curvas de vidro na fachada externa (N8+) */}
          {level >= 8 && (
            <path
              d={curvedWallPath(a0 + 3, a1 - 3, rxOut + 0.8, ryOut + 0.5, h * 0.14, h * 0.48)}
              fill="#7dd3fc"
              fillOpacity="0.9"
              stroke="#0284c7"
              strokeWidth="1.4"
            />
          )}
          {/* Pilares externos curvos (N5+) */}
          {level >= 5 &&
            [0.2, 0.5, 0.8].map((frac, idx) => {
              const ang = a0 + (a1 - a0) * frac;
              const pBot = ePt(ang, rxOut + 1, ryOut + 0.5, 0);
              const pTop = ePt(ang, rxOut + 1, ryOut + 0.5, h);
              return (
                <line
                  key={idx}
                  x1={pBot[0]}
                  y1={pBot[1]}
                  x2={pTop[0]}
                  y2={pTop[1]}
                  stroke={INK}
                  strokeWidth="2.4"
                  strokeOpacity="0.45"
                />
              );
            })}
        </g>
      );

      // 4. Túneis arqueados & escadarias radiais (N2+ nos setores traseiros/laterais)
      const renderVomitoriesAndStairs = () => {
        if (isFrontArc || level < 2) return null;
        const angles = level >= 4 ? [a0 + 11, midA, a1 - 11] : [a0 + 13, a1 - 13];
        return (
          <g>
            {angles.map((ang, idx) => {
              const [vx, vy] = ePt(ang, RX_INNER + (rxOut - RX_INNER) * 0.32, RY_INNER + (ryOut - RY_INNER) * 0.32, h * 0.28);
              const pStair0 = ePt(ang, RX_INNER + 4, RY_INNER + 2, 3);
              const pStair1 = ePt(ang, rxOut - 6, ryOut - 3, h);
              return (
                <g key={idx}>
                  {level >= 3 && (
                    <line
                      x1={pStair0[0]}
                      y1={pStair0[1]}
                      x2={pStair1[0]}
                      y2={pStair1[1]}
                      stroke="#fef08a"
                      strokeWidth="3.2"
                      strokeOpacity="0.65"
                      strokeLinecap="round"
                    />
                  )}
                  {/* Arco escuro do túnel de entrada */}
                  <path
                    d={`M ${vx - 6} ${vy + 4} L ${vx - 6} ${vy - 3} A 6 5 0 0 1 ${vx + 6} ${vy - 3} L ${vx + 6} ${vy + 4} Z`}
                    fill="#1e293b"
                    stroke="#f1f5f9"
                    strokeWidth="1.2"
                  />
                </g>
              );
            })}
          </g>
        );
      };

      // 5. Anel de Camarotes VIP em Vidro Curvo (N8+)
      const renderVipGlassRing = () => {
        if (level < 8) return null;
        const vipH = isFrontArc ? 9 : 16;
        return (
          <g>
            <path
              d={curvedWallPath(a0, a1, rxOut - 4, ryOut - 2, h, h + vipH)}
              fill="#38bdf8"
              fillOpacity="0.92"
              stroke={INK}
              strokeWidth="1.6"
            />
            <path
              d={annularArcPath(a0, a1, rxOut - 18, ryOut - 10, rxOut - 3, ryOut - 2, h + vipH, h + vipH)}
              fill="#bae6fd"
              stroke={INK}
              strokeWidth="1.4"
            />
          </g>
        );
      };

      // 6. Cobertura Curva / Teto Aerodinâmico Monumental (N6 → N10)
      const renderCurvedCanopy = () => {
        if (level < 6) return null;
        const baseZ = h + (level >= 8 ? (isFrontArc ? 9 : 16) : 0);
        const zOuter = baseZ + (level >= 9 ? (isFrontArc ? 7 : 12) : isFrontArc ? 5 : 9);
        const zInner =
          level >= 9 ? zOuter + (isFrontArc ? 4 : 8) : zOuter - (isFrontArc ? 2 : 3);
        const coverage =
          level >= 10 ? 0.86 : level >= 9 ? 0.78 : level >= 8 ? 0.7 : level >= 7 ? 0.6 : 0.48;

        const roofInX = rxOut - (rxOut - RX_INNER) * coverage;
        const roofInY = ryOut - (ryOut - RY_INNER) * coverage;

        const canopyFill =
          level >= 10
            ? '#ffffff'
            : level >= 8
              ? '#e0f2fe'
              : level >= 7
                ? '#f1f5f9'
                : '#cbd5e1';

        return (
          <g>
            {/* Pilares curvos de suporte da marquise */}
            {!isFrontArc &&
              [a0 + 6, midA, a1 - 6].map((ang, idx) => {
                const pb = ePt(ang, rxOut - 3, ryOut - 2, baseZ);
                const pt = ePt(ang, rxOut - 3, ryOut - 2, zOuter);
                return (
                  <line
                    key={idx}
                    x1={pb[0]}
                    y1={pb[1]}
                    x2={pt[0]}
                    y2={pt[1]}
                    stroke={INK}
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                );
              })}

            {/* Casca curva da cobertura */}
            <path
              d={annularArcPath(a0, a1, roofInX, roofInY, rxOut + 4, ryOut + 2, zInner, zOuter)}
              fill={canopyFill}
              fillOpacity={isFrontArc ? 0.86 : 0.96}
              stroke={INK}
              strokeWidth="2"
              strokeLinejoin="round"
            />

            {/* Claraboia curva azul translúcida (N9–N10) */}
            {level >= 9 && (
              <path
                d={annularArcPath(
                  a0 + 4,
                  a1 - 4,
                  roofInX + 10,
                  roofInY + 5,
                  rxOut - 10,
                  ryOut - 5,
                  zInner + 1,
                  zOuter + 1,
                )}
                fill="#7dd3fc"
                fillOpacity={level >= 10 ? 0.52 : 0.34}
                stroke="#0284c7"
                strokeWidth="1.3"
              />
            )}

            {/* Nervuras estruturais radiais do teto (N7+) */}
            {level >= 7 &&
              [0.25, 0.5, 0.75].map((frac, idx) => {
                const ang = a0 + (a1 - a0) * frac;
                const p0 = ePt(ang, roofInX, roofInY, zInner + 0.5);
                const p1 = ePt(ang, rxOut + 3, ryOut + 2, zOuter + 0.5);
                return (
                  <line
                    key={idx}
                    x1={p0[0]}
                    y1={p0[1]}
                    x2={p1[0]}
                    y2={p1[1]}
                    stroke={level >= 10 ? primary : '#64748b'}
                    strokeWidth={level >= 10 ? '2.4' : '1.5'}
                  />
                );
              })}

            {/* Borda LED luminosa na cor do clube/ouro (N8+) */}
            <path
              d={annularArcPath(a0, a1, roofInX, roofInY, rxOut + 4, ryOut + 2, zInner, zOuter)}
              fill="none"
              stroke={level >= 10 ? accent : level >= 8 ? '#38bdf8' : primary}
              strokeWidth={level >= 10 ? '3.4' : '2.2'}
              strokeLinejoin="round"
            />
          </g>
        );
      };

      // 7. Torres Espirais Douradas & Refletores Curvos nos 4 setores diagonais (N7–N10)
      const renderCornerTower = () => {
        if (!isCornerArc || level < 7) return null;
        const [tx, ty] = ePt(midA, rxOut + 6, ryOut + 3, 0);
        const towerTopY = ty - h - (level >= 9 ? 18 : 10);

        return (
          <g>
            {/* Torre cilíndrica espiral dourada (inspirada na Imagem 1 do Bola Social Soccer!) no N9–N10 */}
            {level >= 9 && (
              <g>
                <rect
                  x={tx - 14}
                  y={towerTopY}
                  width="28"
                  height={ty - towerTopY}
                  rx="11"
                  fill="#facc15"
                  stroke={INK}
                  strokeWidth="2.2"
                />
                {Array.from({ length: 6 }).map((_, idx) => {
                  const ly = towerTopY + 12 + idx * ((ty - towerTopY - 18) / 6);
                  return (
                    <path
                      key={idx}
                      d={`M ${tx - 13} ${ly} Q ${tx} ${ly + 5} ${tx + 13} ${ly}`}
                      fill="none"
                      stroke="#a16207"
                      strokeWidth="2.2"
                    />
                  );
                })}
                <ellipse
                  cx={tx}
                  cy={towerTopY + 3}
                  rx="14"
                  ry="5.5"
                  fill="#fef08a"
                  stroke={INK}
                  strokeWidth="1.8"
                />
              </g>
            )}

            {/* Mastro curvo de refletor de estádio (N7+) */}
            <g transform={`translate(${tx}, ${towerTopY})`}>
              <path
                d="M 0 0 Q 2 -18 0 -30"
                fill="none"
                stroke={INK}
                strokeWidth="4.6"
                strokeLinecap="round"
              />
              <path
                d="M 0 0 Q 2 -18 0 -30"
                fill="none"
                stroke="#f1f5f9"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <rect
                x="-15"
                y="-40"
                width="30"
                height="12"
                rx="5"
                fill="#fef08a"
                stroke={INK}
                strokeWidth="2"
              />
              {[-8, 0, 8].map((lx) => (
                <circle key={lx} cx={lx} cy="-34" r="2.2" fill="#ffffff" />
              ))}
              {level >= 10 && (
                <polygon
                  points="-15,-40 15,-40 34,-86 -34,-86"
                  fill="#fef08a"
                  fillOpacity="0.22"
                />
              )}
            </g>
          </g>
        );
      };

      // 8. Bandeirinhas curvas tremulando no topo (N4–N5)
      const renderFlags = () => {
        if (level < 4 || level > 5 || isFrontArc) return null;
        return (
          <g>
            {[a0 + 10, midA, a1 - 10].map((ang, idx) => {
              const [fx, fy] = ePt(ang, rxOut - 3, ryOut - 2, h);
              return (
                <g key={idx} transform={`translate(${fx}, ${fy})`}>
                  <line x1="0" y1="0" x2="0" y2="-18" stroke={INK} strokeWidth="2" />
                  <path
                    d="M 0 -18 Q 8 -16 16 -13 Q 8 -9 0 -8 Z"
                    fill={idx % 2 === 0 ? primary : accent}
                    stroke={INK}
                    strokeWidth="1.2"
                  />
                </g>
              );
            })}
          </g>
        );
      };

      return (
        <g>
          {isFrontArc ? (
            <>
              {sideCap(a0, facadeDark)}
              {sideCap(a1, facadeDark)}
              {tiers}
              {renderExteriorShell()}
              {renderVipGlassRing()}
              {renderCurvedCanopy()}
              {renderCornerTower()}
            </>
          ) : (
            <>
              {renderExteriorShell()}
              {sideCap(a0, seatShade)}
              {sideCap(a1, seatShade)}
              {tiers}
              {renderVomitoriesAndStairs()}
              {renderFlags()}
              {renderVipGlassRing()}
              {renderCurvedCanopy()}
              {renderCornerTower()}
            </>
          )}
        </g>
      );
    };

    return (
      <g
        key={sector}
        onClick={() => onSelect({ kind: 'stand', sector })}
        onMouseEnter={() => setStandHover(sector, pinX, pinY)}
        onMouseLeave={() => setHovered(null)}
        className="cursor-pointer"
        style={{
          filter: active ? 'drop-shadow(0 0 10px rgba(251,191,36,0.95))' : undefined,
        }}
      >
        {renderBody()}

        {/* Contorno dourado de seleção */}
        {active && level > 0 && (
          <path
            d={annularArcPath(a0, a1, RX_INNER, RY_INNER, rxOut, ryOut, 0, h)}
            fill="#fbbf24"
            fillOpacity="0.14"
            stroke="#fbbf24"
            strokeWidth="3"
          />
        )}

        {/* Pin compacto de nível */}
        <g transform={`translate(${pinX}, ${pinY})`}>
          <rect
            x="-18"
            y="-10"
            width="36"
            height="20"
            rx="10"
            fill={active ? '#fbbf24' : level === 0 ? 'rgba(30,41,59,0.78)' : '#1e293b'}
            stroke={active ? '#ffffff' : level >= 8 ? '#38bdf8' : level === 0 ? '#e2e8f0' : '#4ade80'}
            strokeWidth="2"
          />
          <text
            x="0"
            y="3.5"
            textAnchor="middle"
            fill={active ? '#0f172a' : '#ffffff'}
            fontSize="10.5"
            fontWeight="900"
          >
            {level === 0 ? '+' : `N${level}`}
          </text>
        </g>
      </g>
    );
  };

  /**
   * GRAMADO EVOLUTIVO NO CENTRO DO ESTÁDIO OVAL (N1 → N10)
   * No Nível 1 encaixa perfeitamente no miolo dos 8 sprites de estadio_campo_nivel_1.png
   * (alinhado aos gols Norte/Sul e linhas laterais Leste/Oeste, sem gols duplicados!).
   */
  const renderLv1IntegratedPitch = () => {
    const pitchLevel = club.complex.pitchAndLighting;
    const active = isSelectedFacility('pitchAndLighting');

    const baseFill =
      pitchLevel <= 2
        ? '#77a436'
        : pitchLevel <= 4
          ? '#56a62c'
          : pitchLevel <= 6
            ? '#42a32d'
            : '#2fa438';

    // Área retangular interna que conecta exatamente às linhas brancas das 8 arquibancadas
    const x0 = 594;
    const x1 = 918;
    const y0 = 382;
    const y1 = 516;
    const midX = (x0 + x1) / 2;
    const midY = (y0 + y1) / 2;

    return (
      <g
        onClick={() => onSelect({ kind: 'facility', key: 'pitchAndLighting' })}
        onMouseEnter={() => setFacilityHover('pitchAndLighting', midX, midY - 8)}
        onMouseLeave={() => setHovered(null)}
        className="cursor-pointer"
      >
        {/* Solo contínuo preenchendo toda a bacia interna sob as bordas das 8 arquibancadas (zero areia exposta!) */}
        <rect
          x={x0 - 24}
          y={y0 - 16}
          width={x1 - x0 + 48}
          height={y1 - y0 + 32}
          rx="28"
          fill={pitchLevel <= 2 ? '#b99559' : '#4a8e27'}
        />

        {/* Tapete do campo */}
        <rect
          x={x0}
          y={y0}
          width={x1 - x0}
          height={y1 - y0}
          rx="8"
          fill={baseFill}
          stroke={active ? '#fbbf24' : 'none'}
          strokeWidth={active ? '3.5' : '0'}
        />

        {/* Textura cartoonesca conforme nível do gramado */}
        {pitchLevel <= 2 ? (
          /* N1–N2: Barro & tufos orgânicos na mesma paleta de estadio_campo_nivel_1.png */
          <g>
            {/* Faixas de grama mais clara / ondulada */}
            <path
              d="M 602 412 Q 660 398 720 414 T 840 410 T 912 416 L 912 436 Q 850 426 790 438 T 665 432 T 602 440 Z"
              fill="#88b642"
              fillOpacity="0.62"
            />
            <path
              d="M 602 464 Q 675 452 745 468 T 870 462 T 912 470 L 912 492 Q 845 480 780 494 T 650 486 T 602 496 Z"
              fill="#88b642"
              fillOpacity="0.58"
            />
            {/* Manchas orgânicas de terra batida (áreas dos gols e círculo central) */}
            <ellipse cx={midX} cy={midY} rx="34" ry="18" fill="#c29c60" fillOpacity="0.82" />
            <ellipse cx={midX} cy={y0 + 16} rx="46" ry="16" fill="#c29c60" fillOpacity="0.85" />
            <ellipse cx={midX} cy={y1 - 16} rx="46" ry="16" fill="#c29c60" fillOpacity="0.85" />
            <ellipse cx={x0 + 52} cy={midY - 22} rx="28" ry="12" fill="#ba9458" fillOpacity="0.72" />
            <ellipse cx={x1 - 54} cy={midY + 20} rx="30" ry="13" fill="#ba9458" fillOpacity="0.72" />
            <ellipse cx={x0 + 68} cy={y1 - 24} rx="22" ry="9" fill="#c4a064" fillOpacity="0.65" />
            <ellipse cx={x1 - 70} cy={y0 + 26} rx="24" ry="10" fill="#c4a064" fillOpacity="0.65" />
          </g>
        ) : pitchLevel <= 4 ? null : pitchLevel <= 6 ? (
          /* N5–N6: Listras horizontais aparadas */
          <g>
            {[0, 2, 4, 6].map((row) => (
              <rect
                key={row}
                x={x0}
                y={y0 + (row / 8) * (y1 - y0)}
                width={x1 - x0}
                height={(1 / 8) * (y1 - y0)}
                fill="#86efac"
                fillOpacity="0.2"
              />
            ))}
          </g>
        ) : (
          /* N7–N10: Xadrez profissional */
          <g>
            {Array.from({ length: 10 }).map((_, c) =>
              Array.from({ length: 5 }).map((__, r) =>
                (c + r) % 2 === 0 ? (
                  <rect
                    key={`${c}-${r}`}
                    x={x0 + (c / 10) * (x1 - x0)}
                    y={y0 + (r / 5) * (y1 - y0)}
                    width={(x1 - x0) / 10}
                    height={(y1 - y0) / 5}
                    fill="#86efac"
                    fillOpacity={pitchLevel >= 9 ? 0.28 : 0.2}
                  />
                ) : null,
              ),
            )}
          </g>
        )}

        {/* Marcações de cal brancas alinhadas aos gols Norte/Sul e laterais das arquibancadas */}
        <g
          fill="none"
          stroke={pitchLevel <= 2 ? 'rgba(247,243,230,0.82)' : 'rgba(255,255,255,0.95)'}
          strokeWidth={pitchLevel <= 2 ? '2.4' : '2.2'}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Contorno do gramado conectando às linhas das arquibancadas */}
          <rect x={x0 + 8} y={y0 + 4} width={x1 - x0 - 16} height={y1 - y0 - 8} />

          {/* Linha de meio-campo horizontal */}
          <line x1={x0 + 8} y1={midY} x2={x1 - 8} y2={midY} />

          {/* Círculo central */}
          <ellipse cx={midX} cy={midY} rx="36" ry="20" />
          <circle cx={midX} cy={midY} r="2.8" fill="#f7f3e6" />

          {/* Grande área Norte (conectada ao gol da arquibancada Norte) */}
          <rect x={midX - 64} y={y0 + 4} width="128" height="32" />
          <rect x={midX - 30} y={y0 + 4} width="60" height="14" />
          <path d={`M ${midX - 24} ${y0 + 36} A 26 12 0 0 0 ${midX + 24} ${y0 + 36}`} />

          {/* Grande área Sul (conectada ao gol da arquibancada Sul) */}
          <rect x={midX - 64} y={y1 - 36} width="128" height="32" />
          <rect x={midX - 30} y={y1 - 18} width="60" height="14" />
          <path d={`M ${midX - 24} ${y1 - 36} A 26 12 0 0 1 ${midX + 24} ${y1 - 36}`} />
        </g>
      </g>
    );
  };

  const renderPitch = () => {
    const pitchLevel = club.complex.pitchAndLighting;
    const active = isSelectedFacility('pitchAndLighting');

    const anyLv1Stand = Object.values(stands).some((lvl) => lvl === 1);
    if (anyLv1Stand) {
      return renderLv1IntegratedPitch();
    }

    const baseGrass =
      pitchLevel <= 2
        ? '#74a82a'
        : pitchLevel <= 4
          ? '#4ea828'
          : pitchLevel <= 6
            ? '#3da32b'
            : '#28a73a';

    // Campo em leve perspectiva trapezoidal dentro da bacia oval
    const topW = 114;
    const botW = 134;
    const topY = SCY - 52;
    const botY = SCY + 54;

    const fieldPoly = `${SCX - topW},${topY} ${SCX + topW},${topY} ${SCX + botW},${botY} ${SCX - botW},${botY}`;

    const renderTurfPattern = () => {
      if (pitchLevel <= 2) {
        // Terrão / manchas de barro características
        return (
          <g opacity="0.65">
            <ellipse cx={SCX - 88} cy={SCY + 2} rx="24" ry="13" fill="#b07d3c" />
            <ellipse cx={SCX + 88} cy={SCY + 2} rx="24" ry="13" fill="#b07d3c" />
            <ellipse cx={SCX} cy={SCY + 2} rx="20" ry="10" fill="#a67234" />
            <ellipse cx={SCX - 34} cy={SCY + 28} rx="15" ry="7" fill="#b07d3c" />
            <ellipse cx={SCX + 42} cy={SCY - 24} rx="14" ry="7" fill="#a67234" />
          </g>
        );
      }

      if (pitchLevel <= 4) return null;

      if (pitchLevel <= 6) {
        // Listras verticais aparadas
        const stripes = [];
        const cols = 8;
        for (let i = 0; i < cols; i += 2) {
          const f0 = i / cols;
          const f1 = (i + 1) / cols;
          const xt0 = SCX - topW + f0 * topW * 2;
          const xt1 = SCX - topW + f1 * topW * 2;
          const xb0 = SCX - botW + f0 * botW * 2;
          const xb1 = SCX - botW + f1 * botW * 2;
          stripes.push(
            <polygon
              key={i}
              points={`${xt0},${topY} ${xt1},${topY} ${xb1},${botY} ${xb0},${botY}`}
              fill="#6ee7b7"
              fillOpacity="0.22"
            />,
          );
        }
        return <g>{stripes}</g>;
      }

      if (pitchLevel <= 8) {
        // Xadrez profissional
        const tiles = [];
        const cols = 10;
        const rows = 5;
        for (let r = 0; r < rows; r++) {
          const ry0 = r / rows;
          const ry1 = (r + 1) / rows;
          const y0 = topY + ry0 * (botY - topY);
          const y1 = topY + ry1 * (botY - topY);
          const w0 = topW + ry0 * (botW - topW);
          const w1 = topW + ry1 * (botW - topW);
          for (let c = 0; c < cols; c++) {
            if ((c + r) % 2 === 0) {
              const cf0 = c / cols;
              const cf1 = (c + 1) / cols;
              tiles.push(
                <polygon
                  key={`${c}-${r}`}
                  points={`${SCX - w0 + cf0 * w0 * 2},${y0} ${SCX - w0 + cf1 * w0 * 2},${y0} ${SCX - w1 + cf1 * w1 * 2},${y1} ${SCX - w1 + cf0 * w1 * 2},${y1}`}
                  fill="#86efac"
                  fillOpacity="0.24"
                />,
              );
            }
          }
        }
        return <g>{tiles}</g>;
      }

      // N9–N10: Padrão Ondulado FIFA (homenagem direta à Imagem 1 do Bola Social Soccer!)
      return (
        <g clipPath="url(#pitchClip)">
          {Array.from({ length: 9 }).map((_, idx) => {
            const x = SCX - 135 + idx * 32;
            return (
              <path
                key={idx}
                d={`M ${x} ${topY - 8} Q ${x + 12} ${topY + 18} ${x} ${SCY} T ${x} ${botY + 8}`}
                fill="none"
                stroke="#86efac"
                strokeWidth="12"
                strokeOpacity="0.28"
              />
            );
          })}
        </g>
      );
    };

    return (
      <g
        onClick={() => onSelect({ kind: 'facility', key: 'pitchAndLighting' })}
        onMouseEnter={() => setFacilityHover('pitchAndLighting', SCX, SCY - 12)}
        onMouseLeave={() => setHovered(null)}
        className="cursor-pointer"
      >
        <defs>
          <clipPath id="pitchClip">
            <polygon points={fieldPoly} />
          </clipPath>
        </defs>

        {/* Bacia oval gramada completa */}
        <ellipse
          cx={SCX}
          cy={SCY}
          rx={RX_INNER + 2}
          ry={RY_INNER + 1}
          fill={pitchLevel <= 2 ? '#8fb34c' : '#3d9929'}
          stroke={active ? '#fbbf24' : INK}
          strokeWidth={active ? '3.5' : '1.8'}
        />

        {/* Campo de jogo principal */}
        <polygon points={fieldPoly} fill={baseGrass} />
        {renderTurfPattern()}

        {/* Linhas brancas nítidas */}
        <g
          fill="none"
          stroke={pitchLevel <= 2 ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.95)'}
          strokeWidth="2"
          strokeLinejoin="round"
        >
          <polygon points={fieldPoly} />
          <line x1={SCX} y1={topY} x2={SCX} y2={botY} />
          <ellipse cx={SCX} cy={SCY + 1} rx="24" ry="14" />
          {/* Grande área esquerda */}
          <polygon
            points={`${SCX - 119},${SCY - 26} ${SCX - 82},${SCY - 26} ${SCX - 84},${SCY + 28} ${SCX - 129},${SCY + 28}`}
          />
          {/* Pequena área esquerda */}
          <polygon
            points={`${SCX - 121},${SCY - 12} ${SCX - 106},${SCY - 12} ${SCX - 108},${SCY + 14} ${SCX - 126},${SCY + 14}`}
          />
          {/* Grande área direita */}
          <polygon
            points={`${SCX + 119},${SCY - 26} ${SCX + 82},${SCY - 26} ${SCX + 84},${SCY + 28} ${SCX + 129},${SCY + 28}`}
          />
          {/* Pequena área direita */}
          <polygon
            points={`${SCX + 121},${SCY - 12} ${SCX + 106},${SCY - 12} ${SCX + 108},${SCY + 14} ${SCX + 126},${SCY + 14}`}
          />
        </g>
        <circle cx={SCX} cy={SCY + 1} r="2.6" fill="#ffffff" />

        {/* Traves 3D com redes */}
        {[
          { gx: SCX - 124, back: SCX - 134 },
          { gx: SCX + 124, back: SCX + 134 },
        ].map((g, idx) => (
          <g key={idx}>
            <polygon
              points={`${g.gx},${SCY - 10} ${g.back},${SCY - 10} ${g.back},${SCY + 11} ${g.gx},${SCY + 11}`}
              fill="rgba(255,255,255,0.28)"
            />
            <polyline
              points={`${g.gx},${SCY - 10} ${g.gx},${SCY - 22} ${g.gx},${SCY - 1} ${g.gx},${SCY + 11}`}
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.4"
            />
            <polyline
              points={`${g.gx},${SCY - 22} ${g.back},${SCY - 19} ${g.back},${SCY + 2} ${g.gx},${SCY - 1}`}
              fill="none"
              stroke="rgba(255,255,255,0.75)"
              strokeWidth="1.4"
            />
          </g>
        ))}

        {/* Refletores leves de campo quando Gramado >= N5 */}
        {pitchLevel >= 5 &&
          [
            [SCX - 142, SCY - 58],
            [SCX + 142, SCY - 58],
          ].map(([fx, fy], idx) => (
            <g key={idx} transform={`translate(${fx}, ${fy})`}>
              <line x1="0" y1="0" x2="0" y2="-28" stroke={INK} strokeWidth="3.2" />
              <line x1="0" y1="0" x2="0" y2="-28" stroke="#e2e8f0" strokeWidth="1.6" />
              <rect
                x="-9"
                y="-34"
                width="18"
                height="7"
                rx="3"
                fill="#fef08a"
                stroke={INK}
                strokeWidth="1.5"
              />
              {pitchLevel >= 8 && (
                <ellipse cx="0" cy="-30" rx="18" ry="8" fill="#fef08a" fillOpacity="0.32" />
              )}
            </g>
          ))}
      </g>
    );
  };

  /**
   * CENTRO DE TREINAMENTO (CT) — Encaixado perfeitamente nos lotes cercados de branco
   * no canto SUPERIOR ESQUERDO do background.jpeg!
   */
  const renderTrainingCenter = () => {
    const level = club.complex.trainingCenter;
    const active = isSelectedFacility('trainingCenter');
    // Centro do lote cercado esquerdo (x=165..455, y=250..415)
    const cx = 315;
    const cy = 330;

    return (
      <g
        onClick={() => onSelect({ kind: 'facility', key: 'trainingCenter' })}
        onMouseEnter={() => setFacilityHover('trainingCenter', cx, cy - 35)}
        onMouseLeave={() => setHovered(null)}
        className="cursor-pointer"
        style={{
          filter: active ? 'drop-shadow(0 0 10px rgba(251,191,36,0.95))' : undefined,
        }}
      >
        {/* Campo de treino principal alinhado paralelamente à cerca branca do background */}
        <g transform={`translate(${cx}, ${cy})`}>
          <polygon
            points="-118,-10 10,-66 116,-8 -12,50"
            fill={level <= 2 ? '#c7aa74' : level <= 5 ? '#55b032' : '#2fb844'}
            stroke={active ? '#fbbf24' : '#ffffff'}
            strokeWidth={active ? '3.5' : '2'}
            strokeLinejoin="round"
          />
          {/* Linhas brancas do campinho */}
          <polygon
            points="-100,-9 8,-55 98,-7 -10,40"
            fill="none"
            stroke="rgba(255,255,255,0.9)"
            strokeWidth="1.8"
          />
          <line x1="-54" y1="16" x2="52" y2="-32" stroke="rgba(255,255,255,0.9)" strokeWidth="1.8" />
          <ellipse cx="0" cy="-7" rx="16" ry="9" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="1.6" />

          {/* Bonequinhos cartoon treinando + bola */}
          {[
            [-36, -6, primary],
            [-8, 12, '#facc15'],
            [26, -12, primary],
            [42, 8, '#fb923c'],
          ].map(([px, py, col], idx) => (
            <g key={idx} transform={`translate(${px}, ${py})`}>
              <ellipse cx="0" cy="4" rx="5.5" ry="2.5" fill="rgba(30,41,59,0.28)" />
              <circle cx="0" cy="-2" r="5.2" fill={col as string} stroke={INK} strokeWidth="1.6" />
              <circle cx="-1.5" cy="-4" r="1.6" fill="#ffffff" fillOpacity="0.6" />
            </g>
          ))}

          {/* Prédio curvo da Academia de Treino (N2 → N10) */}
          {level >= 2 && (
            <g transform="translate(-48, -42)">
              {/* Sombra suave */}
              <ellipse cx="4" cy="14" rx={level >= 6 ? 44 : 32} ry="14" fill="rgba(30,41,59,0.24)" />
              {/* Corpo arredondado da academia */}
              <rect
                x={level >= 6 ? -38 : -26}
                y={-18 - level * 3.5}
                width={level >= 6 ? 76 : 52}
                height={30 + level * 3.5}
                rx="12"
                fill="#fffbeb"
                stroke={INK}
                strokeWidth="2.2"
              />
              {/* Telhado curvo em abóbada na cor do clube */}
              <path
                d={`M ${level >= 6 ? -42 : -30} ${-14 - level * 3.5} Q 0 ${-38 - level * 4} ${level >= 6 ? 42 : 30} ${-14 - level * 3.5} Z`}
                fill={level >= 8 ? '#38bdf8' : primary}
                stroke={INK}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              {/* Janelas arqueadas cartoon */}
              <rect
                x={level >= 6 ? -26 : -16}
                y={-6 - level * 2}
                width={level >= 6 ? 52 : 32}
                height="13"
                rx="6"
                fill="#7dd3fc"
                stroke={INK}
                strokeWidth="1.6"
              />
              {/* Bandeirinha do clube no telhado (N5+) */}
              {level >= 5 && (
                <g transform={`translate(0, ${-28 - level * 3.8})`}>
                  <line x1="0" y1="0" x2="0" y2="-16" stroke={INK} strokeWidth="2" />
                  <path
                    d="M 0 -16 Q 9 -14 16 -10 Q 9 -7 0 -6 Z"
                    fill={accent}
                    stroke={INK}
                    strokeWidth="1.2"
                  />
                </g>
              )}
            </g>
          )}
        </g>

        {/* Expansão do CT para o 2º campo cercado superior (N5+)! */}
        {level >= 5 && (
          <g transform="translate(525, 232)">
            <polygon
              points="-90,-6 -4,-48 92,-4 6,42"
              fill={level >= 8 ? '#22c55e' : '#4ade80'}
              fillOpacity="0.92"
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <polygon
              points="-76,-5 -3,-39 78,-3 5,34"
              fill="none"
              stroke="rgba(255,255,255,0.9)"
              strokeWidth="1.6"
            />
            <line x1="-38" y1="16" x2="38" y2="-21" stroke="rgba(255,255,255,0.9)" strokeWidth="1.6" />
            {level >= 8 && (
              /* Domo coberto de treino tático indoor no N8+ */
              <g transform="translate(8, -14)">
                <ellipse cx="0" cy="8" rx="34" ry="13" fill="rgba(30,41,59,0.22)" />
                <path
                  d="M -32 6 A 32 24 0 0 1 32 6 Z"
                  fill="#e0f2fe"
                  stroke={INK}
                  strokeWidth="2.2"
                />
                <path
                  d="M -18 -2 A 20 14 0 0 1 12 -12"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </g>
            )}
          </g>
        )}

        {/* Pin do CT */}
        <g transform={`translate(${cx}, ${cy + 58})`}>
          <rect
            x="-40"
            y="-12"
            width="80"
            height="23"
            rx="11.5"
            fill={active ? '#fbbf24' : '#1e293b'}
            stroke={active ? '#ffffff' : '#fbbf24'}
            strokeWidth="2.2"
          />
          <text
            x="0"
            y="3.5"
            textAnchor="middle"
            fill={active ? '#0f172a' : '#ffffff'}
            fontSize="11.5"
            fontWeight="900"
          >
            CT • N{level}
          </text>
        </g>
      </g>
    );
  };

  /**
   * DEPARTAMENTO MÉDICO & FISIOTERAPIA (DM) — Lote cercado por arbustos no
   * CANTO INFERIOR ESQUERDO do background.jpeg!
   * Design 100% curvo e cartoonesco (tenda → clínica arredondada → domo de vidro → complexo duplo com heliponto).
   */
  const renderMedicalDept = () => {
    const level = club.complex.medicalDept;
    const active = isSelectedFacility('medicalDept');
    // Centro exato do jardim cercado por arbustos no canto inferior esquerdo!
    const cx = 216;
    const cy = 574;

    return (
      <g
        onClick={() => onSelect({ kind: 'facility', key: 'medicalDept' })}
        onMouseEnter={() => setFacilityHover('medicalDept', cx, cy - 55)}
        onMouseLeave={() => setHovered(null)}
        className="cursor-pointer"
        style={{
          filter: active ? 'drop-shadow(0 0 10px rgba(251,191,36,0.95))' : undefined,
        }}
      >
        <g transform={`translate(${cx}, ${cy})`}>
          {/* Pátio arredondado claro dentro dos arbustos */}
          <ellipse
            cx="0"
            cy="14"
            rx="84"
            ry="44"
            fill="#f1f5f9"
            fillOpacity="0.88"
            stroke={active ? '#fbbf24' : '#94a3b8'}
            strokeWidth={active ? '3.5' : '2'}
          />

          {level <= 2 ? (
            /* N1–N2: Tenda médica curva listrada de vermelho e branco */
            <g>
              <ellipse cx="0" cy="8" rx="46" ry="22" fill="rgba(30,41,59,0.2)" />
              <path
                d="M -42 6 L -42 -22 Q 0 -58 42 -22 L 42 6 Q 0 18 -42 6 Z"
                fill="#ffffff"
                stroke={INK}
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              {/* Faixas vermelhas curvas da tenda */}
              <path
                d="M -42 -22 Q 0 -58 42 -22 Q 0 -10 -42 -22 Z"
                fill="#ef4444"
                stroke={INK}
                strokeWidth="2"
              />
              {/* Entrada arqueada */}
              <path
                d="M -12 10 L -12 -8 A 12 10 0 0 1 12 -8 L 12 10 Z"
                fill="#cbd5e1"
                stroke={INK}
                strokeWidth="1.8"
              />
            </g>
          ) : level <= 5 ? (
            /* N3–N5: Clínica Esportiva Cartoon com telhado curvo e fachada simpática */
            <g>
              <ellipse cx="0" cy="12" rx="64" ry="28" fill="rgba(30,41,59,0.22)" />
              {/* Corpo arredondado da clínica */}
              <rect
                x="-56"
                y={-36 - level * 3}
                width="112"
                height={46 + level * 3}
                rx="18"
                fill="#ffffff"
                stroke={INK}
                strokeWidth="2.4"
              />
              {/* Telhado curvo coral-vermelho */}
              <path
                d={`M -62 ${-30 - level * 3} Q 0 ${-64 - level * 3.5} 62 ${-30 - level * 3} Q 0 ${-20 - level * 3} -62 ${-30 - level * 3} Z`}
                fill="#f43f5e"
                stroke={INK}
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              {/* Janelas curvas de vidro ciano */}
              <rect x="-42" y="-16" width="24" height="16" rx="8" fill="#7dd3fc" stroke={INK} strokeWidth="1.8" />
              <rect x="18" y="-16" width="24" height="16" rx="8" fill="#7dd3fc" stroke={INK} strokeWidth="1.8" />
              {/* Porta arqueada */}
              <path
                d="M -11 10 L -11 -10 A 11 10 0 0 1 11 -10 L 11 10 Z"
                fill="#38bdf8"
                stroke={INK}
                strokeWidth="1.8"
              />
            </g>
          ) : (
            /* N6–N10: Domo Curvo de Ciência Esportiva + Ala + Heliponto no N9-N10 */
            <g>
              <ellipse cx="0" cy="14" rx="76" ry="34" fill="rgba(30,41,59,0.24)" />

              {/* Ala lateral curva com Heliponto circular no N9–N10 */}
              <g transform="translate(40, 2)">
                <rect
                  x="-26"
                  y={-28 - level * 2}
                  width="56"
                  height={38 + level * 2}
                  rx="16"
                  fill="#f8fafc"
                  stroke={INK}
                  strokeWidth="2.2"
                />
                {level >= 9 && (
                  <g transform={`translate(2, ${-24 - level * 2})`}>
                    <ellipse
                      cx="0"
                      cy="0"
                      rx="22"
                      ry="11"
                      fill="#1e293b"
                      stroke="#facc15"
                      strokeWidth="2.4"
                    />
                    <text
                      x="0"
                      y="4.5"
                      textAnchor="middle"
                      fill="#facc15"
                      fontSize="13"
                      fontWeight="900"
                    >
                      H
                    </text>
                  </g>
                )}
              </g>

              {/* Grande Domo de Vidro Curvo */}
              <g transform="translate(-14, 6)">
                <ellipse cx="0" cy="4" rx={40 + level * 1.4} ry="21" fill="#cbd5e1" stroke={INK} strokeWidth="2.2" />
                <path
                  d={`M ${-(38 + level * 1.3)} 2 A ${38 + level * 1.3} ${36 + level * 1.5} 0 0 1 ${38 + level * 1.3} 2 Z`}
                  fill={level >= 9 ? '#38bdf8' : '#7dd3fc'}
                  stroke={INK}
                  strokeWidth="2.4"
                />
                {/* Nervuras curvas e brilho cartoon */}
                <path
                  d={`M ${-(22 + level)} ${-16 - level * 0.5} A 28 24 0 0 1 12 ${-30 - level}`}
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
                <path
                  d={`M 0 ${-(36 + level * 1.4)} Q 14 -14 14 2`}
                  fill="none"
                  stroke="#0369a1"
                  strokeWidth="1.6"
                  strokeOpacity="0.5"
                />
              </g>
            </g>
          )}

          {/* Ambulância fofa e arredondada estacionada na frente */}
          <g transform="translate(-52, 26)">
            <ellipse cx="0" cy="8" rx="22" ry="8" fill="rgba(30,41,59,0.22)" />
            <rect x="-18" y="-8" width="36" height="16" rx="7" fill="#ffffff" stroke={INK} strokeWidth="2" />
            <rect x="4" y="-5" width="11" height="8" rx="3" fill="#7dd3fc" stroke={INK} strokeWidth="1.4" />
            <rect x="-12" y="-1" width="10" height="3" rx="1" fill="#ef4444" />
            <circle cx="-4" cy="-10" r="3.2" fill="#ef4444" stroke={INK} strokeWidth="1.3" />
            <circle cx="-10" cy="8" r="4" fill="#1e293b" />
            <circle cx="10" cy="8" r="4" fill="#1e293b" />
          </g>

          {/* Medalhão gigante da Cruz Vermelha */}
          <g transform={`translate(${level >= 6 ? -14 : 0}, ${level <= 2 ? -28 : level <= 5 ? -36 - level * 2.5 : -24 - level})`}>
            <circle cx="0" cy="0" r="15" fill="#ffffff" stroke={INK} strokeWidth="2.2" />
            <rect x="-9" y="-3" width="18" height="6" rx="1.5" fill="#ef4444" />
            <rect x="-3" y="-9" width="6" height="18" rx="1.5" fill="#ef4444" />
          </g>

          {/* Pin do DM */}
          <g transform="translate(0, 56)">
            <rect
              x="-44"
              y="-12"
              width="88"
              height="23"
              rx="11.5"
              fill={active ? '#fbbf24' : '#1e293b'}
              stroke={active ? '#ffffff' : '#fb7185'}
              strokeWidth="2.2"
            />
            <text
              x="0"
              y="3.5"
              textAnchor="middle"
              fill={active ? '#0f172a' : '#ffffff'}
              fontSize="11.5"
              fontWeight="900"
            >
              DM • N{level}
            </text>
          </g>
        </g>
      </g>
    );
  };

  /**
   * PRÉDIO ADMINISTRATIVO & MARKETING (MKT) — Encaixado no lote gramado do
   * LADO DIREITO do background.jpeg (zero sobreposição com o estádio!).
   * Torre oval curva estilo cartoon + megapainel de patrocínio!
   */
  const renderMarketingHQ = () => {
    const level = club.complex.adminMarketing;
    const active = isSelectedFacility('adminMarketing');
    // Centro exato do lote gramado direito (x=1090..1345, y=405..575)
    const cx = 1226;
    const cy = 492;
    const sponsorName = club.sponsors[0]?.brandName.split(' ')[0] ?? club.shortName;
    const towerH = 26 + level * 11; // Cresce de quiosque simpático (37px) até torre curva de 136px!

    return (
      <g
        onClick={() => onSelect({ kind: 'facility', key: 'adminMarketing' })}
        onMouseEnter={() => setFacilityHover('adminMarketing', cx, cy - towerH - 22)}
        onMouseLeave={() => setHovered(null)}
        className="cursor-pointer"
        style={{
          filter: active ? 'drop-shadow(0 0 10px rgba(251,191,36,0.95))' : undefined,
        }}
      >
        <g transform={`translate(${cx}, ${cy})`}>
          {/* Base circular pavimentada dentro do lote direito */}
          <ellipse
            cx="0"
            cy="12"
            rx="72"
            ry="34"
            fill="#e2e8f0"
            fillOpacity="0.9"
            stroke={active ? '#fbbf24' : '#94a3b8'}
            strokeWidth={active ? '3.5' : '2'}
          />
          <ellipse cx="4" cy="14" rx="52" ry="22" fill="rgba(30,41,59,0.22)" />

          {/* Corpo cilíndrico / oval curvo da sede comercial */}
          <path
            d={`M -44 8 L -44 ${10 - towerH} A 44 19 0 0 1 44 ${10 - towerH} L 44 8 A 44 19 0 0 1 -44 8 Z`}
            fill={level >= 6 ? '#bae6fd' : '#fffbeb'}
            stroke={INK}
            strokeWidth="2.4"
          />

          {/* Faixas curvas de janelas panorâmicas (N3+) */}
          {level >= 3 &&
            Array.from({ length: Math.min(5, Math.ceil(level / 2)) }).map((_, floor) => {
              const fy = -8 - floor * 21;
              if (fy < 18 - towerH) return null;
              return (
                <path
                  key={floor}
                  d={`M -38 ${fy} A 38 15 0 0 0 38 ${fy} L 38 ${fy + 10} A 38 15 0 0 1 -38 ${fy + 10} Z`}
                  fill={level >= 8 ? '#0284c7' : '#38bdf8'}
                  stroke={INK}
                  strokeWidth="1.4"
                />
              );
            })}

          {/* Topo curvo / cúpula na cor do clube */}
          <ellipse
            cx="0"
            cy={10 - towerH}
            rx="44"
            ry="19"
            fill={level >= 8 ? '#38bdf8' : primary}
            stroke={INK}
            strokeWidth="2.4"
          />

          {/* Coroa VIP & antena no N8–N10 */}
          {level >= 8 && (
            <g transform={`translate(0, ${4 - towerH})`}>
              <path
                d="M -26 2 A 26 20 0 0 1 26 2 Z"
                fill={accent}
                stroke={INK}
                strokeWidth="2"
              />
              <line x1="0" y1="-18" x2="0" y2="-36" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
              <circle cx="0" cy="-38" r="4.5" fill="#fef08a" stroke={INK} strokeWidth="1.6" />
            </g>
          )}

          {/* Megapainel Curvo do Patrocinador */}
          <g transform={`translate(0, ${-towerH - (level >= 8 ? 14 : 6)})`}>
            <line x1="-24" y1="12" x2="-24" y2="24" stroke={INK} strokeWidth="3.2" />
            <line x1="24" y1="12" x2="24" y2="24" stroke={INK} strokeWidth="3.2" />
            <rect
              x="-48"
              y="-18"
              width="96"
              height="34"
              rx="12"
              fill={level >= 6 ? '#0f172a' : '#ffffff'}
              stroke={active ? '#fbbf24' : level >= 6 ? '#38bdf8' : INK}
              strokeWidth="2.8"
            />
            <text
              x="0"
              y="4"
              textAnchor="middle"
              fill={level >= 6 ? '#38bdf8' : primary}
              fontSize="13.5"
              fontWeight="900"
            >
              {sponsorName.slice(0, 9).toUpperCase()}
            </text>
          </g>

          {/* Pin do Marketing */}
          <g transform="translate(0, 48)">
            <rect
              x="-48"
              y="-12"
              width="96"
              height="23"
              rx="11.5"
              fill={active ? '#fbbf24' : '#1e293b'}
              stroke={active ? '#ffffff' : '#38bdf8'}
              strokeWidth="2.2"
            />
            <text
              x="0"
              y="3.5"
              textAnchor="middle"
              fill={active ? '#0f172a' : '#ffffff'}
              fontSize="11.5"
              fontWeight="900"
            >
              MKT • N{level}
            </text>
          </g>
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
        {/* Background ilustrado fornecido pelo usuário */}
        <image
          href={complexBg}
          x="0"
          y="0"
          width={VIEW_W}
          height={VIEW_H}
          preserveAspectRatio="xMidYMid slice"
        />

        {/* Área interativa invisível sobre a Cidade cartoon do background (topo direito) */}
        <rect
          x="840"
          y="35"
          width="730"
          height="320"
          fill="transparent"
          className="cursor-pointer"
          onMouseEnter={() =>
            setHovered({
              title: 'Cidade & Torcida',
              subtitle: `Onde os torcedores do ${club.shortName} moram`,
              stat: `Capacidade: ${totalCapacity.toLocaleString('pt-BR')} • Paixão: ${'❤️'.repeat(passionHearts)}`,
              badge: `Prestígio ${club.prestige}`,
              x: 1180,
              y: 190,
            })
          }
          onMouseLeave={() => setHovered(null)}
        />

        {/* CT nos lotes cercados de branco (superior esquerdo) */}
        {renderTrainingCenter()}

        {/* No Nível 1, o gramado integrado entra sob as bordas das 8 arquibancadas para os gols Norte/Sul e bandeirinhas ficarem perfeitamente por cima */}
        {Object.values(stands).some((lvl) => lvl === 1) && renderLv1IntegratedPitch()}

        {/* Estádio Oval Curvo em 8 Arcos (ordem de profundidade exata de trás para frente) */}
        {renderCurvedStand('north')}
        {renderCurvedStand('northwest')}
        {renderCurvedStand('northeast')}
        {renderCurvedStand('west')}
        {renderCurvedStand('east')}

        {/* Gramado central evolutivo (para níveis 2–10) */}
        {!Object.values(stands).some((lvl) => lvl === 1) && renderPitch()}

        {renderCurvedStand('southwest')}
        {renderCurvedStand('southeast')}
        {renderCurvedStand('south')}

        {/* Área clicável limpa sobre o miolo do gramado N1 */}
        {Object.values(stands).some((lvl) => lvl === 1) && (
          <rect
            x="612"
            y="398"
            width="288"
            height="102"
            fill="transparent"
            className="cursor-pointer"
            onClick={() => onSelect({ kind: 'facility', key: 'pitchAndLighting' })}
            onMouseEnter={() => setFacilityHover('pitchAndLighting', SCX, SCY - 8)}
            onMouseLeave={() => setHovered(null)}
          />
        )}

        {/* DM (inferior esquerdo, dentro dos arbustos) e Marketing (lote direito) */}
        {renderMedicalDept()}
        {renderMarketingHQ()}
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
      <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-xl border-2 border-white/50 bg-slate-950/75 px-3 py-1.5 backdrop-blur">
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
