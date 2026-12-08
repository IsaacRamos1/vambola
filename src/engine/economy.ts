import type {
  Club,
  MatchState,
  SponsorContract,
  SportsComplex,
  StadiumStands,
} from '../types';
import { calculateStadiumCapacity, clamp } from './tacticalModel';

export type StandSector = keyof StadiumStands;
export type FacilityKey = Exclude<keyof SportsComplex, 'stadium'>;

export interface FinancialTransaction {
  id: string;
  round: number;
  type: 'income' | 'expense';
  category:
    | 'ticket_sales'
    | 'sponsor_fee'
    | 'sponsor_bonus'
    | 'prize'
    | 'upgrade'
    | 'training'
    | 'medical'
    | 'salaries'
    | 'maintenance';
  amount: number;
  label: string;
}

export interface SponsorOffer {
  id: string;
  brandName: string;
  tagline: string;
  minMarketingLevel: number;
  perMatchFee: number;
  goalType: SponsorContract['goalType'];
  goalTarget: number;
  goalBonus: number;
  durationMatches: number;
}

export interface MatchFinancialReport {
  ticketRevenue: number;
  sponsorFixedRevenue: number;
  sponsorBonusRevenue: number;
  prizeRevenue: number;
  salariesExpense: number;
  maintenanceExpense: number;
  netBalance: number;
  completedGoals: string[];
}

export const MAX_BUILDING_LEVEL = 10;

export const STAND_LABELS: Record<StandSector, string> = {
  north: 'Arquibancada Norte',
  northeast: 'Setor Nordeste',
  east: 'Arquibancada Leste',
  southeast: 'Setor Sudeste',
  south: 'Arquibancada Sul',
  southwest: 'Setor Sudoeste',
  west: 'Arquibancada Oeste',
  northwest: 'Setor Noroeste',
};

export const STAND_SHORT_LABELS: Record<StandSector, string> = {
  north: 'Norte',
  northeast: 'NE',
  east: 'Leste',
  southeast: 'SE',
  south: 'Sul',
  southwest: 'SO',
  west: 'Oeste',
  northwest: 'NO',
};

export function getStandTierName(level: number): string {
  if (level <= 0) return 'Terreno Vazio';
  if (level === 1) return 'Madeira de Várzea';
  if (level <= 3) return 'Concreto Municipal';
  if (level <= 5) return 'Setor Colorido do Clube';
  if (level === 6) return 'Marquise Metálica';
  if (level === 7) return 'Anel Duplo + Refletores';
  if (level === 8) return 'Camarotes VIP + LED';
  if (level === 9) return 'Mega-Arena Panorâmica';
  return 'Arena Monumental Lendária';
}

export function getPitchTierName(level: number): string {
  if (level <= 2) return 'Terrão & Grama Falhada';
  if (level <= 4) return 'Gramado Padrão';
  if (level <= 6) return 'Gramado Listrado + Refletores';
  if (level <= 8) return 'Gramado Xadrez Profissional';
  return 'Tapete FIFA + LED Noturno';
}

export interface FacilityMeta {
  key: FacilityKey;
  name: string;
  shortName: string;
  description: string;
  effectSummary: (level: number) => string;
  baseUpgradeCost: number;
  maintenancePerLevel: number;
}

export const FACILITY_CATALOG: Record<FacilityKey, FacilityMeta> = {
  pitchAndLighting: {
    key: 'pitchAndLighting',
    name: 'Gramado & Iluminação',
    shortName: 'Gramado',
    description: 'Reduz o risco de lesões e eleva a qualidade de passe da equipe na simulação.',
    effectSummary: (lvl) =>
      `+${(((clamp(lvl, 1, 10) - 1) / 9) * 2.7).toFixed(1)} passe • -${Math.round(((clamp(lvl, 1, 10) - 1) / 9) * 55)}% risco de lesão`,
    baseUpgradeCost: 22000,
    maintenancePerLevel: 900,
  },
  trainingCenter: {
    key: 'trainingCenter',
    name: 'Centro de Treinamento (CT)',
    shortName: 'CT',
    description: 'Acelera a evolução de atributos nos treinos e reduz o desgaste físico das sessões.',
    effectSummary: (lvl) =>
      `Eficiência de treino ${Math.round((1 + (lvl - 1) * 0.14) * 100)}% • -${Math.round((lvl - 1) * 3)}% fadiga`,
    baseUpgradeCost: 28000,
    maintenancePerLevel: 1200,
  },
  medicalDept: {
    key: 'medicalDept',
    name: 'Departamento Médico & Fisio',
    shortName: 'DM / Fisio',
    description: 'Acelera a recuperação de condicionamento entre jogos e encurta tempo de lesões.',
    effectSummary: (lvl) => `+${12 + lvl * 3}% recuperação pós-jogo e sessões de fisio`,
    baseUpgradeCost: 24000,
    maintenancePerLevel: 1000,
  },
  adminMarketing: {
    key: 'adminMarketing',
    name: 'Prédio Administrativo & Marketing',
    shortName: 'Marketing',
    description: 'Desbloqueia patrocinadores mais lucrativos e aumenta o valor das propostas comerciais.',
    effectSummary: (lvl) =>
      `+${(lvl - 1) * 12}% valor de patrocínio • Tier ${Math.min(4, Math.ceil(lvl / 2.5))} desbloqueado`,
    baseUpgradeCost: 26000,
    maintenancePerLevel: 1100,
  },
};

