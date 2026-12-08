import type {
  BallZone,
  Club,
  LivePlayerState,
  MatchEnvironment,
  MatchEvent,
  MatchResultSummary,
  MatchSide,
  MatchState,
  Player,
  SimulateMatchOptions,
  TeamLiveState,
  TeamMatchStats,
  TeamTactics,
} from '../types';
import { normalizeSeed, SeededRng } from './rng';
import {
  assignPlayersToFormationSlots,
  calculateSectorRatings,
  calculateStadiumCapacity,
  clamp,
  FORMATIONS,
  POSTURES,
} from './tacticalModel';

function createEmptyStats(): TeamMatchStats {
  return {
    goals: 0,
    possessionTicks: 0,
    possessionPct: 50,
    shots: 0,
    shotsOnTarget: 0,
    woodwork: 0,
    saves: 0,
    corners: 0,
    fouls: 0,
    yellowCards: 0,
    redCards: 0,
    expectedGoals: 0,
  };
}

function buildTeamLiveState(
  club: Club,
  maxSubstitutions: number,
): Omit<TeamLiveState, 'ratings'> {
  const playerMap = new Map<string, Player>(club.squad.map((p) => [p.id, p]));
  const starters = club.startingXIIds
    .map((id) => playerMap.get(id))
    .filter((p): p is Player => Boolean(p))
    .slice(0, 11);

  // Fallback se startingXIIds estiver incompleto
  if (starters.length < 11) {
    for (const p of club.squad) {
      if (starters.length >= 11) break;
      if (!starters.some((s) => s.id === p.id)) {
        starters.push(p);
      }
    }
  }

  const starterIds = new Set(starters.map((p) => p.id));
  const bench = club.benchIds
    .map((id) => playerMap.get(id))
    .filter((p): p is Player => p !== undefined && !starterIds.has(p.id));

  // Completa banco com atletas disponíveis não listados
  for (const p of club.squad) {
    if (!starterIds.has(p.id) && !bench.some((b) => b.id === p.id)) {
      bench.push(p);
    }
  }

  const assigned = assignPlayersToFormationSlots(starters, club.tactics.formation);
  const onPitch: LivePlayerState[] = assigned.map(({ player, assignedSlot }) => ({
    player,
    assignedSlot,
    condition: clamp(player.condition, 10, 100),
    yellowCards: 0,
    sentOff: false,
    injured: false,
    goals: 0,
    assists: 0,
    saves: 0,
  }));

  return {
    clubId: club.id,
    clubName: club.name,
    shortName: club.shortName,
    primaryColor: club.homeKit.primary,
    secondaryColor: club.homeKit.secondary,
    tactics: { ...club.tactics },
    chemistry: club.chemistry,
    onPitch,
    bench,
    substitutionsUsed: 0,
    maxSubstitutions,
    stats: createEmptyStats(),
  };
}

function refreshRatings(state: MatchState): void {
  state.home.ratings = calculateSectorRatings(
    state.home,
    state.away.tactics.posture,
    state.environment,
    true,
  );
  state.away.ratings = calculateSectorRatings(
    state.away,
    state.home.tactics.posture,
    state.environment,
    false,
  );
}

function cloneMatchState(state: MatchState): MatchState {
  return {
    ...state,
    environment: { ...state.environment },
    home: {
      ...state.home,
      tactics: { ...state.home.tactics },
      stats: { ...state.home.stats },
      ratings: { ...state.home.ratings },
      onPitch: state.home.onPitch.map((p) => ({ ...p })),
      bench: [...state.home.bench],
    },
    away: {
      ...state.away,
      tactics: { ...state.away.tactics },
      stats: { ...state.away.stats },
      ratings: { ...state.away.ratings },
      onPitch: state.away.onPitch.map((p) => ({ ...p })),
      bench: [...state.away.bench],
    },
    events: [...state.events],
  };
}

function createEventId(minute: number, count: number): string {
  return `evt-${minute}-${count}`;
}

