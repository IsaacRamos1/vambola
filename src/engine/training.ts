import type { Club, Player, PlayerAttributes, Position } from '../types';
import { clamp } from './tacticalModel';

export type TrainingProgramId =
  | 'passing_vision'
  | 'finishing_dribbling'
  | 'defending_tackling'
  | 'physical_stamina'
  | 'goalkeeping_focus'
  | 'tactical_chemistry';

export interface TrainingProgram {
  id: TrainingProgramId;
  name: string;
  description: string;
  cost: number;
  baseEnergyCost: number;
  targetPositions: Position[] | 'ALL';
  primaryAttributes: Array<keyof PlayerAttributes>;
  chemistryGain: number;
  minCTLevel: number;
}

export interface TrainingResult {
  updatedClub: Club;
  cost: number;
  affectedPlayers: number;
  attributePointsGained: number;
  chemistryGain: number;
  averageEnergyCost: number;
}

export const TRAINING_PROGRAMS: TrainingProgram[] = [
  {
    id: 'passing_vision',
    name: 'Posse & Construção',
    description: 'Foco em Passe e Visão de Jogo para controlar o meio-campo.',
    cost: 8500,
    baseEnergyCost: 11,
    targetPositions: ['MEI', 'LAT', 'ZAG', 'ATA'],
    primaryAttributes: ['passing', 'vision'],
    chemistryGain: 2,
    minCTLevel: 1,
  },
  {
    id: 'finishing_dribbling',
    name: 'Finalização & Drible',
    description: 'Aprimora precisão de chute e 1x1 para atacantes e meias.',
    cost: 9500,
    baseEnergyCost: 12,
    targetPositions: ['ATA', 'MEI'],
    primaryAttributes: ['finishing', 'dribbling'],
    chemistryGain: 1,
    minCTLevel: 1,
  },
  {
    id: 'defending_tackling',
    name: 'Compactação & Desarme',
    description: 'Fortalece marcação e posicionamento da linha defensiva.',
    cost: 9000,
    baseEnergyCost: 12,
    targetPositions: ['ZAG', 'LAT', 'MEI'],
    primaryAttributes: ['tackling', 'stamina'],
    chemistryGain: 1,
    minCTLevel: 1,
  },
  {
    id: 'physical_stamina',
    name: 'Condicionamento & Velocidade',
    description: 'Eleva Velocidade e Resistência (Stamina) de todo o elenco.',
    cost: 11000,
    baseEnergyCost: 15,
    targetPositions: 'ALL',
    primaryAttributes: ['pace', 'stamina'],
    chemistryGain: 1,
    minCTLevel: 2,
  },
  {
    id: 'goalkeeping_focus',
    name: 'Reflexos & Saída de Gol',
    description: 'Treinamento intensivo dedicado aos goleiros do elenco.',
    cost: 7500,
    baseEnergyCost: 10,
    targetPositions: ['GOL'],
    primaryAttributes: ['goalkeeping', 'vision'],
    chemistryGain: 1,
    minCTLevel: 1,
  },
  {
    id: 'tactical_chemistry',
    name: 'Coletivo Tático & Entrosamento',
    description: 'Aumenta fortemente o entrosamento do elenco com menor desgaste físico.',
    cost: 12000,
    baseEnergyCost: 8,
    targetPositions: 'ALL',
    primaryAttributes: ['vision', 'passing'],
    chemistryGain: 6,
    minCTLevel: 3,
  },
];

export function getTrainingProgram(id: TrainingProgramId): TrainingProgram {
  return TRAINING_PROGRAMS.find((p) => p.id === id) ?? TRAINING_PROGRAMS[0];
}

/**
 * Executa uma sessão de treino no elenco considerando o nível do Centro de Treinamento (CT).
 * Função pura: retorna novo objeto `Club` + resumo numérico da evolução.
 */