export const SPONSOR_OFFERS: SponsorOffer[] = [
  {
    id: 'sp-agua-clara',
    brandName: 'Água Clara Sport',
    tagline: 'Hidratação oficial do futebol raiz',
    minMarketingLevel: 1,
    perMatchFee: 9500,
    goalType: 'goals_scored',
    goalTarget: 6,
    goalBonus: 18000,
    durationMatches: 5,
  },
  {
    id: 'sp-energia-bolt',
    brandName: 'Energia Bolt',
    tagline: 'Alta voltagem nos 90 minutos',
    minMarketingLevel: 2,
    perMatchFee: 14500,
    goalType: 'wins_streak',
    goalTarget: 2,
    goalBonus: 30000,
    durationMatches: 6,
  },
  {
    id: 'sp-banco-vertice',
    brandName: 'Banco Vértice',
    tagline: 'Solidez dentro e fora de campo',
    minMarketingLevel: 4,
    perMatchFee: 23000,
    goalType: 'clean_sheets',
    goalTarget: 2,
    goalBonus: 48000,
    durationMatches: 6,
  },
  {
    id: 'sp-aerosul',
    brandName: 'AeroSul Linhas Aéreas',
    tagline: 'Levando seu clube ao topo',
    minMarketingLevel: 6,
    perMatchFee: 35000,
    goalType: 'wins_streak',
    goalTarget: 3,
    goalBonus: 78000,
    durationMatches: 8,
  },
  {
    id: 'sp-velotech',
    brandName: 'VeloTech Mobility',
    tagline: 'Inovação e performance global',
    minMarketingLevel: 8,
    perMatchFee: 52000,
    goalType: 'goals_scored',
    goalTarget: 12,
    goalBonus: 115000,
    durationMatches: 8,
  },
];

export function getStandUpgradeCost(currentLevel: number): number {
  if (currentLevel >= MAX_BUILDING_LEVEL) return 0;
  if (currentLevel <= 0) return 11000;
  return Math.round((15000 * Math.pow(1.42, currentLevel - 1)) / 500) * 500;
}

export function getFacilityUpgradeCost(
  facility: FacilityKey,
  currentLevel: number,
): number {
  if (currentLevel >= MAX_BUILDING_LEVEL) return 0;
  const base = FACILITY_CATALOG[facility].baseUpgradeCost;
  return Math.round((base * Math.pow(1.46, currentLevel - 1)) / 500) * 500;
}

export function calculateSquadMatchSalaries(club: Club): number {
  // Folha salarial por rodada/partida (fração proporcional ao salário mensal)
  const monthlyTotal = club.squad.reduce((acc, p) => acc + p.salary, 0);
  return Math.round(monthlyTotal * 0.12);
}

export function calculateComplexMaintenance(complex: SportsComplex): number {
  const s = complex.stadium;
  const standLevels =
    s.north +
    s.northeast +
    s.east +
    s.southeast +
    s.south +
    s.southwest +
    s.west +
    s.northwest;
  const stadiumMaint = standLevels * 260;
  const facilityMaint =
    complex.pitchAndLighting * FACILITY_CATALOG.pitchAndLighting.maintenancePerLevel +
    complex.trainingCenter * FACILITY_CATALOG.trainingCenter.maintenancePerLevel +
    complex.medicalDept * FACILITY_CATALOG.medicalDept.maintenancePerLevel +
    complex.adminMarketing * FACILITY_CATALOG.adminMarketing.maintenancePerLevel;

  return Math.round(stadiumMaint + facilityMaint);
}

export function estimateTicketPrice(club: Club): number {
  const s = club.complex.stadium;
  const avgStand =
    (s.north +
      s.northeast +
      s.east +
      s.southeast +
      s.south +
      s.southwest +
      s.west +
      s.northwest) /
    8;
  return Math.round(18 + avgStand * 3.5 + club.prestige * 0.15);
}

