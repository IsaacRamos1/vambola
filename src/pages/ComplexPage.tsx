import { useState } from 'react';
import {
  ArrowUpCircle,
  Building2,
  Dumbbell,
  HeartPulse,
  Megaphone,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import {
  calculateComplexMaintenance,
  estimateHomeTicketRevenue,
  FACILITY_CATALOG,
  getFacilityUpgradeCost,
  getStandUpgradeCost,
  MAX_BUILDING_LEVEL,
  STAND_LABELS,
  type FacilityKey,
  type StandSector,
} from '../engine/economy';
import { calculateStadiumCapacity } from '../engine/tacticalModel';
import { matchAudio } from '../audio/matchAudio';

type SelectedBuilding =
  | { kind: 'stand'; sector: StandSector }
  | { kind: 'facility'; key: FacilityKey };

function formatMoney(value: number): string {
  return `R$ ${value.toLocaleString('pt-BR')}`;
}

export function ComplexPage() {
  const club = useGameStore((s) => s.club);
  const upgradeStand = useGameStore((s) => s.upgradeStand);
  const upgradeFacility = useGameStore((s) => s.upgradeFacility);

  const [selected, setSelected] = useState<SelectedBuilding>({
    kind: 'stand',
    sector: 'north',
  });
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );

  const capacity = calculateStadiumCapacity(club.complex.stadium);
  const estTicket = estimateHomeTicketRevenue(club);
  const maintenance = calculateComplexMaintenance(club.complex);

  const handleUpgrade = () => {
    const res =
      selected.kind === 'stand'
        ? upgradeStand(selected.sector)
        : upgradeFacility(selected.key);
    setFeedback(res);
    if (res.ok) {
      matchAudio.playGoal();
    } else {
      matchAudio.playCard();
    }
  };

  const isSelectedStand = (sector: StandSector) =>
    selected.kind === 'stand' && selected.sector === sector;
  const isSelectedFacility = (key: FacilityKey) =>
    selected.kind === 'facility' && selected.key === key;

  const selectedLevel =
    selected.kind === 'stand'
      ? club.complex.stadium[selected.sector]
      : club.complex[selected.key];
  const selectedCost =
    selected.kind === 'stand'
      ? getStandUpgradeCost(selectedLevel)
      : getFacilityUpgradeCost(selected.key, selectedLevel);
  const isMaxLevel = selectedLevel >= MAX_BUILDING_LEVEL;
  const canAfford = !isMaxLevel && club.funds >= selectedCost;

  const renderLevelDots = (level: number) => (
    <div className="mt-1 flex gap-0.5">
      {Array.from({ length: 10 }).map((_, idx) => (
        <span
          key={idx}
          className={`h-1.5 flex-1 rounded-full ${
            idx < level ? 'bg-emerald-400' : 'bg-slate-700'
          }`}
        />
      ))}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Resumo rápido do Complexo */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Users className="h-3.5 w-3.5 text-emerald-400" />
            Capacidade do Estádio
          </div>
          <div className="mt-1 text-xl font-black text-white">
            {capacity.toLocaleString('pt-BR')}
          </div>
          <div className="text-[11px] text-slate-500">lugares disponíveis</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Bilheteria Estimada
          </div>
          <div className="mt-1 text-xl font-black text-emerald-300">
            {formatMoney(estTicket)}
          </div>
          <div className="text-[11px] text-slate-500">por jogo em casa (~72% ocupação)</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Building2 className="h-3.5 w-3.5 text-sky-400" />
            Manutenção / Rodada
          </div>
          <div className="mt-1 text-xl font-black text-rose-300">
            -{formatMoney(maintenance)}
          </div>
          <div className="text-[11px] text-slate-500">custo operacional do complexo</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Sun className="h-3.5 w-3.5 text-emerald-400" />
            Prestígio do Clube
          </div>
          <div className="mt-1 text-xl font-black text-white">{club.prestige} / 99</div>
          <div className="text-[11px] text-slate-500">eleva público e atratividade</div>
        </div>
      </div>

      {/* Mapa Interativo + Painel de Detalhes */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Mapa Visual Interativo do Complexo Esportivo */}
        <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 p-5 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">
                Mapa do Complexo Esportivo
              </h2>
              <p className="text-xs text-slate-400">
                Clique em qualquer setor do estádio ou prédio do complexo para inspecionar e evoluir.
              </p>
            </div>
            <span className="rounded-full bg-slate-800 px-3 py-1 text-[11px] font-semibold text-emerald-300">
              Arena {club.shortName}
            </span>
          </div>

          {/* Estádio Central com 4 setores + Gramado */}
          <div className="mx-auto max-w-xl space-y-2">
            {/* Arquibancada Norte */}
            <button
              type="button"
              onClick={() => {
                matchAudio.playClick();
                setSelected({ kind: 'stand', sector: 'north' });
                setFeedback(null);
              }}
              className={`w-full rounded-xl border p-2.5 text-left transition ${
                isSelectedStand('north')
                  ? 'border-emerald-400 bg-emerald-500/15 ring-2 ring-emerald-500/30'
                  : 'border-slate-700 bg-slate-800/70 hover:border-slate-500'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-white">
                <span>Arquibancada Norte</span>
                <span className="text-emerald-300">
                  Nv. {club.complex.stadium.north} • {(club.complex.stadium.north * 1250).toLocaleString('pt-BR')} lug.
                </span>
              </div>
              {renderLevelDots(club.complex.stadium.north)}
            </button>

            {/* Linha do meio: Oeste + Gramado + Leste */}
            <div className="grid grid-cols-12 gap-2">
              <button
                type="button"
                onClick={() => {
                  matchAudio.playClick();
                  setSelected({ kind: 'stand', sector: 'west' });
                  setFeedback(null);
                }}
                className={`col-span-3 flex flex-col justify-between rounded-xl border p-2.5 text-left transition ${
                  isSelectedStand('west')
                    ? 'border-emerald-400 bg-emerald-500/15 ring-2 ring-emerald-500/30'
                    : 'border-slate-700 bg-slate-800/70 hover:border-slate-500'
                }`}
              >
                <div className="text-xs font-semibold text-white">Oeste</div>
                <div className="my-2 text-lg font-black text-emerald-300">
                  Nv. {club.complex.stadium.west}
                </div>
                <div className="text-[10px] text-slate-400">
                  {(club.complex.stadium.west * 1250).toLocaleString('pt-BR')} lug.
                </div>
              </button>

              {/* Gramado & Iluminação */}
              <button
                type="button"
                onClick={() => {
                  matchAudio.playClick();
                  setSelected({ kind: 'facility', key: 'pitchAndLighting' });
                  setFeedback(null);
                }}
                className={`relative col-span-6 flex min-h-36 flex-col items-center justify-center overflow-hidden rounded-xl border-2 p-3 transition ${
                  isSelectedFacility('pitchAndLighting')
                    ? 'border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.28)]'
                    : 'border-emerald-500/60 hover:border-emerald-300'
                }`}
                style={{
                  background:
                    'repeating-linear-gradient(90deg, #065f46 0%, #065f46 12.5%, #047857 12.5%, #047857 25%)',
                }}
              >
                <div className="pointer-events-none absolute inset-2 rounded border border-emerald-200/40" />
                <div className="pointer-events-none absolute top-1/2 left-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border border-emerald-200/40" />
                <span className="relative rounded-full bg-slate-950/75 px-3 py-1 text-xs font-bold text-white shadow">
                  Gramado & Iluminação
                </span>
                <span className="relative mt-1.5 rounded bg-emerald-950/85 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                  Nível {club.complex.pitchAndLighting} / 10
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  matchAudio.playClick();
                  setSelected({ kind: 'stand', sector: 'east' });
                  setFeedback(null);
                }}
                className={`col-span-3 flex flex-col justify-between rounded-xl border p-2.5 text-left transition ${
                  isSelectedStand('east')
                    ? 'border-emerald-400 bg-emerald-500/15 ring-2 ring-emerald-500/30'
                    : 'border-slate-700 bg-slate-800/70 hover:border-slate-500'
                }`}
              >
                <div className="text-xs font-semibold text-white">Leste</div>
                <div className="my-2 text-lg font-black text-emerald-300">
                  Nv. {club.complex.stadium.east}
                </div>
                <div className="text-[10px] text-slate-400">
                  {(club.complex.stadium.east * 1250).toLocaleString('pt-BR')} lug.
                </div>
              </button>
            </div>

            {/* Arquibancada Sul */}
            <button
              type="button"
              onClick={() => {
                matchAudio.playClick();
                setSelected({ kind: 'stand', sector: 'south' });
                setFeedback(null);
              }}
              className={`w-full rounded-xl border p-2.5 text-left transition ${
                isSelectedStand('south')
                  ? 'border-emerald-400 bg-emerald-500/15 ring-2 ring-emerald-500/30'
                  : 'border-slate-700 bg-slate-800/70 hover:border-slate-500'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-white">
                <span>Arquibancada Sul</span>
                <span className="text-emerald-300">
                  Nv. {club.complex.stadium.south} • {(club.complex.stadium.south * 1250).toLocaleString('pt-BR')} lug.
                </span>
              </div>
              {renderLevelDots(club.complex.stadium.south)}
            </button>
          </div>

          {/* Prédios de Apoio do Complexo */}
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {(
              [
                { key: 'trainingCenter', icon: Dumbbell, accent: 'text-amber-400' },
                { key: 'medicalDept', icon: HeartPulse, accent: 'text-rose-400' },
                { key: 'adminMarketing', icon: Megaphone, accent: 'text-sky-400' },
              ] as const
            ).map(({ key, icon: Icon, accent }) => {
              const meta = FACILITY_CATALOG[key];
              const level = club.complex[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    matchAudio.playClick();
                    setSelected({ kind: 'facility', key });
                    setFeedback(null);
                  }}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    isSelectedFacility(key)
                      ? 'border-emerald-400 bg-emerald-500/15 ring-2 ring-emerald-500/30'
                      : 'border-slate-700 bg-slate-800/60 hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Icon className={`h-5 w-5 ${accent}`} />
                    <span className="rounded bg-slate-950/70 px-2 py-0.5 text-[11px] font-bold text-white">
                      Nv. {level}/10
                    </span>
                  </div>
                  <div className="mt-2 text-xs font-bold text-white">{meta.shortName}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400 line-clamp-2">
                    {meta.effectSummary(level)}
                  </div>
                  {renderLevelDots(level)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Painel Inspetor & Upgrade */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5 lg:col-span-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              Estrutura Selecionada
            </span>
            <h3 className="mt-1 text-lg font-black text-white">
              {selected.kind === 'stand'
                ? STAND_LABELS[selected.sector]
                : FACILITY_CATALOG[selected.key].name}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              {selected.kind === 'stand'
                ? 'Expande a capacidade total do estádio, eleva a renda de bilheteria em partidas em casa e fortalece o fator casa na simulação.'
                : FACILITY_CATALOG[selected.key].description}
            </p>

            <div className="mt-4 space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Nível Atual</span>
                <span className="font-bold text-white">
                  {selectedLevel} / {MAX_BUILDING_LEVEL}
                </span>
              </div>

              <div className="border-t border-slate-800 pt-2">
                <div className="text-[11px] text-slate-400">Efeito Atual</div>
                <div className="mt-0.5 font-semibold text-emerald-300">
                  {selected.kind === 'stand'
                    ? `${(selectedLevel * 1250).toLocaleString('pt-BR')} lugares neste setor`
                    : FACILITY_CATALOG[selected.key].effectSummary(selectedLevel)}
                </div>
              </div>

              {!isMaxLevel && (
                <div className="border-t border-slate-800 pt-2">
                  <div className="text-[11px] text-slate-400">
                    Próximo Nível (Nv. {selectedLevel + 1})
                  </div>
                  <div className="mt-0.5 font-semibold text-amber-300">
                    {selected.kind === 'stand'
                      ? `${((selectedLevel + 1) * 1250).toLocaleString('pt-BR')} lugares (+1.250) • +1 Prestígio`
                      : `${FACILITY_CATALOG[selected.key].effectSummary(selectedLevel + 1)} • +1 Prestígio`}
                  </div>
                </div>
              )}
            </div>

            {feedback && (
              <div
                className={`mt-3 rounded-lg px-3 py-2 text-xs font-medium ${
                  feedback.ok
                    ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30'
                }`}
              >
                {feedback.message}
              </div>
            )}
          </div>

          <div className="mt-5 border-t border-slate-800 pt-4">
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="text-slate-400">Investimento da Obra</span>
              <span className="text-base font-black text-white">
                {isMaxLevel ? 'Nível Máximo' : formatMoney(selectedCost)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleUpgrade}
              disabled={!canAfford}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
            >
              <ArrowUpCircle className="h-4 w-4" />
              {isMaxLevel
                ? 'Estrutura no Máximo'
                : canAfford
                  ? `Evoluir para Nível ${selectedLevel + 1}`
                  : 'Saldo Insuficiente'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