function pickShooter(team: TeamLiveState, rng: SeededRng): LivePlayerState {
  const active = team.onPitch.filter((p) => !p.sentOff && p.assignedSlot !== 'GOL');
  if (active.length === 0) {
    return team.onPitch.find((p) => !p.sentOff) ?? team.onPitch[0];
  }
  const slotWeights: Record<string, number> = {
    ATA: 4.5,
    MEI: 2.3,
    LAT: 0.9,
    ZAG: 0.5,
  };
  const weights = active.map((p) => {
    const base = slotWeights[p.assignedSlot] ?? 1;
    const skill = (p.player.attributes.finishing * 0.65 + p.player.attributes.dribbling * 0.35) / 50;
    return base * Math.max(0.3, skill) * (0.5 + p.condition / 200);
  });
  return rng.weightedPick(active, weights);
}

function pickAssister(
  team: TeamLiveState,
  shooterId: string,
  rng: SeededRng,
): LivePlayerState | undefined {
  const candidates = team.onPitch.filter(
    (p) => !p.sentOff && p.player.id !== shooterId && p.assignedSlot !== 'GOL',
  );
  if (candidates.length === 0) return undefined;
  const slotWeights: Record<string, number> = {
    MEI: 3.4,
    LAT: 2.2,
    ATA: 2.0,
    ZAG: 0.6,
  };
  const weights = candidates.map((p) => {
    const base = slotWeights[p.assignedSlot] ?? 1;
    const skill = (p.player.attributes.passing * 0.6 + p.player.attributes.vision * 0.4) / 50;
    return base * Math.max(0.3, skill);
  });
  return rng.weightedPick(candidates, weights);
}

function pickDefender(team: TeamLiveState, rng: SeededRng): LivePlayerState {
  const active = team.onPitch.filter((p) => !p.sentOff && p.assignedSlot !== 'GOL');
  if (active.length === 0) {
    return team.onPitch.find((p) => !p.sentOff) ?? team.onPitch[0];
  }
  const slotWeights: Record<string, number> = {
    ZAG: 3.2,
    LAT: 2.4,
    MEI: 2.0,
    ATA: 0.7,
  };
  const weights = active.map((p) => slotWeights[p.assignedSlot] ?? 1);
  return rng.weightedPick(active, weights);
}

function getGoalkeeper(team: TeamLiveState): LivePlayerState | undefined {
  return (
    team.onPitch.find((p) => !p.sentOff && p.assignedSlot === 'GOL') ??
    team.onPitch.find((p) => !p.sentOff)
  );
}

function applyMinuteFatigue(team: TeamLiveState): void {
  const posture = POSTURES[team.tactics.posture];
  for (const live of team.onPitch) {
    if (live.sentOff) continue;
    const isGk = live.assignedSlot === 'GOL';
    const staminaFactor = 1.35 - (live.player.attributes.stamina / 100) * 0.72;
    const baseDrain = isGk ? 0.11 : 0.37;
    const drain = baseDrain * staminaFactor * posture.staminaDrainMultiplier;
    live.condition = Number(clamp(live.condition - drain, 5, 100).toFixed(2));
  }
}

function updatePossessionPercentages(state: MatchState): void {
  const total = state.home.stats.possessionTicks + state.away.stats.possessionTicks;
  if (total <= 0) {
    state.home.stats.possessionPct = 50;
    state.away.stats.possessionPct = 50;
    return;
  }
  const homePct = Math.round((state.home.stats.possessionTicks / total) * 100);
  state.home.stats.possessionPct = homePct;
  state.away.stats.possessionPct = 100 - homePct;
}

/**
 * Cria uma sessão inicial de partida pronta para simulação minuto a minuto ou completa.
 */
