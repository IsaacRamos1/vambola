import { useState } from 'react';
import {
  Briefcase,
  Lock,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import {
  calculateComplexMaintenance,
  calculateSquadMatchSalaries,
  estimateHomeTicketRevenue,
  getAvailableSponsorOffers,
  getSponsorGoalLabel,
} from '../engine/economy';
import { matchAudio } from '../audio/matchAudio';

function fmt(val: number): string {
  return `R$ ${val.toLocaleString('pt-BR')}`;
}

export function FinancePage() {
  const club = useGameStore((s) => s.club);
  const transactions = useGameStore((s) => s.transactions);
  const sponsorProgress = useGameStore((s) => s.sponsorProgress);
  const signSponsor = useGameStore((s) => s.signSponsor);

  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );

  const mktLevel = club.complex.adminMarketing;
  const offers = getAvailableSponsorOffers(mktLevel);

  const salaries = calculateSquadMatchSalaries(club);
  const maintenance = calculateComplexMaintenance(club.complex);
  const estTicket = estimateHomeTicketRevenue(club);
  const sponsorPerMatch = club.sponsors.reduce((acc, s) => acc + s.perMatchFee, 0);

  const handleSign = (offerId: string) => {
    const res = signSponsor(offerId);
    setFeedback(res);
    if (res.ok) matchAudio.playGoal();
    else matchAudio.playCard();
  };

  return (
    <div className="space-y-5">
      {/* Resumo Financeiro */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Wallet className="h-3.5 w-3.5 text-emerald-400" />
            Caixa Atual
          </div>
          <div
            className={`mt-1 text-2xl font-black ${
              club.funds >= 0 ? 'text-emerald-300' : 'text-rose-400'
            }`}
          >
            {fmt(club.funds)}
          </div>
          <div className="text-[11px] text-slate-500">saldo disponível para obras e treinos</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
            Receita Prevista (Casa)
          </div>
          <div className="mt-1 text-2xl font-black text-white">
            {fmt(estTicket + sponsorPerMatch)}
          </div>
          <div className="text-[11px] text-slate-500">
            Bilheteria {fmt(estTicket)} + Patrocínio {fmt(sponsorPerMatch)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <TrendingDown className="h-3.5 w-3.5 text-rose-400" />
            Despesa Fixa / Rodada
          </div>
          <div className="mt-1 text-2xl font-black text-rose-300">
            -{fmt(salaries + maintenance)}
          </div>
          <div className="text-[11px] text-slate-500">
            Salários {fmt(salaries)} + Complexo {fmt(maintenance)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Briefcase className="h-3.5 w-3.5 text-sky-400" />
            Marketing & Contratos
          </div>
          <div className="mt-1 text-2xl font-black text-white">
            {club.sponsors.length} / 2
          </div>
          <div className="text-[11px] text-slate-500">
            Prédio Marketing Nível {mktLevel}/10
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-semibold ${
            feedback.ok
              ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
              : 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Patrocinadores Ativos + Propostas */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          {/* Contratos Ativos */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
            <h3 className="text-sm font-bold text-white">Contratos de Patrocínio Ativos</h3>
            {club.sponsors.length === 0 ? (
              <p className="mt-2 rounded-xl border border-dashed border-slate-700 p-4 text-center text-xs text-slate-400">
                Nenhum patrocinador assinado ainda. Escolha até <strong>2 marcas</strong> abaixo para garantir receita fixa e bônus por metas!
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {club.sponsors.map((sp) => {
                  const currentProg =
                    sp.goalType === 'wins_streak'
                      ? sponsorProgress.winsStreak
                      : sp.goalType === 'goals_scored'
                        ? sponsorProgress.goalsAccumulated
                        : sponsorProgress.cleanSheetsAccumulated;
                  const pct = Math.min(100, Math.round((currentProg / sp.goalTarget) * 100));

                  return (
                    <div
                      key={sp.id}
                      className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-bold text-white">{sp.brandName}</div>
                          <div className="text-[11px] text-emerald-200">
                            Fixo: {fmt(sp.perMatchFee)}/jogo • Restam {sp.matchesRemaining} partida(s)
                          </div>
                        </div>
                        <span className="rounded-lg bg-slate-950/70 px-2.5 py-1 text-xs font-bold text-amber-300">
                          Bônus {fmt(sp.goalBonus)}
                        </span>
                      </div>

                      <div className="mt-2.5">
                        <div className="mb-1 flex justify-between text-[11px] text-slate-300">
                          <span>Meta: {getSponsorGoalLabel(sp.goalType, sp.goalTarget)}</span>
                          <span className="font-bold">
                            {currentProg}/{sp.goalTarget}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-900">
                          <div
                            className="h-full bg-amber-400 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Mercado de Patrocinadores */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Propostas Comerciais Disponíveis</h3>
              <span className="text-[11px] text-slate-400">
                Bônus Marketing: +{(mktLevel - 1) * 12}%
              </span>
            </div>

            <div className="space-y-2.5">
              {offers.map((offer) => {
                const locked = mktLevel < offer.minMarketingLevel;
                const alreadyActive = club.sponsors.some(
                  (s) => s.brandName === offer.brandName,
                );
                const full = club.sponsors.length >= 2;

                return (
                  <div
                    key={offer.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                      locked
                        ? 'border-slate-800 bg-slate-950/40 opacity-65'
                        : 'border-slate-800 bg-slate-950/70'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">
                          {offer.brandName}
                        </span>
                        {locked && (
                          <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-400">
                            <Lock className="h-3 w-3" /> Mkt Nv. {offer.minMarketingLevel}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">{offer.tagline}</p>
                      <div className="mt-1 text-xs text-slate-300">
                        <strong className="text-emerald-300">{fmt(offer.perMatchFee)}</strong>/jogo •{' '}
                        Meta: {getSponsorGoalLabel(offer.goalType, offer.goalTarget)} (
                        <strong className="text-amber-300">+{fmt(offer.goalBonus)}</strong>) •{' '}
                        {offer.durationMatches} jogos
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSign(offer.id)}
                      disabled={locked || alreadyActive || full}
                      className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                    >
                      {alreadyActive ? 'Ativo' : locked ? 'Bloqueado' : full ? 'Limite (2)' : 'Assinar'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Extrato Financeiro */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 lg:col-span-5">
          <h3 className="mb-3 text-sm font-bold text-white">Extrato Financeiro</h3>
          <div className="max-h-[540px] space-y-1.5 overflow-y-auto pr-1 text-xs">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/70 px-3 py-2"
              >
                <div>
                  <div className="font-medium text-slate-200">{tx.label}</div>
                  <div className="text-[10px] text-slate-500">Rodada {tx.round}</div>
                </div>
                <span
                  className={`shrink-0 font-bold tabular-nums ${
                    tx.type === 'income' ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {tx.type === 'income' ? '+' : '-'}
                  {fmt(tx.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
