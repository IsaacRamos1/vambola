import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  FastForward,
  FlaskConical,
  Pause,
  Play,
  RefreshCw,
  SkipForward,
  Sliders,
  Sparkles,
  Swords,
} from 'lucide-react';
import { PRESET_CLUBS } from '../data/presets';
import {
  applySubstitution,
  createMatchState,
  simulateFullMatch,
  stepMinute,
  updateTeamTactics,
} from '../engine/matchSimulator';
import { FORMATIONS, POSTURES } from '../engine/tacticalModel';
import type { MatchFinancialReport } from '../engine/economy';
import { matchAudio } from '../audio/matchAudio';
import { PitchRadar } from '../components/PitchRadar';
import { useGameStore } from '../store/gameStore';
import type {
  Club,
  FormationId,
  MatchEvent,
  MatchState,
  TacticalPosture,
} from '../types';

interface BatchSummary {
  matches: number;
  homeWins: number;
  draws: number;
  awayWins: number;
  avgHomeGoals: number;
  avgAwayGoals: number;
  avgHomeShots: number;
  avgAwayShots: number;
  avgHomePoss: number;
  maxHomeGoals: number;
  maxAwayGoals: number;
}

const FORMATION_IDS = Object.keys(FORMATIONS) as FormationId[];
const POSTURE_IDS = Object.keys(POSTURES) as TacticalPosture[];

function getEventIcon(type: MatchEvent['type']): string {
  switch (type) {
    case 'goal':
    case 'penalty_goal':
      return '⚽';
    case 'penalty_missed':
      return '❌';
    case 'woodwork':
      return '🥅';
    case 'save':
      return '🧤';
    case 'corner':
      return '🚩';
    case 'yellow_card':
      return '🟨';
    case 'red_card':
      return '🟥';
    case 'injury':
      return '🩹';
    case 'substitution':
      return '🔄';
    case 'tactical_change':
      return '⚙️';
    case 'kickoff':
    case 'halftime':
    case 'fulltime':
      return '📣';
    default:
      return '•';
  }
}

function getStatusLabel(status: MatchState['status']): string {
  switch (status) {
    case 'not_started':
      return 'Pré-jogo';
    case 'first_half':
      return '1º Tempo';
    case 'halftime':
      return 'Intervalo';
    case 'second_half':
      return '2º Tempo';
    case 'finished':
      return 'Encerrado';
  }
}

function withCustomTactics(
  club: Club,
  formation: FormationId,
  posture: TacticalPosture,
): Club {
  return {
    ...club,
    tactics: { formation, posture },
  };
}

function fmt(val: number): string {
  return `R$ ${val.toLocaleString('pt-BR')}`;
}