export function createMatchState(
  homeClub: Club,
  awayClub: Club,
  options: SimulateMatchOptions = {},
): MatchState {
  const seed = normalizeSeed(options.seed);
  const stadiumCapacity = calculateStadiumCapacity(homeClub.complex.stadium);
  const neutralVenue = Boolean(options.neutralVenue);

  // Ocupação padrão baseada no prestígio somado dos clubes quando não fornecida
  const defaultOccupancy = clamp(
    0.45 + ((homeClub.prestige + awayClub.prestige) / 200) * 0.5,
    0.35,
    0.98,
  );
  const occupancyRate = clamp(options.occupancyRate ?? defaultOccupancy, 0.15, 1);
  const attendance = Math.round(stadiumCapacity * occupancyRate);

  const environment: MatchEnvironment = {
    stadiumCapacity,
    attendance,
    occupancyRate: Number(occupancyRate.toFixed(2)),
    pitchLevel: homeClub.complex.pitchAndLighting,
    neutralVenue,
  };

  const maxSubs = options.maxSubstitutions ?? 5;
  const homeBase = buildTeamLiveState(homeClub, maxSubs);
  const awayBase = buildTeamLiveState(awayClub, maxSubs);

  const emptyRating = {
    goalkeeper: 50,
    defense: 50,
    midfield: 50,
    attack: 50,
    overall: 50,
    averageCondition: 100,
    chemistryBonus: 0,
    homeAdvantageBonus: 0,
    pitchBonus: 0,
    postureMatchupBonus: 0,
  };

  const state: MatchState = {
    seed,
    rngState: seed,
    minute: 0,
    status: 'not_started',
    ballZone: 2,
    possession: 'home',
    environment,
    home: { ...homeBase, ratings: { ...emptyRating } },
    away: { ...awayBase, ratings: { ...emptyRating } },
    events: [],
  };

  refreshRatings(state);
  return state;
}

/**
 * Executa uma substituição ao vivo (retorna novo MatchState imutável).
 */
export function applySubstitution(
  currentState: MatchState,
  side: MatchSide,
  playerOutId: string,
  playerInId: string,
): MatchState {
  if (currentState.status === 'finished') return currentState;

  const state = cloneMatchState(currentState);
  const team = state[side];

  if (team.substitutionsUsed >= team.maxSubstitutions) return currentState;

  const outIndex = team.onPitch.findIndex(
    (p) => p.player.id === playerOutId && !p.sentOff,
  );
  const inIndex = team.bench.findIndex((p) => p.id === playerInId);

  if (outIndex === -1 || inIndex === -1) return currentState;

  const outgoing = team.onPitch[outIndex];
  const [incoming] = team.bench.splice(inIndex, 1);

  team.onPitch[outIndex] = {
    player: incoming,
    assignedSlot: outgoing.assignedSlot,
    condition: clamp(incoming.condition, 10, 100),
    yellowCards: 0,
    sentOff: false,
    injured: false,
    goals: 0,
    assists: 0,
    saves: 0,
  };
  team.substitutionsUsed += 1;

  state.events.push({
    id: createEventId(state.minute, state.events.length),
    minute: state.minute,
    type: 'substitution',
    side,
    playerId: incoming.id,
    playerName: incoming.name,
    secondaryPlayerName: outgoing.player.name,
    zone: 2,
    label: `Substituição (${team.shortName}): entra ${incoming.name}, sai ${outgoing.player.name}`,
  });

  refreshRatings(state);
  return state;
}

/**
 * Altera formação e/ou postura tática de uma equipe durante a partida.
 */
export function updateTeamTactics(
  currentState: MatchState,
  side: MatchSide,
  tactics: TeamTactics,
): MatchState {
  if (currentState.status === 'finished') return currentState;

  const state = cloneMatchState(currentState);
  const team = state[side];

  const changed =
    team.tactics.formation !== tactics.formation ||
    team.tactics.posture !== tactics.posture;

  if (!changed) return currentState;

  team.tactics = { ...tactics };

  // Reatribui slots dos jogadores ativos quando a formação muda
  const active = team.onPitch.filter((p) => !p.sentOff);
  const reassigned = assignPlayersToFormationSlots(
    active.map((a) => a.player),
    tactics.formation,
  );
  const slotByPlayerId = new Map(
    reassigned.map((r) => [r.player.id, r.assignedSlot]),
  );
  for (const live of team.onPitch) {
    const newSlot = slotByPlayerId.get(live.player.id);
    if (newSlot) {
      live.assignedSlot = newSlot;
    }
  }

  state.events.push({
    id: createEventId(state.minute, state.events.length),
    minute: state.minute,
    type: 'tactical_change',
    side,
    zone: state.ballZone,
    label: `Ajuste tático (${team.shortName}): ${FORMATIONS[tactics.formation].id} • ${POSTURES[tactics.posture].label}`,
  });

  refreshRatings(state);
  return state;
}

/**
 * Avança a simulação em exatamente 1 minuto (1' a 90').
 * Função pura e determinística dado o `rngState` contido em `MatchState`.
 */
