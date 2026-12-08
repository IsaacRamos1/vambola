import { useMemo, useState } from 'react';
import { ArrowLeftRight, ShieldAlert, Users } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import {
  assignPlayersToFormationSlots,
  calculatePlayerOverall,
  calculatePositionCompatibility,
  calculateSectorRatings,
  calculateStadiumCapacity,
  FORMATIONS,
  POSTURES,
} from '../engine/tacticalModel';
import { matchAudio } from '../audio/matchAudio';
import type { FormationId, Player, Position, TacticalPosture } from '../types';

const FORMATION_IDS = Object.keys(FORMATIONS) as FormationId[];
const POSTURE_IDS = Object.keys(POSTURES) as TacticalPosture[];

const POS_BADGE_COLORS: Record<Position, string> = {
  GOL: 'bg-amber-500/20 text-amber-300 ring-amber-500/30',
  ZAG: 'bg-sky-500/20 text-sky-300 ring-sky-500/30',
  LAT: 'bg-cyan-500/20 text-cyan-300 ring-cyan-500/30',
  MEI: 'bg-emerald-500/20 text-emerald-300 ring-emerald-500/30',
  ATA: 'bg-rose-500/20 text-rose-300 ring-rose-500/30',
};

export function SquadPage() {
  const club = useGameStore((s) => s.club);
  const updateClubTactics = useGameStore((s) => s.updateClubTactics);
  const swapStarterAndBench = useGameStore((s) => s.swapStarterAndBench);

  const [selectedStarterId, setSelectedStarterId] = useState<string | null>(null);

  const playerMap = useMemo(
    () => new Map<string, Player>(club.squad.map((p) => [p.id, p])),
    [club.squad],
  );

  const starters = useMemo(
    () =>
      club.startingXIIds
        .map((id) => playerMap.get(id))
        .filter((p): p is Player => p !== undefined),
    [club.startingXIIds, playerMap],
  );

  const bench = useMemo(
    () =>
      club.benchIds
        .map((id) => playerMap.get(id))
        .filter((p): p is Player => p !== undefined),
    [club.benchIds, playerMap],
  );

  const assignments = useMemo(
    () => assignPlayersToFormationSlots(starters, club.tactics.formation),
    [starters, club.tactics.formation],
  );

  const previewRatings = useMemo(() => {
    const cap = calculateStadiumCapacity(club.complex.stadium);
    return calculateSectorRatings(
      {
        tactics: club.tactics,
        chemistry: club.chemistry,
        onPitch: assignments.map((a) => ({
          player: a.player,
          assignedSlot: a.assignedSlot,
          condition: a.player.condition,
          yellowCards: 0,
          sentOff: false,
          injured: a.player.injuredMatches > 0,
          goals: 0,
          assists: 0,
          saves: 0,
        })),
      },
      'balanced',
      {
        stadiumCapacity: cap,
        attendance: Math.round(cap * 0.72),
        occupancyRate: 0.72,
        pitchLevel: club.complex.pitchAndLighting,
        neutralVenue: true,
      },
      true,
    );
  }, [assignments, club]);

  const groupedLines = useMemo(() => {
    const lines: Record<'ATA' | 'MEI' | 'DEF' | 'GOL', typeof assignments> = {
      ATA: [],
      MEI: [],
      DEF: [],
      GOL: [],
    };
    for (const item of assignments) {
      if (item.assignedSlot === 'ATA') lines.ATA.push(item);
      else if (item.assignedSlot === 'MEI') lines.MEI.push(item);
      else if (item.assignedSlot === 'GOL') lines.GOL.push(item);
      else lines.DEF.push(item);
    }
    return lines;
  }, [assignments]);

  const handleBenchClick = (benchPlayerId: string) => {
    if (!selectedStarterId) return;
    matchAudio.playClick();
    swapStarterAndBench(selectedStarterId, benchPlayerId);
    setSelectedStarterId(null);
  };

  return (
    <div className="space-y-5">
      {/* Barra Tática + Notas por Setor */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 lg:col-span-5">
          <h2 className="text-sm font-bold text-white">Esquema Tático Padrão</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Usado como base em todas as partidas oficiais do seu clube.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="text-xs text-slate-400">
              Formação
              <select
                value={club.tactics.formation}
                onChange={(e) => {
                  matchAudio.playClick();
                  updateClubTactics({
                    ...club.tactics,
                    formation: e.target.value as FormationId,
                  });
                }}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-white focus:border-emerald-500 focus:outline-none"
              >
                {FORMATION_IDS.map((f) => (
                  <option key={f} value={f}>
                    {FORMATIONS[f].label}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs text-slate-400">
              Postura
              <select
                value={club.tactics.posture}
                onChange={(e) => {
                  matchAudio.playClick();
                  updateClubTactics({
                    ...club.tactics,
                    posture: e.target.value as TacticalPosture,
                  });
                }}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-white focus:border-emerald-500 focus:outline-none"
              >
                {POSTURE_IDS.map((p) => (
                  <option key={p} value={p}>
                    {POSTURES[p].label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="mt-2.5 text-[11px] text-slate-400">
            {POSTURES[club.tactics.posture].description}
          </p>
        </div>

        {/* Notas por Setor */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 lg:col-span-7">
          {[
            { label: 'Goleiro', value: previewRatings.goalkeeper, color: 'text-amber-300' },
            { label: 'Defesa', value: previewRatings.defense, color: 'text-sky-300' },
            { label: 'Meio-Campo', value: previewRatings.midfield, color: 'text-emerald-300' },
            { label: 'Ataque', value: previewRatings.attack, color: 'text-rose-300' },
            { label: 'Entrosamento', value: club.chemistry, color: 'text-violet-300' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-3.5"
            >
              <span className="text-[11px] font-medium text-slate-400">{stat.label}</span>
              <span className={`mt-2 text-2xl font-black tabular-nums ${stat.color}`}>
                {stat.value}
              </span>
              <span className="text-[10px] text-slate-500">
                {stat.label === 'Entrosamento' ? 'de 100' : 'força efetiva'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Campinho Titular + Banco de Reservas */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Campinho Visual */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <Users className="h-4 w-4 text-emerald-400" />
              Titulares ({club.tactics.formation})
            </h3>
            <span className="text-xs text-slate-400">
              {selectedStarterId
                ? 'Agora clique em um reserva ao lado para trocar'
                : 'Clique em um titular para substituir pelo banco'}
            </span>
          </div>

          <div
            className="space-y-4 rounded-xl border-2 border-emerald-700/60 p-4"
            style={{
              background:
                'repeating-linear-gradient(180deg, #065f46 0%, #065f46 16.6%, #047857 16.6%, #047857 33.2%)',
            }}
          >
            {(['ATA', 'MEI', 'DEF', 'GOL'] as const).map((lineKey) => (
              <div key={lineKey} className="flex flex-wrap items-center justify-around gap-2">
                {groupedLines[lineKey].map(({ player, assignedSlot }) => {
                  const ovr = calculatePlayerOverall(player);
                  const compat = calculatePositionCompatibility(player.position, assignedSlot);
                  const isSelected = selectedStarterId === player.id;
                  return (
                    <button
                      key={player.id}
                      type="button"
                      onClick={() => {
                        matchAudio.playClick();
                        setSelectedStarterId(isSelected ? null : player.id);
                      }}
                      className={`w-28 rounded-xl border px-2 py-2 text-center transition ${
                        isSelected
                          ? 'scale-105 border-amber-400 bg-slate-950/95 ring-2 ring-amber-400/50'
                          : 'border-white/15 bg-slate-950/80 hover:border-emerald-300'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span
                          className={`rounded px-1.5 py-0.5 font-bold ring-1 ${POS_BADGE_COLORS[assignedSlot]}`}
                        >
                          {assignedSlot}
                        </span>
                        <span className="font-black text-white">{ovr}</span>
                      </div>
                      <div className="mt-1 truncate text-xs font-semibold text-white">
                        {player.name.split(' ')[0]}
                      </div>
                      {/* Barra de condicionamento */}
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full ${
                            player.condition >= 75
                              ? 'bg-emerald-400'
                              : player.condition >= 50
                                ? 'bg-amber-400'
                                : 'bg-rose-500'
                          }`}
                          style={{ width: `${player.condition}%` }}
                        />
                      </div>
                      <div className="mt-0.5 flex items-center justify-between text-[10px] text-slate-400">
                        <span>{Math.round(player.condition)}%</span>
                        {compat < 1 && (
                          <span className="text-amber-400" title="Fora da posição natural">
                            !
                          </span>
                        )}
                        {player.injuredMatches > 0 && (
                          <span className="text-rose-400" title="Lesionado">
                            DM
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Banco de Reservas */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <ArrowLeftRight className="h-4 w-4 text-sky-400" />
              Banco de Reservas ({bench.length})
            </h3>
            {selectedStarterId && (
              <button
                type="button"
                onClick={() => setSelectedStarterId(null)}
                className="text-xs text-amber-300 hover:underline"
              >
                Cancelar troca
              </button>
            )}
          </div>

          <div className="space-y-2">
            {bench.map((player) => {
              const ovr = calculatePlayerOverall(player);
              return (
                <button
                  key={player.id}
                  type="button"
                  onClick={() => handleBenchClick(player.id)}
                  disabled={!selectedStarterId}
                  className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                    selectedStarterId
                      ? 'cursor-pointer border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20'
                      : 'cursor-default border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-bold ring-1 ${POS_BADGE_COLORS[player.position]}`}
                    >
                      {player.position}
                    </span>
                    <div>
                      <div className="text-xs font-bold text-white">{player.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {player.age} anos • Cond.: {Math.round(player.condition)}%
                        {player.injuredMatches > 0 && (
                          <span className="ml-1.5 text-rose-400">
                            • Lesionado ({player.injuredMatches}j)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-base font-black text-white">{ovr}</div>
                    <div className="text-[10px] text-slate-500">OVR</div>
                  </div>
                </button>
              );
            })}
          </div>

          {club.squad.some((p) => p.injuredMatches > 0) && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>
                Há atleta(s) lesionados no elenco. Use a aba <strong>Treino & DM</strong> para acelerar a recuperação.
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Tabela Completa de Atributos do Elenco */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
        <div className="border-b border-slate-800 px-4 py-3">
          <h3 className="text-sm font-bold text-white">Planilha Completa do Elenco</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/70 text-[11px] uppercase text-slate-400">
              <tr>
                <th className="px-3 py-2.5">Atleta</th>
                <th className="px-2 py-2.5">Pos</th>
                <th className="px-2 py-2.5 text-center">OVR</th>
                <th className="px-2 py-2.5 text-center">Cond.</th>
                <th className="px-2 py-2.5 text-center">PAS</th>
                <th className="px-2 py-2.5 text-center">FIN</th>
                <th className="px-2 py-2.5 text-center">DRI</th>
                <th className="px-2 py-2.5 text-center">DES</th>
                <th className="px-2 py-2.5 text-center">GOL</th>
                <th className="px-2 py-2.5 text-center">VEL</th>
                <th className="px-2 py-2.5 text-center">RES</th>
                <th className="px-2 py-2.5 text-center">VIS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {club.squad.map((p) => {
                const isStarter = club.startingXIIds.includes(p.id);
                return (
                  <tr key={p.id} className="hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-semibold text-white">
                      {p.name}
                      {isStarter && (
                        <span className="ml-1.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          XI
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ring-1 ${POS_BADGE_COLORS[p.position]}`}
                      >
                        {p.position}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-center font-black text-white">
                      {calculatePlayerOverall(p)}
                    </td>
                    <td className="px-2 py-2 text-center tabular-nums text-emerald-300">
                      {Math.round(p.condition)}%
                    </td>
                    <td className="px-2 py-2 text-center tabular-nums text-slate-300">
                      {p.attributes.passing}
                    </td>
                    <td className="px-2 py-2 text-center tabular-nums text-slate-300">
                      {p.attributes.finishing}
                    </td>
                    <td className="px-2 py-2 text-center tabular-nums text-slate-300">
                      {p.attributes.dribbling}
                    </td>
                    <td className="px-2 py-2 text-center tabular-nums text-slate-300">
                      {p.attributes.tackling}
                    </td>
                    <td className="px-2 py-2 text-center tabular-nums text-slate-300">
                      {p.attributes.goalkeeping}
                    </td>
                    <td className="px-2 py-2 text-center tabular-nums text-slate-300">
                      {p.attributes.pace}
                    </td>
                    <td className="px-2 py-2 text-center tabular-nums text-slate-300">
                      {p.attributes.stamina}
                    </td>
                    <td className="px-2 py-2 text-center tabular-nums text-slate-300">
                      {p.attributes.vision}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