export function executeTrainingSession(
  club: Club,
  programId: TrainingProgramId,
): TrainingResult {
  const program = getTrainingProgram(programId);
  const ctLevel = clamp(club.complex.trainingCenter, 1, 10);

  // CT mais alto aumenta ganho de atributo e reduz perda de condicionamento
  const efficiencyMultiplier = 1 + (ctLevel - 1) * 0.14;
  const fatigueReduction = 1 - (ctLevel - 1) * 0.03;
  const energyCost = Math.max(4, Math.round(program.baseEnergyCost * fatigueReduction));

  let affectedPlayers = 0;
  let totalPointsGained = 0;

  const updatedSquad: Player[] = club.squad.map((player) => {
    const isTarget =
      program.targetPositions === 'ALL' ||
      program.targetPositions.includes(player.position);

    if (!isTarget || player.injuredMatches > 0 || player.condition < 25) {
      return {
        ...player,
        attributes: { ...player.attributes },
      };
    }

    affectedPlayers += 1;
    const nextAttrs: PlayerAttributes = { ...player.attributes };

    for (const attr of program.primaryAttributes) {
      const current = nextAttrs[attr];
      // Curva realista: jogadores com atributo muito alto evoluem mais devagar
      const ceilingFactor = current >= 88 ? 0.5 : current >= 78 ? 0.75 : 1.0;
      const rawGain = 1 * efficiencyMultiplier * ceilingFactor;
      const gain = Math.max(1, Math.round(rawGain));
      const updatedVal = clamp(current + gain, 1, 99);
      totalPointsGained += updatedVal - current;
      nextAttrs[attr] = updatedVal;
    }

    return {
      ...player,
      attributes: nextAttrs,
      condition: clamp(player.condition - energyCost, 15, 100),
    };
  });

  const chemistryGain = Math.round(
    program.chemistryGain * (1 + (ctLevel - 1) * 0.06),
  );
  const nextChemistry = clamp(club.chemistry + chemistryGain, 0, 100);

  return {
    updatedClub: {
      ...club,
      funds: club.funds - program.cost,
      chemistry: nextChemistry,
      squad: updatedSquad,
    },
    cost: program.cost,
    affectedPlayers,
    attributePointsGained: totalPointsGained,
    chemistryGain: nextChemistry - club.chemistry,
    averageEnergyCost: energyCost,
  };
}

export function getMedicalSessionCost(medicalLevel: number): number {
  return Math.max(3500, 6500 - (clamp(medicalLevel, 1, 10) - 1) * 300);
}

/**
 * Sessão ativa de recuperação física e fisioterapia no Departamento Médico.
 */
export function executeMedicalRecovery(
  club: Club,
  isFreePostMatch = false,
): { updatedClub: Club; cost: number; avgRecovery: number; healedInjuries: number } {
  const dmLevel = clamp(club.complex.medicalDept, 1, 10);
  const cost = isFreePostMatch ? 0 : getMedicalSessionCost(dmLevel);
  const recoveryAmount = isFreePostMatch ? 12 + dmLevel * 3 : 18 + dmLevel * 3.5;

  let totalRecovered = 0;
  let healedInjuries = 0;

  const updatedSquad: Player[] = club.squad.map((player) => {
    const nextCond = Math.round(clamp(player.condition + recoveryAmount, 0, 100));
    totalRecovered += nextCond - player.condition;
    const nextInjured =
      player.injuredMatches > 0 ? Math.max(0, player.injuredMatches - 1) : 0;
    if (player.injuredMatches > 0 && nextInjured === 0) {
      healedInjuries += 1;
    }
    return {
      ...player,
      condition: nextCond,
      injuredMatches: nextInjured,
      attributes: { ...player.attributes },
    };
  });

  return {
    updatedClub: {
      ...club,
      funds: club.funds - cost,
      squad: updatedSquad,
    },
    cost,
    avgRecovery:
      club.squad.length > 0 ? Math.round(totalRecovered / club.squad.length) : 0,
    healedInjuries,
  };
}
