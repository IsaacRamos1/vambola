import type {
  FormationId,
  LivePlayerState,
  MatchEnvironment,
  Player,
  Position,
  SectorRatings,
  StadiumStands,
  TacticalPosture,
  TeamLiveState,
} from '../types';

export interface FormationConfig {
  id: FormationId;
  label: string;
  description: string;
  slots: Position[];
  defenseMod: number;
  midfieldMod: number;
  attackMod: number;
}

export interface PostureConfig {
  id: TacticalPosture;
  label: string;
  description: string;
  defenseBonus: number;
  midfieldBonus: number;
  attackBonus: number;
  staminaDrainMultiplier: number;
  foulRiskMultiplier: number;
  tempoMultiplier: number;
}

export const FORMATIONS: Record<FormationId, FormationConfig> = {
  '4-4-2': {
    id: '4-4-2',
    label: '4-4-2 Clássico',
    description: 'Equilíbrio sólido entre as três linhas e dupla de ataque.',
    slots: ['GOL', 'ZAG', 'ZAG', 'LAT', 'LAT', 'MEI', 'MEI', 'MEI', 'MEI', 'ATA', 'ATA'],
    defenseMod: 0.5,
    midfieldMod: 0.5,
    attackMod: 0.5,
  },
  '4-3-3': {
    id: '4-3-3',
    label: '4-3-3 Ofensivo',
    description: 'Pressão pelos lados e maior presença na área adversária.',
    slots: ['GOL', 'ZAG', 'ZAG', 'LAT', 'LAT', 'MEI', 'MEI', 'MEI', 'ATA', 'ATA', 'ATA'],
    defenseMod: -1.0,
    midfieldMod: -0.5,
    attackMod: 2.5,
  },
  '3-5-2': {
    id: '3-5-2',
    label: '3-5-2 Controle',
    description: 'Domínio numérico no meio-campo com alas de apoio.',
    slots: ['GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'MEI', 'MEI', 'MEI', 'ATA', 'ATA'],
    defenseMod: 0.0,
    midfieldMod: 2.5,
    attackMod: -0.5,
  },
  '4-2-3-1': {
    id: '4-2-3-1',
    label: '4-2-3-1 Moderno',
    description: 'Compactação defensiva com criação intensa no meio-campo.',
    slots: ['GOL', 'ZAG', 'ZAG', 'LAT', 'LAT', 'MEI', 'MEI', 'MEI', 'MEI', 'MEI', 'ATA'],
    defenseMod: 1.0,
    midfieldMod: 2.0,
    attackMod: -1.0,
  },
  '5-3-2': {
    id: '5-3-2',
    label: '5-3-2 Retranca',
    description: 'Linha de cinco defensores focada em proteger a área.',
    slots: ['GOL', 'ZAG', 'ZAG', 'ZAG', 'LAT', 'LAT', 'MEI', 'MEI', 'MEI', 'ATA', 'ATA'],
    defenseMod: 3.0,
    midfieldMod: -1.0,
    attackMod: -1.5,
  },
};

export const POSTURES: Record<TacticalPosture, PostureConfig> = {
  defensive: {
    id: 'defensive',
    label: 'Defensiva',
    description: 'Linhas baixas, menor desgaste físico e foco em neutralizar ataques.',
    defenseBonus: 3.5,
    midfieldBonus: -0.5,
    attackBonus: -3.0,
    staminaDrainMultiplier: 0.82,
    foulRiskMultiplier: 0.9,
    tempoMultiplier: 0.88,
  },
  balanced: {
    id: 'balanced',
    label: 'Equilibrada',
    description: 'Distribuição estável sem expor a defesa nem sacrificar o ataque.',
    defenseBonus: 0.5,
    midfieldBonus: 1.0,
    attackBonus: 0.5,
    staminaDrainMultiplier: 1.0,
    foulRiskMultiplier: 1.0,
    tempoMultiplier: 1.0,
  },
  offensive: {
    id: 'offensive',
    label: 'Ofensiva',
    description: 'Mais volume ofensivo e finalizações, deixando espaços atrás.',
    defenseBonus: -3.0,
    midfieldBonus: 0.5,
    attackBonus: 4.0,
    staminaDrainMultiplier: 1.18,
    foulRiskMultiplier: 1.05,
    tempoMultiplier: 1.16,
  },
  counter_attack: {
    id: 'counter_attack',
    label: 'Contra-Ataque',
    description: 'Bloco compacto que explora velocidade contra times adiantados.',
    defenseBonus: 2.0,
    midfieldBonus: -1.5,
    attackBonus: 1.5,
    staminaDrainMultiplier: 0.94,
    foulRiskMultiplier: 0.95,
    tempoMultiplier: 0.98,
  },
  high_press: {
    id: 'high_press',
    label: 'Pressão Alta',
    description: 'Marcação adiantada para sufocar a saída de bola; consome mais fôlego.',
    defenseBonus: -1.0,
    midfieldBonus: 3.5,
    attackBonus: 2.0,
    staminaDrainMultiplier: 1.48,
    foulRiskMultiplier: 1.28,
    tempoMultiplier: 1.14,
  },
};

/**
 * Matriz de vantagem/desvantagem entre posturas táticas.
 * Retorna bônus líquido (positivo = vantagem, negativo = vulnerabilidade)
 * aplicado sobre o setor principal afetado pelo confronto de estilos.
 */
const POSTURE_MATCHUP_MATRIX: Record<TacticalPosture, Record<TacticalPosture, number>> = {
  defensive: {
    defensive: 0,
    balanced: -0.5,
    offensive: -2.0,
    counter_attack: 3.5, // Nega espaço ao contra-ataque
    high_press: -2.5, // Sofre para sair da pressão
  },
  balanced: {
    defensive: 0.5,
    balanced: 0,
    offensive: 1.5,
    counter_attack: 1.5,
    high_press: -2.5,
  },
  offensive: {
    defensive: 2.5, // Fura retranca com volume
    balanced: -1.0,
    offensive: 0,
    counter_attack: -3.5, // Expõe as costas ao contra-ataque
    high_press: 0.5,
  },
  counter_attack: {
    defensive: -3.0, // Sem espaço para correr
    balanced: -1.5,
    offensive: 4.0, // Explora espaços abertos
    counter_attack: 0,
    high_press: 4.5, // Quebra linha alta com bolas longas
  },
  high_press: {
    defensive: 3.0, // Recupera bola perto da área
    balanced: 2.5, // Sufoca construção padrão
    offensive: -0.5,
    counter_attack: -4.0, // Vulnerável às costas da linha alta
    high_press: 0,
  },
};

export function getPostureMatchupBonus(
  myPosture: TacticalPosture,
  opponentPosture: TacticalPosture,
): number {
  return POSTURE_MATCHUP_MATRIX[myPosture][opponentPosture];
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function calculatePositionCompatibility(
  natural: Position,
  assigned: Position,
): number {
  if (natural === assigned) return 1.0;
  if (natural === 'GOL' || assigned === 'GOL') return 0.35;

  const order: Record<Exclude<Position, 'GOL'>, number> = {
    ZAG: 0,
    LAT: 1,
    MEI: 2,
    ATA: 3,
  };
  const dist = Math.abs(order[natural] - order[assigned]);
  if (dist === 1) return 0.88;
  if (dist === 2) return 0.74;
  return 0.6;
}

/**
 * Curva não-linear de eficiência por condicionamento físico.
 * Acima de 80% o jogador opera próximo de 100%; abaixo de 60% a queda acelera.
 */
export function calculateConditionMultiplier(condition: number): number {
  const c = clamp(condition, 0, 100);
  if (c >= 80) {
    return 0.97 + ((c - 80) / 20) * 0.03;
  }
  if (c >= 60) {
    return 0.90 + ((c - 60) / 20) * 0.07;
  }
  if (c >= 40) {
    return 0.79 + ((c - 40) / 20) * 0.11;
  }
  return 0.65 + (c / 40) * 0.14;
}

export function calculatePlayerOverall(player: Player): number {
  const a = player.attributes;
  let score: number;
  switch (player.position) {
    case 'GOL':
      score = a.goalkeeping * 0.65 + a.vision * 0.15 + a.passing * 0.1 + a.stamina * 0.1;
      break;
    case 'ZAG':
      score = a.tackling * 0.45 + a.stamina * 0.15 + a.pace * 0.15 + a.passing * 0.13 + a.vision * 0.12;
      break;
    case 'LAT':
      score = a.pace * 0.25 + a.tackling * 0.25 + a.stamina * 0.2 + a.passing * 0.18 + a.dribbling * 0.12;
      break;
    case 'MEI':
      score = a.passing * 0.3 + a.vision * 0.25 + a.dribbling * 0.18 + a.stamina * 0.15 + a.tackling * 0.12;
      break;
    case 'ATA':
      score = a.finishing * 0.38 + a.pace * 0.2 + a.dribbling * 0.2 + a.vision * 0.12 + a.passing * 0.1;
      break;
  }
  return Math.round(clamp(score, 1, 99));
}

const STRAIGHT_STAND_CAPACITY = [
  0, 600, 1400, 2400, 3600, 5000, 6500, 8000, 9500, 11000, 12500,
];
const CORNER_STAND_CAPACITY = [
  0, 400, 900, 1500, 2200, 3000, 3800, 4600, 5500, 6500, 7500,
];

export function getSectorCapacity(
  sector: keyof StadiumStands,
  level: number,
): number {
  const lvl = Math.round(clamp(level, 0, 10));
  const isCorner =
    sector === 'northeast' ||
    sector === 'southeast' ||
    sector === 'southwest' ||
    sector === 'northwest';
  return isCorner ? CORNER_STAND_CAPACITY[lvl] : STRAIGHT_STAND_CAPACITY[lvl];
}

export function calculateStadiumCapacity(stands: StadiumStands): number {
  const total =
    getSectorCapacity('north', stands.north) +
    getSectorCapacity('northeast', stands.northeast) +
    getSectorCapacity('east', stands.east) +
    getSectorCapacity('southeast', stands.southeast) +
    getSectorCapacity('south', stands.south) +
    getSectorCapacity('southwest', stands.southwest) +
    getSectorCapacity('west', stands.west) +
    getSectorCapacity('northwest', stands.northwest);
  // Mínimo de 500 torcedores em pé ao redor do alambrado mesmo no estádio nível 0
  return Math.max(500, total);
}

export function calculateHomeAdvantageBonus(
  environment: MatchEnvironment,
  isHome: boolean,
): number {
  if (!isHome || environment.neutralVenue) return 0;
  // Escala de +1.8 (estádio básico com pouca torcida) até +5.2 (estádio grande lotado)
  const capacityFactor = clamp(Math.log10(Math.max(1000, environment.stadiumCapacity) / 1000) / Math.log10(50), 0.15, 1);
  const crowdFactor = clamp(environment.occupancyRate, 0.2, 1);
  return Number((1.6 + capacityFactor * 2.1 + crowdFactor * 1.5).toFixed(2));
}

export function calculatePitchPassingBonus(pitchLevel: number): number {
  // Gramado nível 1 = 0, nível 10 = +2.7 pts de qualidade no meio/construção
  return Number((((clamp(pitchLevel, 1, 10) - 1) / 9) * 2.7).toFixed(2));
}

/**
 * Associa cada jogador titular ao slot mais compatível da formação escolhida.
 */
export function assignPlayersToFormationSlots(
  players: Player[],
  formationId: FormationId,
): Array<{ player: Player; assignedSlot: Position }> {
  const slots = [...FORMATIONS[formationId].slots];
  const remainingPlayers = [...players];
  const assignments: Array<{ player: Player; assignedSlot: Position }> = [];

  // Primeiro: encaixes exatos (começando por GOL para evitar goleiro na linha)
  const sortedSlotIndices = slots
    .map((slot, idx) => ({ slot, idx }))
    .sort((a, b) => (a.slot === 'GOL' ? -1 : b.slot === 'GOL' ? 1 : 0));

  const unfilledSlots: Position[] = [];

  for (const { slot } of sortedSlotIndices) {
    const exactIdx = remainingPlayers.findIndex((p) => p.position === slot);
    if (exactIdx !== -1) {
      const [matched] = remainingPlayers.splice(exactIdx, 1);
      assignments.push({ player: matched, assignedSlot: slot });
    } else {
      unfilledSlots.push(slot);
    }
  }

  // Segundo: encaixes por melhor compatibilidade + overall
  for (const slot of unfilledSlots) {
    if (remainingPlayers.length === 0) break;
    let bestIdx = 0;
    let bestScore = -1;
    for (let i = 0; i < remainingPlayers.length; i++) {
      const candidate = remainingPlayers[i];
      const compat = calculatePositionCompatibility(candidate.position, slot);
      const ovr = calculatePlayerOverall(candidate);
      const score = compat * 100 + ovr * 0.25;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    const [matched] = remainingPlayers.splice(bestIdx, 1);
    assignments.push({ player: matched, assignedSlot: slot });
  }

  return assignments;
}

function getEffectiveSkill(live: LivePlayerState, rawValue: number): number {
  const compat = calculatePositionCompatibility(live.player.position, live.assignedSlot);
  const cond = calculateConditionMultiplier(live.condition);
  return rawValue * compat * cond;
}

/**
 * Calcula a força efetiva por setor (Goleiro, Defesa, Meio-Campo, Ataque)
 * levando em conta atributos, posição, condicionamento, expulsões, entrosamento,
 * fator casa, gramado, formação e confronto de posturas táticas.
 */
export function calculateSectorRatings(
  team: Pick<TeamLiveState, 'onPitch' | 'tactics' | 'chemistry'>,
  opponentPosture: TacticalPosture,
  environment: MatchEnvironment,
  isHome: boolean,
): SectorRatings {
  const active = team.onPitch.filter((p) => !p.sentOff);
  const formation = FORMATIONS[team.tactics.formation];
  const posture = POSTURES[team.tactics.posture];

  // Penalidade por jogador a menos em campo (cartão vermelho)
  const missingPlayers = Math.max(0, 11 - active.length);
  const numericalPenalty = Math.pow(0.915, missingPlayers);

  // Goleiro
  const gkCandidate =
    active.find((p) => p.assignedSlot === 'GOL') ??
    active.reduce<LivePlayerState | undefined>(
      (best, curr) =>
        !best || curr.player.attributes.goalkeeping > best.player.attributes.goalkeeping
          ? curr
          : best,
      undefined,
    );

  const gkRaw = gkCandidate
    ? getEffectiveSkill(
        gkCandidate,
        gkCandidate.player.attributes.goalkeeping * 0.8 +
          gkCandidate.player.attributes.vision * 0.2,
      )
    : 25;

  // Contribuições ponderadas por setor para jogadores de linha
  let defSum = 0;
  let defWeight = 0;
  let midSum = 0;
  let midWeight = 0;
  let attSum = 0;
  let attWeight = 0;

  for (const live of active) {
    if (live === gkCandidate) continue;
    const a = live.player.attributes;

    const defScore = getEffectiveSkill(
      live,
      a.tackling * 0.5 + a.pace * 0.2 + a.vision * 0.15 + a.stamina * 0.15,
    );
    const midScore = getEffectiveSkill(
      live,
      a.passing * 0.34 + a.vision * 0.28 + a.dribbling * 0.18 + a.stamina * 0.12 + a.tackling * 0.08,
    );
    const attScore = getEffectiveSkill(
      live,
      a.finishing * 0.42 + a.dribbling * 0.22 + a.pace * 0.18 + a.passing * 0.1 + a.vision * 0.08,
    );

    switch (live.assignedSlot) {
      case 'ZAG':
        defSum += defScore * 1.4;
        defWeight += 1.4;
        midSum += midScore * 0.2;
        midWeight += 0.2;
        break;
      case 'LAT':
        defSum += defScore * 1.0;
        defWeight += 1.0;
        midSum += midScore * 0.6;
        midWeight += 0.6;
        attSum += attScore * 0.3;
        attWeight += 0.3;
        break;
      case 'MEI':
        defSum += defScore * 0.4;
        defWeight += 0.4;
        midSum += midScore * 1.3;
        midWeight += 1.3;
        attSum += attScore * 0.55;
        attWeight += 0.55;
        break;
      case 'ATA':
        midSum += midScore * 0.35;
        midWeight += 0.35;
        attSum += attScore * 1.5;
        attWeight += 1.5;
        break;
      case 'GOL':
        break;
    }
  }

  const baseDefense = defWeight > 0 ? defSum / defWeight : 35;
  const baseMidfield = midWeight > 0 ? midSum / midWeight : 35;
  const baseAttack = attWeight > 0 ? attSum / attWeight : 35;

  // Bônus contextuais
  const chemistryBonus = Number((((clamp(team.chemistry, 0, 100) - 50) / 50) * 3.5).toFixed(2));
  const homeAdvantageBonus = calculateHomeAdvantageBonus(environment, isHome);
  const pitchBonus = calculatePitchPassingBonus(environment.pitchLevel);
  const postureMatchupBonus = getPostureMatchupBonus(team.tactics.posture, opponentPosture);

  const defense = clamp(
    (baseDefense +
      formation.defenseMod +
      posture.defenseBonus +
      chemistryBonus * 0.8 +
      homeAdvantageBonus * 0.65 +
      postureMatchupBonus * 0.45) *
      numericalPenalty,
    15,
    99,
  );

  const midfield = clamp(
    (baseMidfield +
      formation.midfieldMod +
      posture.midfieldBonus +
      chemistryBonus +
      homeAdvantageBonus * 0.7 +
      pitchBonus +
      postureMatchupBonus * 0.55) *
      numericalPenalty,
    15,
    99,
  );

  const attack = clamp(
    (baseAttack +
      formation.attackMod +
      posture.attackBonus +
      chemistryBonus * 0.85 +
      homeAdvantageBonus * 0.75 +
      pitchBonus * 0.45 +
      postureMatchupBonus * 0.6) *
      numericalPenalty,
    15,
    99,
  );

  const goalkeeper = clamp(gkRaw + homeAdvantageBonus * 0.3, 15, 99);

  const averageCondition =
    active.length > 0
      ? active.reduce((acc, p) => acc + p.condition, 0) / active.length
      : 0;

  const overall = Number(
    (goalkeeper * 0.14 + defense * 0.28 + midfield * 0.3 + attack * 0.28).toFixed(1),
  );

  return {
    goalkeeper: Number(goalkeeper.toFixed(1)),
    defense: Number(defense.toFixed(1)),
    midfield: Number(midfield.toFixed(1)),
    attack: Number(attack.toFixed(1)),
    overall,
    averageCondition: Number(averageCondition.toFixed(1)),
    chemistryBonus,
    homeAdvantageBonus,
    pitchBonus,
    postureMatchupBonus,
  };
}