export function stepMinute(currentState: MatchState): MatchState {
  if (currentState.status === 'finished') return currentState;

  const state = cloneMatchState(currentState);
  const rng = new SeededRng(state.rngState);

  if (state.status === 'not_started') {
    state.status = 'first_half';
    state.events.push({
      id: createEventId(0, state.events.length),
      minute: 0,
      type: 'kickoff',
      zone: 2,
      label: `Início de jogo — ${state.home.shortName} x ${state.away.shortName}`,
    });
  } else if (state.status === 'halftime') {
    state.status = 'second_half';
  }

  state.minute += 1;
  const minute = state.minute;

  // 1. Atualiza fadiga e recalcula força por setor
  applyMinuteFatigue(state.home);
  applyMinuteFatigue(state.away);
  refreshRatings(state);

  // 2. Disputa de posse no meio-campo
  const midDiff = state.home.ratings.midfield - state.away.ratings.midfield;
  const continuityBias = state.possession === 'home' ? 1.2 : -1.2;
  const homePossProb = clamp(1 / (1 + Math.exp(-(midDiff + continuityBias) / 14)), 0.24, 0.76);
  const attackerSide: MatchSide = rng.chance(homePossProb) ? 'home' : 'away';
  const defenderSide: MatchSide = attackerSide === 'home' ? 'away' : 'home';

  state.possession = attackerSide;
  const attacker = state[attackerSide];
  const defender = state[defenderSide];
  attacker.stats.possessionTicks += 1;
  updatePossessionPercentages(state);

  const pushEvent = (event: Omit<MatchEvent, 'id' | 'minute'>): void => {
    state.events.push({
      ...event,
      id: createEventId(minute, state.events.length),
      minute,
    });
  };

  // Zona padrão de construção
  const buildZone: BallZone = attackerSide === 'home' ? 3 : 1;
  const attackBoxZone: BallZone = attackerSide === 'home' ? 4 : 0;

  // 3. Eventos secundários controlados: falta, cartão, pênalti, lesão
  const defenderPosture = POSTURES[defender.tactics.posture];
  const attackerPosture = POSTURES[attacker.tactics.posture];
  const foulProb = 0.2 * defenderPosture.foulRiskMultiplier;

  let minuteResolved = false;

  if (rng.chance(foulProb)) {
    defender.stats.fouls += 1;
    const fouler = pickDefender(defender, rng);

    // Pênalti raro quando há superioridade ofensiva perto da área
    const penaltyProb = clamp(
      0.011 * Math.exp((attacker.ratings.attack - defender.ratings.defense) / 40),
      0.004,
      0.025,
    );

    if (rng.chance(penaltyProb)) {
      state.ballZone = attackBoxZone;
      const taker = pickShooter(attacker, rng);
      const gk = getGoalkeeper(defender);
      const gkSkill = gk ? gk.player.attributes.goalkeeping : 40;
      const conversionProb = clamp(
        0.77 + (taker.player.attributes.finishing - gkSkill) * 0.0025,
        0.62,
        0.89,
      );

      attacker.stats.shots += 1;
      attacker.stats.expectedGoals = Number((attacker.stats.expectedGoals + 0.76).toFixed(2));

      if (rng.chance(conversionProb)) {
        attacker.stats.goals += 1;
        attacker.stats.shotsOnTarget += 1;
        taker.goals += 1;
        pushEvent({
          type: 'penalty_goal',
          side: attackerSide,
          playerId: taker.player.id,
          playerName: taker.player.name,
          zone: attackBoxZone,
          label: `Gol de pênalti — ${taker.player.name} (${attacker.shortName})`,
        });
      } else {
        if (rng.chance(0.65) && gk) {
          attacker.stats.shotsOnTarget += 1;
          defender.stats.saves += 1;
          gk.saves += 1;
          pushEvent({
            type: 'penalty_missed',
            side: attackerSide,
            playerId: taker.player.id,
            playerName: taker.player.name,
            secondaryPlayerName: gk.player.name,
            zone: attackBoxZone,
            label: `Pênalti defendido — ${gk.player.name} para ${taker.player.name}`,
          });
        } else {
          pushEvent({
            type: 'penalty_missed',
            side: attackerSide,
            playerId: taker.player.id,
            playerName: taker.player.name,
            zone: attackBoxZone,
            label: `Pênalti desperdiçado — ${taker.player.name} (${attacker.shortName})`,
          });
        }
      }
      minuteResolved = true;
    } else if (rng.chance(0.165)) {
      // Cartão amarelo ou vermelho
      state.ballZone = buildZone;
      const straightRed = rng.chance(0.035);
      if (straightRed || fouler.yellowCards >= 1) {
        fouler.sentOff = true;
        defender.stats.redCards += 1;
        if (!straightRed) {
          fouler.yellowCards += 1;
          defender.stats.yellowCards += 1;
        }
        pushEvent({
          type: 'red_card',
          side: defenderSide,
          playerId: fouler.player.id,
          playerName: fouler.player.name,
          zone: buildZone,
          label: `Cartão vermelho — ${fouler.player.name} (${defender.shortName})`,
        });
      } else {
        fouler.yellowCards += 1;
        defender.stats.yellowCards += 1;
        pushEvent({
          type: 'yellow_card',
          side: defenderSide,
          playerId: fouler.player.id,
          playerName: fouler.player.name,
          zone: buildZone,
          label: `Cartão amarelo — ${fouler.player.name} (${defender.shortName})`,
        });
      }
    }
  }

  // Risco raro de lesão (reduzido por gramado evoluído, aumentado por cansaço extremo)
  if (!minuteResolved) {
    const pitchProtection = 1 - ((clamp(state.environment.pitchLevel, 1, 10) - 1) / 9) * 0.55;
    const avgCond = attacker.ratings.averageCondition;
    const fatigueRisk = avgCond < 50 ? 1.8 : avgCond < 65 ? 1.25 : 1.0;
    const injuryProb = 0.0014 * pitchProtection * fatigueRisk;

    if (rng.chance(injuryProb)) {
      const candidates = attacker.onPitch.filter((p) => !p.sentOff && !p.injured);
      if (candidates.length > 0) {
        const victim = rng.weightedPick(
          candidates,
          candidates.map((c) => 110 - c.condition),
        );
        victim.injured = true;
        victim.condition = Math.min(victim.condition, 35);
        pushEvent({
          type: 'injury',
          side: attackerSide,
          playerId: victim.player.id,
          playerName: victim.player.name,
          zone: 2,
          label: `Lesão — ${victim.player.name} (${attacker.shortName})`,
        });
      }
    }
  }

  // 4. Progressão ofensiva e criação de finalização
  if (!minuteResolved) {
    const attackPower = attacker.ratings.attack + attacker.ratings.midfield * 0.35;
    const defensePower = defender.ratings.defense + defender.ratings.midfield * 0.25;
    const attDefDiff = attackPower - defensePower;

    const tempoFactor = (attackerPosture.tempoMultiplier + defenderPosture.tempoMultiplier) / 2;
    // Gestão de resultado realista: equipes com vantagem ampla (3+ gols) reduzem ritmo ofensivo
    const goalLead = attacker.stats.goals - defender.stats.goals;
    const leadDamping = goalLead >= 3 ? Math.max(0.55, 1 - (goalLead - 2) * 0.14) : 1;
    const chanceProb = clamp(
      0.215 * tempoFactor * leadDamping * Math.exp(attDefDiff / 60),
      0.08,
      0.29,
    );

    if (rng.chance(chanceProb)) {
      state.ballZone = attackBoxZone;
      const shooter = pickShooter(attacker, rng);
      const gk = getGoalkeeper(defender);
      const gkEffective = defender.ratings.goalkeeper;

      const shooterFinishing =
        shooter.player.attributes.finishing * 0.72 + shooter.player.attributes.dribbling * 0.28;
      const finishDelta = shooterFinishing - gkEffective + attDefDiff * 0.3;

      // Probabilidade de conversão (xG do chute) calibrada para realismo
      const goalProb = clamp(0.118 * Math.exp(finishDelta / 85), 0.04, 0.195);

      attacker.stats.shots += 1;
      attacker.stats.expectedGoals = Number((attacker.stats.expectedGoals + goalProb).toFixed(2));

      const roll = rng.next();
      if (roll < goalProb) {
        attacker.stats.goals += 1;
        attacker.stats.shotsOnTarget += 1;
        shooter.goals += 1;

        const assister = rng.chance(0.76) ? pickAssister(attacker, shooter.player.id, rng) : undefined;
        if (assister) {
          assister.assists += 1;
        }

        pushEvent({
          type: 'goal',
          side: attackerSide,
          playerId: shooter.player.id,
          playerName: shooter.player.name,
          assistPlayerId: assister?.player.id,
          assistPlayerName: assister?.player.name,
          zone: attackBoxZone,
          label: assister
            ? `Gol — ${shooter.player.name} (Assist.: ${assister.player.name})`
            : `Gol — ${shooter.player.name} (${attacker.shortName})`,
        });
      } else if (roll < goalProb + 0.045) {
        attacker.stats.woodwork += 1;
        pushEvent({
          type: 'woodwork',
          side: attackerSide,
          playerId: shooter.player.id,
          playerName: shooter.player.name,
          zone: attackBoxZone,
          label: `Bola na trave — ${shooter.player.name} (${attacker.shortName})`,
        });
      } else if (roll < goalProb + 0.045 + 0.34) {
        attacker.stats.shotsOnTarget += 1;
        defender.stats.saves += 1;
        if (gk) {
          gk.saves += 1;
        }
        pushEvent({
          type: 'save',
          side: defenderSide,
          playerId: gk?.player.id,
          playerName: gk?.player.name,
          secondaryPlayerName: shooter.player.name,
          zone: attackBoxZone,
          label: `Defesa — ${gk?.player.name ?? 'Goleiro'} (${defender.shortName})`,
        });

        if (rng.chance(0.36)) {
          attacker.stats.corners += 1;
          pushEvent({
            type: 'corner',
            side: attackerSide,
            zone: attackBoxZone,
            label: `Escanteio — ${attacker.shortName}`,
          });
        }
      } else {
        // Finalização para fora (registra estatística e só gera evento ocasional para não poluir o feed)
        if (rng.chance(0.35)) {
          pushEvent({
            type: 'shot_off_target',
            side: attackerSide,
            playerId: shooter.player.id,
            playerName: shooter.player.name,
            zone: attackBoxZone,
            label: `Chute para fora — ${shooter.player.name} (${attacker.shortName})`,
          });
        }
      }
    } else {
      // Sem finalização: move a bola proporcionalmente ao domínio territorial
      const advanceProb = clamp(0.5 + attDefDiff / 60, 0.25, 0.8);
      if (rng.chance(advanceProb)) {
        state.ballZone = buildZone;
      } else {
        state.ballZone = 2;
      }
    }
  }

  // 5. Transições de intervalo (45') e fim de jogo (90')
  if (minute === 45) {
    state.status = 'halftime';
    state.ballZone = 2;
    for (const side of ['home', 'away'] as const) {
      for (const live of state[side].onPitch) {
        if (!live.sentOff && !live.injured) {
          live.condition = Number(clamp(live.condition + 4, 5, 100).toFixed(2));
        }
      }
    }
    refreshRatings(state);
    pushEvent({
      type: 'halftime',
      zone: 2,
      label: `Intervalo — ${state.home.shortName} ${state.home.stats.goals} x ${state.away.stats.goals} ${state.away.shortName}`,
    });
  } else if (minute >= 90) {
    state.status = 'finished';
    state.ballZone = 2;
    refreshRatings(state);
    pushEvent({
      type: 'fulltime',
      zone: 2,
      label: `Fim de jogo — ${state.home.shortName} ${state.home.stats.goals} x ${state.away.stats.goals} ${state.away.shortName}`,
    });
  }

  state.rngState = rng.getState();
  return state;
}

/**
 * Simula uma partida completa do minuto 0 ao 90 e retorna o estado final + resumo.
 */
export function simulateFullMatch(
  homeClub: Club,
  awayClub: Club,
  options: SimulateMatchOptions = {},
): MatchResultSummary {
  let state = createMatchState(homeClub, awayClub, options);
  while (state.status !== 'finished') {
    state = stepMinute(state);
  }

  const homeGoals = state.home.stats.goals;
  const awayGoals = state.away.stats.goals;
  const winner: MatchSide | 'draw' =
    homeGoals > awayGoals ? 'home' : awayGoals > homeGoals ? 'away' : 'draw';

  return {
    state,
    winner,
    score: {
      home: homeGoals,
      away: awayGoals,
    },
  };
}
