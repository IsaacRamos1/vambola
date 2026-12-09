import { useState } from 'react';
import {
  ArrowUpCircle,
  Building2,
  FlaskConical,
  Heart,
  Sparkles,
  Users,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import {
  calculateComplexMaintenance,
  estimateHomeTicketRevenue,
  FACILITY_CATALOG,
  getFacilityUpgradeCost,
  getPitchTierName,
  getStandTierName,
  getStandUpgradeCost,
  MAX_BUILDING_LEVEL,
  STAND_LABELS,
  STAND_SHORT_LABELS,
  type FacilityKey,
  type StandSector,
} from '../engine/economy';
import { calculateStadiumCapacity, getSectorCapacity } from '../engine/tacticalModel';
import { matchAudio } from '../audio/matchAudio';
import {
  IsometricComplexMap,
  type ComplexSelection,
} from '../components/IsometricComplexMap';

const ALL_STAND_SECTORS: StandSector[] = [
  'northwest',
  'north',
  'northeast',
  'west',
  'east',
  'southwest',
  'south',
  'southeast',
];

const ALL_FACILITIES: FacilityKey[] = [
  'pitchAndLighting',
  'trainingCenter',
  'medicalDept',
  'adminMarketing',
];

const STAND_VISUAL_STAGES = [
  { min: 0, label: 'Terreno' },
  { min: 1, label: 'Madeira' },
  { min: 2, label: 'Concreto' },
  { min: 4, label: 'Clube' },
  { min: 6, label: 'Coberta' },
  { min: 8, label: 'Arena VIP' },
];

function formatMoney(value: number): string {
  return `R$ ${value.toLocaleString('pt-BR')}`;
}

export function ComplexPage() {
  const club = useGameStore((s) => s.club);
  const infiniteMoney = useGameStore((s) => s.infiniteMoney);
  const upgradeStand = useGameStore((s) => s.upgradeStand);
  const upgradeFacility = useGameStore((s) => s.upgradeFacility);
  const addTestFunds = useGameStore((s) => s.addTestFunds);
  const setAllStadiumLevel = useGameStore((s) => s.setAllStadiumLevel);

  const [selected, setSelected] = useState<ComplexSelection>({
    kind: 'stand',
    sector: 'north',
  });
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );

  const capacity = calculateStadiumCapacity(club.complex.stadium);
  const estTicket = estimateHomeTicketRevenue(club);
  const maintenance = calculateComplexMaintenance(club.complex);
  const passionHearts = Math.max(1, Math.min(5, Math.round(club.prestige / 20)));

  const handleSelect = (next: ComplexSelection) => {
    matchAudio.playClick();
    setSelected(next);
    setFeedback(null);
  };

  const handleUpgrade = () => {
    const res =
      selected.kind === 'stand'
        ? upgradeStand(selected.sector)
        : upgradeFacility(selected.key);
    setFeedback(res);
    if (res.ok) matchAudio.playGoal();
    else matchAudio.playCard();
  };

  const selectedLevel =
    selected.kind === 'stand'
      ? club.complex.stadium[selected.sector]
      : club.complex[selected.key];
  const selectedCost =
    selected.kind === 'stand'
      ? getStandUpgradeCost(selectedLevel)
      : getFacilityUpgradeCost(selected.key, selectedLevel);
  const isMaxLevel = selectedLevel >= MAX_BUILDING_LEVEL;
  const canAfford = !isMaxLevel && (infiniteMoney || club.funds >= selectedCost);

  const currentCapacity =
    selected.kind === 'stand'
      ? getSectorCapacity(selected.sector, selectedLevel)
      : 0;
  const nextCapacity =
    selected.kind === 'stand' && !isMaxLevel
      ? getSectorCapacity(selected.sector, selectedLevel + 1)
      : currentCapacity;

  const selectedTitle =
    selected.kind === 'stand'
      ? STAND_LABELS[selected.sector]
      : FACILITY_CATALOG[selected.key].name;

  const selectedStageName =
    selected.kind === 'stand'
      ? getStandTierName(selectedLevel)
      : selected.key === 'pitchAndLighting'
        ? getPitchTierName(selectedLevel)
        : `Nível ${selectedLevel} de ${MAX_BUILDING_LEVEL}`;

  return (
    <div className="space-y-4">
      {/* HUD Visual Compacto (sem blocos textuais longos) */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2 text-xs">
          <Users className="h-4 w-4 text-emerald-400" />
          <span className="text-slate-400">Estádio</span>
          <strong className="text-sm font-black text-white">
            {capacity.toLocaleString('pt-BR')}
          </strong>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2 text-xs">
          <Sparkles className="h-4 w-4 text-amber-400" />
          <span className="text-slate-400">Bilheteria</span>
          <strong className="text-sm font-black text-emerald-300">
            ~{formatMoney(estTicket)}
          </strong>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2 text-xs">
          <Building2 className="h-4 w-4 text-sky-400" />
          <span className="text-slate-400">Manutenção</span>
          <strong className="text-sm font-black text-rose-300">
            -{formatMoney(maintenance)}
          </strong>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-2 text-xs">
          <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
          <span className="text-slate-400">Paixão</span>
          <span className="text-xs tracking-tight">
            {'❤️'.repeat(passionHearts)}
            <span className="opacity-25">{'🤍'.repeat(5 - passionHearts)}</span>
          </span>
        </div>

        {import.meta.env.DEV && (
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                matchAudio.playClick();
                setAllStadiumLevel(1);
                setFeedback({
                  ok: true,
                  message: 'Estádio e gramado definidos para o Nível 1 (assets ilustrados)!',
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              Estádio N1
            </button>

            <button
              type="button"
              onClick={() => {
                matchAudio.playGoal();
                addTestFunds(20_000_000);
                setFeedback({
                  ok: true,
                  message: '+R$ 20.000.000 adicionados ao caixa (Modo Dev)!',
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-500/25"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              +R$ 20M (Teste)
            </button>
          </div>
        )}
      </div>

      {/* Palco Principal: Mapa Isométrico + Dock de Evolução */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8 xl:col-span-9">
          <IsometricComplexMap
            club={club}
            selected={selected}
            onSelect={handleSelect}
          />
        </div>

        {/* Dock Compacto de Upgrade */}
        <aside className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/90 p-4 lg:col-span-4 xl:col-span-3">
          <div className="space-y-4">
            {/* Cabeçalho da Estrutura */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  {selected.kind === 'stand' ? 'Setor (8)' : 'Complexo'}
                </span>
                <span className="text-xs font-black text-white">
                  Nv. {selectedLevel} / {MAX_BUILDING_LEVEL}
                </span>
              </div>
              <h2 className="mt-1.5 text-lg font-black leading-tight text-white">
                {selectedTitle}
              </h2>
              <div className="text-xs font-semibold text-amber-300">
                {selectedStageName}
              </div>

              {/* Barra visual de 10 níveis */}
              <div className="mt-2.5 flex gap-1">
                {Array.from({ length: 10 }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-2 flex-1 rounded-full transition-colors ${
                      idx < selectedLevel ? 'bg-emerald-400' : 'bg-slate-800'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Trilha Visual de Evolução Arquitetônica (para setores do estádio) */}
            {selected.kind === 'stand' && (
              <div className="grid grid-cols-3 gap-1.5">
                {STAND_VISUAL_STAGES.map((stage) => {
                  const unlocked = selectedLevel >= stage.min;
                  return (
                    <div
                      key={stage.label}
                      className={`rounded-lg border px-2 py-1 text-center text-[10px] font-bold ${
                        unlocked
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                          : 'border-slate-800 bg-slate-950/60 text-slate-500'
                      }`}
                    >
                      {stage.label}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Ganhos diretos (sem parágrafos longos) */}
            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
              {selected.kind === 'stand' ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Capacidade atual</span>
                    <strong className="text-white">
                      {currentCapacity.toLocaleString('pt-BR')}
                    </strong>
                  </div>
                  {!isMaxLevel && (
                    <div className="flex items-center justify-between border-t border-slate-800 pt-2">
                      <span className="text-slate-400">Próximo nível</span>
                      <strong className="text-emerald-300">
                        +{(nextCapacity - currentCapacity).toLocaleString('pt-BR')} lug.
                      </strong>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Atual</div>
                    <div className="font-semibold text-white">
                      {FACILITY_CATALOG[selected.key].effectSummary(selectedLevel)}
                    </div>
                  </div>
                  {!isMaxLevel && (
                    <div className="border-t border-slate-800 pt-2">
                      <div className="text-[10px] uppercase text-slate-500">
                        Nível {selectedLevel + 1}
                      </div>
                      <div className="font-semibold text-emerald-300">
                        {FACILITY_CATALOG[selected.key].effectSummary(selectedLevel + 1)}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {feedback && (
              <div
                className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                  feedback.ok
                    ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30'
                }`}
              >
                {feedback.message}
              </div>
            )}
          </div>

          {/* Botão de Construir / Evoluir */}
          <div className="mt-4 border-t border-slate-800 pt-3">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="text-slate-400">Custo da obra</span>
              <strong className="text-base font-black text-white">
                {isMaxLevel ? 'MÁX' : formatMoney(selectedCost)}
              </strong>
            </div>

            <button
              type="button"
              onClick={handleUpgrade}
              disabled={!canAfford}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-black text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
            >
              <ArrowUpCircle className="h-4 w-4" />
              {isMaxLevel
                ? 'Nível Máximo'
                : selectedLevel === 0
                  ? 'Construir Setor'
                  : canAfford
                    ? `Evoluir → Nv. ${selectedLevel + 1}`
                    : 'Saldo Insuficiente'}
            </button>
          </div>
        </aside>
      </div>

      {/* Atalho rápido pelos 8 setores + 4 estruturas */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/60 p-2.5">
        <span className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Estádio (8):
        </span>
        {ALL_STAND_SECTORS.map((sector) => {
          const active = selected.kind === 'stand' && selected.sector === sector;
          const lvl = club.complex.stadium[sector];
          return (
            <button
              key={sector}
              type="button"
              onClick={() => handleSelect({ kind: 'stand', sector })}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                active
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {STAND_SHORT_LABELS[sector]}{' '}
              <span className={active ? 'text-slate-900' : 'text-emerald-400'}>
                {lvl === 0 ? '+' : `N${lvl}`}
              </span>
            </button>
          );
        })}

        <span className="ml-2 px-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Prédios:
        </span>
        {ALL_FACILITIES.map((key) => {
          const active = selected.kind === 'facility' && selected.key === key;
          const lvl = club.complex[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleSelect({ kind: 'facility', key })}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                active
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {FACILITY_CATALOG[key].shortName}{' '}
              <span className={active ? 'text-slate-900' : 'text-sky-300'}>N{lvl}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
