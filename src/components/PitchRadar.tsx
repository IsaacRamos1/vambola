import type { BallZone, MatchEventType, MatchSide } from '../types';

interface PitchRadarProps {
  ballZone: BallZone;
  possession: MatchSide;
  homeShortName: string;
  awayShortName: string;
  homeColor: string;
  awayColor: string;
  lastEventType?: MatchEventType;
}

const ZONE_LABELS = [
  'Área Casa',
  'Defesa Casa',
  'Meio-Campo',
  'Defesa Visitante',
  'Área Visitante',
];

const ZONE_X_PERCENT: Record<BallZone, number> = {
  0: 10,
  1: 30,
  2: 50,
  3: 70,
  4: 90,
};

export function PitchRadar({
  ballZone,
  possession,
  homeShortName,
  awayShortName,
  homeColor,
  awayColor,
  lastEventType,
}: PitchRadarProps) {
  const ballX = ZONE_X_PERCENT[ballZone];
  const activeColor = possession === 'home' ? homeColor : awayColor;
  const isGoalFlash = lastEventType === 'goal' || lastEventType === 'penalty_goal';
  const isWoodworkFlash = lastEventType === 'woodwork';

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
      <div className="mb-3 flex items-center justify-between text-xs">
        <span className="flex items-center gap-2 font-semibold text-slate-200">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: homeColor }}
          />
          {homeShortName} (Casa →)
        </span>
        <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-medium text-emerald-300">
          Zona: {ZONE_LABELS[ballZone]}
        </span>
        <span className="flex items-center gap-2 font-semibold text-slate-200">
          (← Visitante) {awayShortName}
          <span
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: awayColor }}
          />
        </span>
      </div>

      {/* Campo 2D */}
      <div
        className={`relative h-44 w-full overflow-hidden rounded-lg border-2 transition-colors duration-300 ${
          isGoalFlash
            ? 'border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.35)]'
            : isWoodworkFlash
              ? 'border-orange-400'
              : 'border-emerald-700/70'
        }`}
        style={{
          background:
            'repeating-linear-gradient(90deg, #065f46 0%, #065f46 10%, #047857 10%, #047857 20%)',
        }}
      >
        {/* Destaque sutil da faixa ativa */}
        <div
          className="absolute inset-y-0 w-1/5 transition-all duration-300"
          style={{
            left: `${ballZone * 20}%`,
            backgroundColor: `${activeColor}28`,
          }}
        />

        {/* Linhas do gramado */}
        <svg
          viewBox="0 0 1000 400"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-75"
        >
          {/* Contorno interno */}
          <rect
            x="16"
            y="16"
            width="968"
            height="368"
            fill="none"
            stroke="#d1fae5"
            strokeWidth="3"
          />
          {/* Linha de meio-campo */}
          <line x1="500" y1="16" x2="500" y2="384" stroke="#d1fae5" strokeWidth="3" />
          <circle cx="500" cy="200" r="58" fill="none" stroke="#d1fae5" strokeWidth="3" />
          <circle cx="500" cy="200" r="5" fill="#d1fae5" />

          {/* Grande área esquerda (Casa) */}
          <rect x="16" y="88" width="132" height="224" fill="none" stroke="#d1fae5" strokeWidth="3" />
          <rect x="16" y="142" width="48" height="116" fill="none" stroke="#d1fae5" strokeWidth="3" />

          {/* Grande área direita (Visitante) */}
          <rect x="852" y="88" width="132" height="224" fill="none" stroke="#d1fae5" strokeWidth="3" />
          <rect x="936" y="142" width="48" height="116" fill="none" stroke="#d1fae5" strokeWidth="3" />
        </svg>

        {/* Indicador da bola */}
        <div
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ease-out"
          style={{ left: `${ballX}%` }}
        >
          <div
            className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white shadow-lg"
            style={{
              backgroundColor: activeColor,
              boxShadow: `0 0 18px ${activeColor}`,
            }}
          >
            <span className="h-3 w-3 rounded-full bg-white" />
          </div>
        </div>
      </div>

      {/* Legenda das 5 zonas */}
      <div className="mt-2 grid grid-cols-5 text-center text-[11px] text-slate-400">
        {ZONE_LABELS.map((label, idx) => (
          <span
            key={label}
            className={idx === ballZone ? 'font-semibold text-emerald-300' : undefined}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
