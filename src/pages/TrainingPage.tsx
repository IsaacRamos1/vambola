import { useState } from 'react';
import { Dumbbell, HeartPulse, Lock, Sparkles, Zap } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import {
  getMedicalSessionCost,
  TRAINING_PROGRAMS,
  type TrainingProgramId,
} from '../engine/training';
import { matchAudio } from '../audio/matchAudio';

const ATTR_LABELS: Record<string, string> = {
  passing: 'Passe',
  finishing: 'Finalização',
  dribbling: 'Drible',
  tackling: 'Desarme',
  goalkeeping: 'Defesa (GOL)',
  pace: 'Velocidade',
  stamina: 'Resistência',
  vision: 'Visão de Jogo',
};

export function TrainingPage() {
  const club = useGameStore((s) => s.club);
  const infiniteMoney = useGameStore((s) => s.infiniteMoney);
  const runTraining = useGameStore((s) => s.runTraining);
  const runMedicalRecovery = useGameStore((s) => s.runMedicalRecovery);

  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );

  const ctLevel = club.complex.trainingCenter;
  const dmLevel = club.complex.medicalDept;
  const dmCost = getMedicalSessionCost(dmLevel);

  const avgCondition = Math.round(
    club.squad.reduce((acc, p) => acc + p.condition, 0) / Math.max(1, club.squad.length),
  );
  const tiredPlayers = club.squad.filter((p) => p.condition < 70);
  const injuredPlayers = club.squad.filter((p) => p.injuredMatches > 0);

  const handleTrain = (id: TrainingProgramId) => {
    const res = runTraining(id);
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) matchAudio.playClick();
    else matchAudio.playCard();
  };

  const handleMedical = () => {
    const res = runMedicalRecovery();
    setFeedback(res);
    if (res.ok) matchAudio.playGoal();
    else matchAudio.playCard();
  };

  return (
    <div className="space-y-5">
      {/* Status do CT e DM */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <Dumbbell className="h-4 w-4 text-amber-400" />
              Centro de Treinamento — Nível {ctLevel}/10
            </h2>
            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
              Eficiência {Math.round((1 + (ctLevel - 1) * 0.14) * 100)}%
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Treinos evoluem atributos específicos e entrosamento, consumindo recursos financeiros e energia. Evolua o CT no Complexo para desbloquear programas avançados.
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <HeartPulse className="h-4 w-4 text-rose-400" />
              Departamento Médico — Nível {dmLevel}/10
            </h2>
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
              Cond. Médio: {avgCondition}%
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-400">
              {tiredPlayers.length} cansado(s) (&lt;70%) • {injuredPlayers.length} lesionado(s)
            </span>
            <button
              type="button"
              onClick={handleMedical}
              disabled={!infiniteMoney && club.funds < dmCost}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-200 ring-1 ring-rose-500/40 transition hover:bg-rose-500/30 disabled:opacity-40"
            >
              <Zap className="h-3.5 w-3.5" />
              Fisioterapia (+{Math.round(18 + dmLevel * 3.5)}%) • R$ {dmCost.toLocaleString('pt-BR')}
            </button>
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

      {/* Programas de Treinamento */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {TRAINING_PROGRAMS.map((program) => {
          const locked = ctLevel < program.minCTLevel;
          const energyCost = Math.max(
            4,
            Math.round(program.baseEnergyCost * (1 - (ctLevel - 1) * 0.03)),
          );
          const canAfford = infiniteMoney || club.funds >= program.cost;

          return (
            <div
              key={program.id}
              className={`flex flex-col justify-between rounded-2xl border p-4 ${
                locked
                  ? 'border-slate-800 bg-slate-900/40 opacity-75'
                  : 'border-slate-800 bg-slate-900/80'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">{program.name}</h3>
                  {locked ? (
                    <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-400">
                      <Lock className="h-3 w-3" /> CT Nv. {program.minCTLevel}
                    </span>
                  ) : (
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      Disponível
                    </span>
                  )}
                </div>

                <p className="mt-1.5 text-xs text-slate-400">{program.description}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {program.primaryAttributes.map((attr) => (
                    <span
                      key={attr}
                      className="rounded-md bg-slate-950 px-2 py-0.5 text-[11px] font-semibold text-amber-300 ring-1 ring-slate-800"
                    >
                      +{ATTR_LABELS[attr] ?? attr}
                    </span>
                  ))}
                  <span className="rounded-md bg-slate-950 px-2 py-0.5 text-[11px] font-semibold text-violet-300 ring-1 ring-slate-800">
                    +{program.chemistryGain} Entrosamento
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-slate-950/60 p-2.5 text-[11px] text-slate-400">
                  <div>
                    Setores:{' '}
                    <strong className="text-slate-200">
                      {program.targetPositions === 'ALL'
                        ? 'Todo Elenco'
                        : program.targetPositions.join(', ')}
                    </strong>
                  </div>
                  <div className="text-right">
                    Energia: <strong className="text-rose-300">-{energyCost}%</strong>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3">
                <span className="text-xs font-bold text-white">
                  R$ {program.cost.toLocaleString('pt-BR')}
                </span>
                <button
                  type="button"
                  onClick={() => handleTrain(program.id)}
                  disabled={locked || !canAfford}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Executar Treino
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