export function MatchPage() {
  const playerClub = useGameStore((s) => s.club);
  const matchHistory = useGameStore((s) => s.matchHistory);
  const recordClubMatch = useGameStore((s) => s.recordClubMatch);

  const [mode, setMode] = useState<'friendly' | 'lab'>('friendly');

  const allClubs = useMemo(
    () => [playerClub, ...PRESET_CLUBS.filter((c) => c.id !== playerClub.id)],
    [playerClub],
  );

  const [opponentId, setOpponentId] = useState<string>(PRESET_CLUBS[2].id);
  const [playAtHome, setPlayAtHome] = useState<boolean>(true);

  // Estado específico do modo Laboratório Livre
  const [labHomeId, setLabHomeId] = useState<string>(playerClub.id);
  const [labAwayId, setLabAwayId] = useState<string>(PRESET_CLUBS[1].id);
  const [neutralVenue, setNeutralVenue] = useState<boolean>(false);
  const [seedInput, setSeedInput] = useState<string>('');

  const [homeFormation, setHomeFormation] = useState<FormationId>(playerClub.tactics.formation);
  const [homePosture, setHomePosture] = useState<TacticalPosture>(playerClub.tactics.posture);
  const [awayFormation, setAwayFormation] = useState<FormationId>(PRESET_CLUBS[2].tactics.formation);
  const [awayPosture, setAwayPosture] = useState<TacticalPosture>(PRESET_CLUBS[2].tactics.posture);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<1 | 2 | 4>(2);
  const [batchSummary, setBatchSummary] = useState<BatchSummary | null>(null);
  const [postMatchReport, setPostMatchReport] = useState<MatchFinancialReport | null>(null);

  const [subOutId, setSubOutId] = useState<string>('');
  const [subInId, setSubInId] = useState<string>('');

  const opponentClub = useMemo(
    () => PRESET_CLUBS.find((c) => c.id === opponentId) ?? PRESET_CLUBS[2],
    [opponentId],
  );

  const homeClub = useMemo(() => {
    const base =
      mode === 'friendly'
        ? playAtHome
          ? playerClub
          : opponentClub
        : allClubs.find((c) => c.id === labHomeId) ?? playerClub;
    return withCustomTactics(base, homeFormation, homePosture);
  }, [mode, playAtHome, playerClub, opponentClub, allClubs, labHomeId, homeFormation, homePosture]);

  const awayClub = useMemo(() => {
    const base =
      mode === 'friendly'
        ? playAtHome
          ? opponentClub
          : playerClub
        : allClubs.find((c) => c.id === labAwayId) ?? PRESET_CLUBS[1];
    return withCustomTactics(base, awayFormation, awayPosture);
  }, [mode, playAtHome, playerClub, opponentClub, allClubs, labAwayId, awayFormation, awayPosture]);

  const playerSideInFriendly: 'home' | 'away' = playAtHome ? 'home' : 'away';

  const [matchState, setMatchState] = useState<MatchState>(() =>
    createMatchState(homeClub, awayClub, { neutralVenue: false }),
  );

  const prevEventCountRef = useRef<number>(matchState.events.length);
  const recordedCurrentMatchRef = useRef<boolean>(false);

  // Efeitos sonoros nos novos eventos
  useEffect(() => {
    const prevCount = prevEventCountRef.current;
    const currCount = matchState.events.length;
    if (currCount > prevCount) {
      const newEvents = matchState.events.slice(prevCount);
      if (newEvents.length <= 4) {
        const priorityEvent =
          newEvents.find((e) =>
            ['goal', 'penalty_goal', 'fulltime', 'halftime', 'kickoff', 'woodwork', 'red_card'].includes(
              e.type,
            ),
          ) ?? newEvents[newEvents.length - 1];
        if (priorityEvent) {
          matchAudio.playForEvent(priorityEvent.type);
        }
      } else {
        matchAudio.playWhistle('fulltime');
      }
    }
    prevEventCountRef.current = currCount;
  }, [matchState.events]);

  // Registra o resultado financeiro/esportivo automaticamente ao fim de um Amistoso do Clube
  useEffect(() => {
    if (
      mode === 'friendly' &&
      matchState.status === 'finished' &&
      !recordedCurrentMatchRef.current
    ) {
      recordedCurrentMatchRef.current = true;
      const report = recordClubMatch(matchState, playerSideInFriendly);
      setPostMatchReport(report);
    }
  }, [mode, matchState, playerSideInFriendly, recordClubMatch]);

  // Loop de reprodução ao vivo
  useEffect(() => {
    if (!isPlaying) return;
    if (matchState.status === 'finished') {
      setIsPlaying(false);
      return;
    }

    const intervalMs = speed === 1 ? 550 : speed === 2 ? 260 : 110;
    const timer = window.setInterval(() => {
      setMatchState((prev) => {
        if (prev.status === 'finished') {
          setIsPlaying(false);
          return prev;
        }
        const next = stepMinute(prev);
        if (next.status === 'halftime' || next.status === 'finished') {
          setIsPlaying(false);
        }
        return next;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, speed, matchState.status]);

  const parseOptionalSeed = (): number | undefined => {
    if (mode === 'friendly') return undefined;
    const trimmed = seedInput.trim();
    if (!trimmed) return undefined;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : undefined;
  };

  const resetMatch = (
    nextHome: Club = homeClub,
    nextAway: Club = awayClub,
    nextNeutral: boolean = mode === 'lab' ? neutralVenue : false,
  ) => {
    setIsPlaying(false);
    recordedCurrentMatchRef.current = false;
    setPostMatchReport(null);
    const fresh = createMatchState(nextHome, nextAway, {
      neutralVenue: nextNeutral,
      seed: parseOptionalSeed(),
    });
    prevEventCountRef.current = fresh.events.length;
    setMatchState(fresh);
    setBatchSummary(null);
    setSubOutId('');
    setSubInId('');
  };

  const switchMode = (nextMode: 'friendly' | 'lab') => {
    matchAudio.playClick();
    setMode(nextMode);
    setIsPlaying(false);
    recordedCurrentMatchRef.current = false;
    setPostMatchReport(null);
    if (nextMode === 'friendly') {
      const nextHome = playAtHome ? playerClub : opponentClub;
      const nextAway = playAtHome ? opponentClub : playerClub;
      setHomeFormation(nextHome.tactics.formation);
      setHomePosture(nextHome.tactics.posture);
      setAwayFormation(nextAway.tactics.formation);
      setAwayPosture(nextAway.tactics.posture);
      resetMatch(nextHome, nextAway, false);
    } else {
      const h = allClubs.find((c) => c.id === labHomeId) ?? playerClub;
      const a = allClubs.find((c) => c.id === labAwayId) ?? PRESET_CLUBS[1];
      setHomeFormation(h.tactics.formation);
      setHomePosture(h.tactics.posture);
      setAwayFormation(a.tactics.formation);
      setAwayPosture(a.tactics.posture);
      resetMatch(h, a, neutralVenue);
    }
  };

  const handleFriendlyConfigChange = (nextOppId: string, nextPlayHome: boolean) => {
    const opp = PRESET_CLUBS.find((c) => c.id === nextOppId) ?? PRESET_CLUBS[2];
    setOpponentId(nextOppId);
    setPlayAtHome(nextPlayHome);
    const nextHome = nextPlayHome ? playerClub : opp;
    const nextAway = nextPlayHome ? opp : playerClub;
    setHomeFormation(nextHome.tactics.formation);
    setHomePosture(nextHome.tactics.posture);
    setAwayFormation(nextAway.tactics.formation);
    setAwayPosture(nextAway.tactics.posture);
    resetMatch(nextHome, nextAway, false);
  };

  const handleLabClubChange = (side: 'home' | 'away', clubId: string) => {
    const selected = allClubs.find((c) => c.id === clubId) ?? allClubs[0];
    if (side === 'home') {
      setLabHomeId(clubId);
      setHomeFormation(selected.tactics.formation);
      setHomePosture(selected.tactics.posture);
      resetMatch(selected, awayClub, neutralVenue);
    } else {
      setLabAwayId(clubId);
      setAwayFormation(selected.tactics.formation);
      setAwayPosture(selected.tactics.posture);
      resetMatch(homeClub, selected, neutralVenue);
    }
  };

  const handleLiveTacticsChange = (
    side: 'home' | 'away',
    formation: FormationId,
    posture: TacticalPosture,
  ) => {
    if (side === 'home') {
      setHomeFormation(formation);
      setHomePosture(posture);
    } else {
      setAwayFormation(formation);
      setAwayPosture(posture);
    }

    setMatchState((prev) => {
      if (prev.status === 'not_started') {
        const nextHome =
          side === 'home' ? withCustomTactics(homeClub, formation, posture) : homeClub;
        const nextAway =
          side === 'away' ? withCustomTactics(awayClub, formation, posture) : awayClub;
        return createMatchState(nextHome, nextAway, {
          neutralVenue: mode === 'lab' ? neutralVenue : false,
          seed: parseOptionalSeed(),
        });
      }
      return updateTeamTactics(prev, side, { formation, posture });
    });
  };

  const controlledSide: 'home' | 'away' = mode === 'friendly' ? playerSideInFriendly : 'home';

  const handleSubstitution = () => {
    if (!subOutId || !subInId) return;
    setMatchState((prev) => applySubstitution(prev, controlledSide, subOutId, subInId));
    setSubOutId('');
    setSubInId('');
  };

  const runBatchMonteCarlo = (count = 100) => {
    matchAudio.playClick();
    let homeWins = 0;
    let draws = 0;
    let awayWins = 0;
    let homeGoals = 0;
    let awayGoals = 0;
    let homeShots = 0;
    let awayShots = 0;
    let homePoss = 0;
    let maxHomeGoals = 0;
    let maxAwayGoals = 0;

    const baseSeed = parseOptionalSeed() ?? Date.now();
    for (let i = 0; i < count; i++) {
      const res = simulateFullMatch(homeClub, awayClub, {
        seed: baseSeed + i * 31,
        neutralVenue,
      });
      if (res.winner === 'home') homeWins++;
      else if (res.winner === 'away') awayWins++;
      else draws++;

      homeGoals += res.score.home;
      awayGoals += res.score.away;
      homeShots += res.state.home.stats.shots;
      awayShots += res.state.away.stats.shots;
      homePoss += res.state.home.stats.possessionPct;
      if (res.score.home > maxHomeGoals) maxHomeGoals = res.score.home;
      if (res.score.away > maxAwayGoals) maxAwayGoals = res.score.away;
    }

    setBatchSummary({
      matches: count,
      homeWins,
      draws,
      awayWins,
      avgHomeGoals: Number((homeGoals / count).toFixed(2)),
      avgAwayGoals: Number((awayGoals / count).toFixed(2)),
      avgHomeShots: Number((homeShots / count).toFixed(1)),
      avgAwayShots: Number((awayShots / count).toFixed(1)),
      avgHomePoss: Math.round(homePoss / count),
      maxHomeGoals,
      maxAwayGoals,
    });
  };

  const lastEvent = matchState.events[matchState.events.length - 1];
  const reversedEvents = [...matchState.events].reverse();
  const controlledTeam = matchState[controlledSide];

  return (
    <div className="space-y-5">
      {/* Seletor de Modo: Amistoso da Carreira vs Laboratório Livre */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => switchMode('friendly')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              mode === 'friendly'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Swords className="h-3.5 w-3.5" />
            Amistoso do Clube (Carreira)
          </button>
          <button
            type="button"
            onClick={() => switchMode('lab')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
              mode === 'lab'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Laboratório Livre (Monte Carlo)
          </button>
        </div>

        <span className="text-xs text-slate-400">
          {mode === 'friendly'
            ? 'Gera bilheteria, premiação, metas de patrocínio, entrosamento e recuperação pelo DM.'
            : 'Modo sandbox: simule qualquer confronto sem alterar finanças ou condicionamento do save.'}
        </span>
      </div>

      {/* Configuração de Confronto */}
      <section className="grid gap-4 lg:grid-cols-3">
        {/* Mandante */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Mandante (Casa)
            </span>
            <span className="text-xs text-slate-400">
              OVR: <strong className="text-white">{matchState.home.ratings.overall}</strong>
            </span>
          </div>

          {mode === 'lab' ? (
            <select
              value={labHomeId}
              onChange={(e) => handleLabClubChange('home', e.target.value)}
              className="mb-2.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              {allClubs.map((club) => (
                <option key={club.id} value={club.id}>
                  {club.name} ({club.shortName})
                </option>
              ))}
            </select>
          ) : (
            <div className="mb-2.5 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm font-bold text-white">
              {homeClub.name} ({homeClub.shortName})
              {playAtHome && (
                <span className="ml-2 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                  SEU CLUBE
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-slate-400">
              Formação
              <select
                value={homeFormation}
                onChange={(e) =>
                  handleLiveTacticsChange('home', e.target.value as FormationId, homePosture)
                }
                disabled={mode === 'friendly' && !playAtHome}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none disabled:opacity-60"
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
                value={homePosture}
                onChange={(e) =>
                  handleLiveTacticsChange('home', homeFormation, e.target.value as TacticalPosture)
                }
                disabled={mode === 'friendly' && !playAtHome}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500 focus:outline-none disabled:opacity-60"
              >
                {POSTURE_IDS.map((p) => (
                  <option key={p} value={p}>
                    {POSTURES[p].label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Controles */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div>
            <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-slate-300">
                <Sliders className="h-3.5 w-3.5 text-emerald-400" />
                {mode === 'friendly' ? 'Adversário & Mando' : 'Ambiente & Seed'}
              </span>
              <span>
                Público:{' '}
                <strong className="text-slate-200">
                  {matchState.environment.attendance.toLocaleString('pt-BR')}
                </strong>
              </span>
            </div>

            {mode === 'friendly' ? (
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={opponentId}
                  onChange={(e) => handleFriendlyConfigChange(e.target.value, playAtHome)}
                  disabled={matchState.minute > 0 && matchState.status !== 'finished'}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none disabled:opacity-50"
                >
                  {PRESET_CLUBS.map((c) => (
                    <option key={c.id} value={c.id}>
                      vs {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleFriendlyConfigChange(opponentId, !playAtHome)}
                  disabled={matchState.minute > 0 && matchState.status !== 'finished'}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs font-semibold text-emerald-300 hover:border-emerald-500 disabled:opacity-50"
                >
                  Mando: {playAtHome ? 'Em Casa' : 'Fora'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={neutralVenue}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setNeutralVenue(next);
                      resetMatch(homeClub, awayClub, next);
                    }}
                    className="h-3.5 w-3.5 accent-emerald-500"
                  />
                  Campo Neutro
                </label>
                <input
                  type="text"
                  value={seedInput}
                  onChange={(e) => setSeedInput(e.target.value)}
                  placeholder="Seed opcional"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              disabled={matchState.status === 'finished'}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {isPlaying
                ? 'Pausar'
                : matchState.status === 'halftime'
                  ? '2º Tempo'
                  : matchState.minute > 0
                    ? 'Continuar'
                    : 'Iniciar'}
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setMatchState((prev) => stepMinute(prev));
              }}
              disabled={matchState.status === 'finished'}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40"
            >
              <SkipForward className="h-3.5 w-3.5" />
              +1&apos;
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setMatchState((prev) => {
                  let curr = prev;
                  while (curr.status !== 'finished') {
                    curr = stepMinute(curr);
                  }
                  return curr;
                });
              }}
              disabled={matchState.status === 'finished'}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 disabled:opacity-40"
            >
              <FastForward className="h-3.5 w-3.5" />
              Simular
            </button>

            <button
              type="button"
              onClick={() => resetMatch()}
              title="Nova partida"
              className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Visitante */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-400">
              Visitante (Fora)
            </span>
            <span className="text-xs text-slate-400">
              OVR: <strong className="text-white">{matchState.away.ratings.overall}</strong>
            </span>
          </div>

          {mode === 'lab' ? (
            <select
              value={labAwayId}
              onChange={(e) => handleLabClubChange('away', e.target.value)}
              className="mb-2.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            >
              {allClubs.map((club) => (
                <option key={club.id} value={club.id}>
                  {club.name} ({club.shortName})
                </option>
              ))}
            </select>
          ) : (
            <div className="mb-2.5 rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm font-bold text-white">
              {awayClub.name} ({awayClub.shortName})
              {!playAtHome && (
                <span className="ml-2 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] text-sky-300">
                  SEU CLUBE
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-slate-400">
              Formação
              <select
                value={awayFormation}
                onChange={(e) =>
                  handleLiveTacticsChange('away', e.target.value as FormationId, awayPosture)
                }
                disabled={mode === 'friendly' && playAtHome}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none disabled:opacity-60"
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
                value={awayPosture}
                onChange={(e) =>
                  handleLiveTacticsChange('away', awayFormation, e.target.value as TacticalPosture)
                }
                disabled={mode === 'friendly' && playAtHome}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-sky-500 focus:outline-none disabled:opacity-60"
              >
                {POSTURE_IDS.map((p) => (
                  <option key={p} value={p}>
                    {POSTURES[p].label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </section>

      {/* Resumo Financeiro Pós-Jogo (Amistoso da Carreira) */}
      {postMatchReport && (
        <section className="rounded-2xl border border-emerald-500/40 bg-emerald-950/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Balanço Pós-Jogo Contabilizado no Clube
            </h3>
            <span
              className={`text-sm font-black ${
                postMatchReport.netBalance >= 0 ? 'text-emerald-300' : 'text-rose-400'
              }`}
            >
              Resultado Líquido: {postMatchReport.netBalance >= 0 ? '+' : ''}
              {fmt(postMatchReport.netBalance)}
            </span>
          </div>
          <div className="mt-3 grid gap-2 text-xs sm:grid-cols-5">
            <div className="rounded-lg bg-slate-950/60 p-2.5">
              <span className="text-slate-400">Bilheteria</span>
              <div className="font-bold text-emerald-300">+{fmt(postMatchReport.ticketRevenue)}</div>
            </div>
            <div className="rounded-lg bg-slate-950/60 p-2.5">
              <span className="text-slate-400">Premiação</span>
              <div className="font-bold text-emerald-300">+{fmt(postMatchReport.prizeRevenue)}</div>
            </div>
            <div className="rounded-lg bg-slate-950/60 p-2.5">
              <span className="text-slate-400">Patrocínio + Metas</span>
              <div className="font-bold text-amber-300">
                +{fmt(postMatchReport.sponsorFixedRevenue + postMatchReport.sponsorBonusRevenue)}
              </div>
            </div>
            <div className="rounded-lg bg-slate-950/60 p-2.5">
              <span className="text-slate-400">Salários</span>
              <div className="font-bold text-rose-300">-{fmt(postMatchReport.salariesExpense)}</div>
            </div>
            <div className="rounded-lg bg-slate-950/60 p-2.5">
              <span className="text-slate-400">Manutenção</span>
              <div className="font-bold text-rose-300">-{fmt(postMatchReport.maintenanceExpense)}</div>
            </div>
          </div>
          {postMatchReport.completedGoals.length > 0 && (
            <div className="mt-2 text-xs font-semibold text-amber-300">
              Meta(s) de patrocínio concluída(s): {postMatchReport.completedGoals.join(' • ')}
            </div>
          )}
        </section>
      )}

      {/* Placar */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-xl">
        <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
          <div className="flex flex-1 items-center justify-end gap-3 text-right">
            <div>
              <h2 className="text-lg font-bold text-white">{matchState.home.clubName}</h2>
              <p className="text-xs text-slate-400">
                {matchState.home.tactics.formation} • {POSTURES[matchState.home.tactics.posture].label}
              </p>
            </div>
            <div
              className="flex h-12 w-12 items-center justify-center rounded-xl text-sm font-black text-white ring-2 ring-white/15"
              style={{ backgroundColor: matchState.home.primaryColor }}
            >
              {matchState.home.shortName}
            </div>
          </div>

          <div className="flex flex-col items-center px-6">
            <div className="flex items-center gap-4">
              <span className="text-4xl font-black tabular-nums text-white">
                {matchState.home.stats.goals}
              </span>
              <span className="text-xl font-bold text-slate-500">×</span>
              <span className="text-4xl font-black tabular-nums text-white">
                {matchState.away.stats.goals}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="rounded-full bg-slate-800 px-3 py-0.5 text-xs font-bold tabular-nums text-emerald-400">
                {matchState.minute}&apos;
              </span>
              <span className="text-xs text-slate-400">{getStatusLabel(matchState.status)}</span>
            </div>
            <div className="mt-2 flex items-center gap-1">
              {([1, 2, 4] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`rounded px-2 py-0.5 text-[11px] font-semibold transition ${
                    speed === s
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-1 items-center gap-3 text-left">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-xl text-sm font-black text-white ring-2 ring-white/15"
              style={{ backgroundColor: matchState.away.primaryColor }}
            >
              {matchState.away.shortName}
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">{matchState.away.clubName}</h2>
              <p className="text-xs text-slate-400">
                {matchState.away.tactics.formation} • {POSTURES[matchState.away.tactics.posture].label}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Radar + Setores + Substituições + Estatísticas + Log */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <PitchRadar
            ballZone={matchState.ballZone}
            possession={matchState.possession}
            homeShortName={matchState.home.shortName}
            awayShortName={matchState.away.shortName}
            homeColor={matchState.home.primaryColor}
            awayColor={matchState.away.primaryColor}
            lastEventType={lastEvent?.type}
          />

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Activity className="h-4 w-4 text-emerald-400" />
                Força Efetiva por Setor (Ao Vivo)
              </h3>
              <span className="text-[11px] text-slate-400">
                Seed: <code className="text-slate-300">{matchState.seed}</code>
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                { label: 'Goleiro', h: matchState.home.ratings.goalkeeper, a: matchState.away.ratings.goalkeeper },
                { label: 'Defesa', h: matchState.home.ratings.defense, a: matchState.away.ratings.defense },
                { label: 'Meio-Campo', h: matchState.home.ratings.midfield, a: matchState.away.ratings.midfield },
                { label: 'Ataque', h: matchState.home.ratings.attack, a: matchState.away.ratings.attack },
                { label: 'Condicionamento (%)', h: matchState.home.ratings.averageCondition, a: matchState.away.ratings.averageCondition },
              ].map((row) => (
                <div key={row.label} className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-2 text-right font-semibold tabular-nums text-emerald-300">
                    {row.h}
                  </span>
                  <div className="col-span-8">
                    <div className="mb-0.5 text-center text-[11px] text-slate-400">{row.label}</div>
                    <div className="flex h-2 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${(row.h / Math.max(1, row.h + row.a)) * 100}%` }}
                      />
                      <div
                        className="h-full bg-sky-500 transition-all duration-300"
                        style={{ width: `${(row.a / Math.max(1, row.h + row.a)) * 100}%` }}
                      />
                    </div>
                  </div>
                  <span className="col-span-2 font-semibold tabular-nums text-sky-300">
                    {row.a}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                Substituições ao Vivo ({controlledTeam.shortName})
              </h3>
              <span className="text-xs text-slate-400">
                Usadas: {controlledTeam.substitutionsUsed}/{controlledTeam.maxSubstitutions}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <select
                value={subOutId}
                onChange={(e) => setSubOutId(e.target.value)}
                disabled={matchState.status === 'finished'}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="">Sai (em campo)...</option>
                {controlledTeam.onPitch
                  .filter((p) => !p.sentOff)
                  .sort((a, b) => a.condition - b.condition)
                  .map((p) => (
                    <option key={p.player.id} value={p.player.id}>
                      [{p.assignedSlot}] {p.player.name} ({Math.round(p.condition)}%)
                    </option>
                  ))}
              </select>

              <select
                value={subInId}
                onChange={(e) => setSubInId(e.target.value)}
                disabled={matchState.status === 'finished'}
                className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="">Entra (banco)...</option>
                {controlledTeam.bench.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.position}] {p.name} ({Math.round(p.condition)}%)
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleSubstitution}
                disabled={
                  !subOutId ||
                  !subInId ||
                  matchState.status === 'finished' ||
                  controlledTeam.substitutionsUsed >= controlledTeam.maxSubstitutions
                }
                className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30 transition hover:bg-emerald-500/15 disabled:opacity-40"
              >
                Confirmar Troca
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <BarChart3 className="h-4 w-4 text-emerald-400" />
              Estatísticas da Partida
            </h3>

            <div className="space-y-2 text-xs">
              {[
                { label: 'Posse de Bola', h: `${matchState.home.stats.possessionPct}%`, a: `${matchState.away.stats.possessionPct}%` },
                { label: 'Finalizações (Alvo)', h: `${matchState.home.stats.shots} (${matchState.home.stats.shotsOnTarget})`, a: `${matchState.away.stats.shots} (${matchState.away.stats.shotsOnTarget})` },
                { label: 'Gols Esperados (xG)', h: matchState.home.stats.expectedGoals.toFixed(2), a: matchState.away.stats.expectedGoals.toFixed(2) },
                { label: 'Bolas na Trave', h: matchState.home.stats.woodwork, a: matchState.away.stats.woodwork },
                { label: 'Defesas', h: matchState.home.stats.saves, a: matchState.away.stats.saves },
                { label: 'Escanteios', h: matchState.home.stats.corners, a: matchState.away.stats.corners },
                { label: 'Faltas', h: matchState.home.stats.fouls, a: matchState.away.stats.fouls },
                { label: 'Cartões (A / V)', h: `${matchState.home.stats.yellowCards} / ${matchState.home.stats.redCards}`, a: `${matchState.away.stats.yellowCards} / ${matchState.away.stats.redCards}` },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="flex items-center justify-between rounded-lg bg-slate-950/60 px-3 py-1.5"
                >
                  <span className="w-20 font-semibold tabular-nums text-emerald-300">{stat.h}</span>
                  <span className="text-slate-400">{stat.label}</span>
                  <span className="w-20 text-right font-semibold tabular-nums text-sky-300">{stat.a}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Registro de Lances</h3>
              <span className="text-xs text-slate-400">{matchState.events.length} eventos</span>
            </div>
            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1 text-xs">
              {reversedEvents.length === 0 ? (
                <p className="py-8 text-center text-slate-500">
                  Clique em <strong>Iniciar</strong> ou <strong>Simular</strong> para rodar a partida.
                </p>
              ) : (
                reversedEvents.map((evt) => {
                  const isGoal = evt.type === 'goal' || evt.type === 'penalty_goal';
                  return (
                    <div
                      key={evt.id}
                      className={`flex items-start gap-2 rounded-lg px-2.5 py-1.5 ${
                        isGoal
                          ? 'bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-500/30'
                          : 'bg-slate-950/60 text-slate-300'
                      }`}
                    >
                      <span className="w-8 shrink-0 font-bold tabular-nums text-slate-400">
                        {evt.minute}&apos;
                      </span>
                      <span className="shrink-0">{getEventIcon(evt.type)}</span>
                      <span className="leading-snug">{evt.label}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Monte Carlo (Modo Lab) OU Histórico Recente (Modo Carreira) */}
      {mode === 'lab' ? (
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Sparkles className="h-4 w-4 text-amber-400" />
                Teste de Equilíbrio em Lote (Monte Carlo)
              </h3>
              <p className="text-xs text-slate-400">
                Simulações instantâneas em massa sem afetar seu save.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => runBatchMonteCarlo(100)}
                className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/30 hover:bg-amber-500/15"
              >
                Simular 100 jogos
              </button>
              <button
                type="button"
                onClick={() => runBatchMonteCarlo(500)}
                className="rounded-lg bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 ring-1 ring-amber-500/40 hover:bg-amber-500/25"
              >
                Simular 500 jogos
              </button>
            </div>
          </div>

          {batchSummary && (
            <div className="mt-4 space-y-3 border-t border-slate-800 pt-4">
              <div>
                <div className="mb-1 flex justify-between text-xs font-semibold">
                  <span className="text-emerald-300">
                    {homeClub.shortName}: {batchSummary.homeWins}V (
                    {Math.round((batchSummary.homeWins / batchSummary.matches) * 100)}%)
                  </span>
                  <span className="text-slate-400">
                    Empates: {batchSummary.draws} (
                    {Math.round((batchSummary.draws / batchSummary.matches) * 100)}%)
                  </span>
                  <span className="text-sky-300">
                    {awayClub.shortName}: {batchSummary.awayWins}V (
                    {Math.round((batchSummary.awayWins / batchSummary.matches) * 100)}%)
                  </span>
                </div>
                <div className="flex h-3 overflow-hidden rounded-full bg-slate-800">
                  <div className="bg-emerald-500" style={{ width: `${(batchSummary.homeWins / batchSummary.matches) * 100}%` }} />
                  <div className="bg-slate-500" style={{ width: `${(batchSummary.draws / batchSummary.matches) * 100}%` }} />
                  <div className="bg-sky-500" style={{ width: `${(batchSummary.awayWins / batchSummary.matches) * 100}%` }} />
                </div>
              </div>

              <div className="grid gap-2 text-xs sm:grid-cols-4">
                <div className="rounded-lg bg-slate-950/70 p-2.5">
                  <div className="text-slate-400">Média de Gols / Jogo</div>
                  <div className="mt-0.5 text-sm font-bold text-white">
                    {batchSummary.avgHomeGoals} × {batchSummary.avgAwayGoals}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-950/70 p-2.5">
                  <div className="text-slate-400">Finalizações</div>
                  <div className="mt-0.5 text-sm font-bold text-white">
                    {batchSummary.avgHomeShots} × {batchSummary.avgAwayShots}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-950/70 p-2.5">
                  <div className="text-slate-400">Posse Média</div>
                  <div className="mt-0.5 text-sm font-bold text-white">
                    {batchSummary.avgHomePoss}% × {100 - batchSummary.avgHomePoss}%
                  </div>
                </div>
                <div className="rounded-lg bg-slate-950/70 p-2.5">
                  <div className="text-slate-400">Maior Placar</div>
                  <div className="mt-0.5 text-sm font-bold text-white">
                    {homeClub.shortName} {batchSummary.maxHomeGoals} • {awayClub.shortName}{' '}
                    {batchSummary.maxAwayGoals}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      ) : (
        matchHistory.length > 0 && (
          <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <h3 className="mb-3 text-sm font-bold text-white">Histórico Recente do Clube</h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {matchHistory.slice(0, 6).map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      {m.homeName} {m.homeGoals} × {m.awayGoals} {m.awayName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Rodada {m.round} • Público {m.attendance.toLocaleString('pt-BR')}
                    </div>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                      m.result === 'win'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : m.result === 'draw'
                          ? 'bg-slate-700 text-slate-300'
                          : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {m.result === 'win' ? 'V' : m.result === 'draw' ? 'E' : 'D'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )
      )}
    </div>
  );
}
