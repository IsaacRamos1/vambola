export type Position = 'GOL' | 'ZAG' | 'LAT' | 'MEI' | 'ATA';

export interface PlayerAttributes {
  // Técnicos (1–100)
  passing: number;
  finishing: number;
  dribbling: number;
  tackling: number;
  goalkeeping: number;
  // Físicos / Mentais (1–100)
  pace: number;
  stamina: number;
  vision: number;
}

export interface Player {
  id: string;
  name: string;
  position: Position;
  age: number;
  attributes: PlayerAttributes;
  /** Condicionamento físico atual (0 a 100%) */
  condition: number;
  salary: number;
  injuredMatches: number;
}

export interface ClubBadge {
  shape: 'shield' | 'circle' | 'diamond' | 'crest';
  pattern: 'solid' | 'stripes' | 'halves' | 'sash';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export interface KitColors {
  primary: string;
  secondary: string;
  shorts: string;
}

export interface StadiumStands {
  /** Níveis de 0 (vazio) a 10 por segmento (4 retas + 4 cantos = 8 estruturas) */
  north: number;
  northeast: number;
  east: number;
  southeast: number;
  south: number;
  southwest: number;
  west: number;
  northwest: number;
}

export interface SportsComplex {
  stadium: StadiumStands;
  /** Gramado e iluminação (1–10): reduz risco de lesão e melhora passe */
  pitchAndLighting: number;
  /** Centro de Treinamento (1–10) */
  trainingCenter: number;
  /** Departamento Médico / Fisioterapia (1–10) */
  medicalDept: number;
  /** Prédio Administrativo / Marketing (1–10) */
  adminMarketing: number;
}

export interface SponsorContract {
  id: string;
  brandName: string;
  perMatchFee: number;
  goalType: 'wins_streak' | 'goals_scored' | 'clean_sheets';
  goalTarget: number;
  goalBonus: number;
  matchesRemaining: number;
}

export type FormationId = '4-4-2' | '4-3-3' | '3-5-2' | '4-2-3-1' | '5-3-2';

export type TacticalPosture =
  | 'defensive'
  | 'balanced'
  | 'offensive'
  | 'counter_attack'
  | 'high_press';

export interface TeamTactics {
  formation: FormationId;
  posture: TacticalPosture;
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  badge: ClubBadge;
  homeKit: KitColors;
  awayKit: KitColors;
  funds: number;
  prestige: number;
  /** Entrosamento do elenco (0–100) */
  chemistry: number;
  complex: SportsComplex;
  tactics: TeamTactics;
  squad: Player[];
  startingXIIds: string[];
  benchIds: string[];
  sponsors: SponsorContract[];
}