export function estimateHomeTicketRevenue(club: Club, occupancyRate = 0.72): number {
  const capacity = calculateStadiumCapacity(club.complex.stadium);
  const attendance = Math.round(capacity * clamp(occupancyRate, 0.2, 1));
  return Math.round(attendance * estimateTicketPrice(club) * 0.16);
}

export function getAvailableSponsorOffers(marketingLevel: number): SponsorOffer[] {
  const multiplier = 1 + (clamp(marketingLevel, 1, 10) - 1) * 0.12;
  return SPONSOR_OFFERS.map((offer) => ({
    ...offer,
    perMatchFee: Math.round((offer.perMatchFee * multiplier) / 500) * 500,
    goalBonus: Math.round((offer.goalBonus * multiplier) / 500) * 500,
  }));
}

export function getSponsorGoalLabel(
  goalType: SponsorContract['goalType'],
  target: number,
): string {
  switch (goalType) {
    case 'wins_streak':
      return `${target} vitórias seguidas`;
    case 'goals_scored':
      return `${target} gols acumulados no contrato`;
    case 'clean_sheets':
      return `${target} jogos sem sofrer gols`;
  }
}

export interface SponsorProgress {
  winsStreak: number;
  goalsAccumulated: number;
  cleanSheetsAccumulated: number;
}

export function evaluateMatchFinances(params: {
  club: Club;
  matchState: MatchState;
  playerSide: 'home' | 'away';
  progress: SponsorProgress;
}): {
  report: MatchFinancialReport;
  updatedSponsors: SponsorContract[];
  updatedProgress: SponsorProgress;
} {
  const { club, matchState, playerSide, progress } = params;
  const oppSide = playerSide === 'home' ? 'away' : 'home';
  const goalsFor = matchState[playerSide].stats.goals;
  const goalsAgainst = matchState[oppSide].stats.goals;
  const won = goalsFor > goalsAgainst;
  const drew = goalsFor === goalsAgainst;

  // Bilheteria: mandante fica com 100%, visitante recebe cota de 20%
  const ticketPrice = estimateTicketPrice(club);
  const fullTicketPool = Math.round(matchState.environment.attendance * ticketPrice * 0.16);
  const ticketRevenue =
    playerSide === 'home' ? fullTicketPool : Math.round(fullTicketPool * 0.2);

  // Premiação de resultado (amistoso/partida padrão)
  const prizeRevenue = won ? 18000 : drew ? 8500 : 3500;

  // Atualiza progresso das metas
  const nextProgress: SponsorProgress = {
    winsStreak: won ? progress.winsStreak + 1 : 0,
    goalsAccumulated: progress.goalsAccumulated + goalsFor,
    cleanSheetsAccumulated:
      goalsAgainst === 0
        ? progress.cleanSheetsAccumulated + 1
        : progress.cleanSheetsAccumulated,
  };

  let sponsorFixedRevenue = 0;
  let sponsorBonusRevenue = 0;
  const completedGoals: string[] = [];
  const updatedSponsors: SponsorContract[] = [];

  for (const contract of club.sponsors) {
    sponsorFixedRevenue += contract.perMatchFee;

    let hitGoal = false;
    if (
      contract.goalType === 'wins_streak' &&
      nextProgress.winsStreak >= contract.goalTarget
    ) {
      hitGoal = true;
      nextProgress.winsStreak = 0;
    } else if (
      contract.goalType === 'goals_scored' &&
      nextProgress.goalsAccumulated >= contract.goalTarget
    ) {
      hitGoal = true;
      nextProgress.goalsAccumulated = 0;
    } else if (
      contract.goalType === 'clean_sheets' &&
      nextProgress.cleanSheetsAccumulated >= contract.goalTarget
    ) {
      hitGoal = true;
      nextProgress.cleanSheetsAccumulated = 0;
    }

    if (hitGoal) {
      sponsorBonusRevenue += contract.goalBonus;
      completedGoals.push(
        `${contract.brandName}: ${getSponsorGoalLabel(contract.goalType, contract.goalTarget)}`,
      );
    }

    const remaining = contract.matchesRemaining - 1;
    if (remaining > 0) {
      updatedSponsors.push({
        ...contract,
        matchesRemaining: remaining,
      });
    }
  }

  const salariesExpense = calculateSquadMatchSalaries(club);
  const maintenanceExpense = calculateComplexMaintenance(club.complex);

  const netBalance =
    ticketRevenue +
    sponsorFixedRevenue +
    sponsorBonusRevenue +
    prizeRevenue -
    salariesExpense -
    maintenanceExpense;

  return {
    report: {
      ticketRevenue,
      sponsorFixedRevenue,
      sponsorBonusRevenue,
      prizeRevenue,
      salariesExpense,
      maintenanceExpense,
      netBalance,
      completedGoals,
    },
    updatedSponsors,
    updatedProgress: nextProgress,
  };
}
