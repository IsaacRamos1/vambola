import type { Player, Position, TeamTactics } from './club';

export type MatchSide = 'home' | 'away';

/**
 * Zonas do campo 2D (perspectiva do mandante atacando da esquerda para a direita):
 * 0 = Área/Defesa Casa
 * 1 = Campo Defensivo Casa
 * 2 = Meio-Campo Central
 * 3 = Campo Defensivo Visitante
 * 4 = Área/Defesa Visitante
 */
export type BallZone = 0 | 1 | 2 | 3 | 4;

export type MatchEventType =
  | 'kickoff'
  | 'halftime'
  | 'fulltime'
  | 'goal'
  | 'penalty_goal'
  | 'penalty_missed'
  | 'shot_on_target'
  | 'shot_off_target'
  | 'woodwork'
  | 'save'
  | 'corner'
  | 'foul'
  | 'yellow_card'
  | 'red_card'
  | 'injury'
  | 'substitution'
  | 'tactical_change';

export interface MatchEvent {
  id: string;
  minute: number;
  type: MatchEventType;
  side?: MatchSide;
  playerId?: string;
  playerName?: string;
  assistPlayerId?: string;
  assistPlayerName?: string;
  secondaryPlayerName?: string;
  zone: BallZone;
  /** Descrição objetiva e compacta do lance (PT-BR) */
  label: string;
}

export interface TeamMatchStats {
  goals: number;
  possessionTicks: number;
  possessionPct: number;
  shots: number;
  shotsOnTarget: number;
  woodwork: number;
  saves: number;
  corners: number;
  fouls: number;
  yellowCards: number;
  redCards: number;
  expectedGoals: number;
}

export interface SectorRatings {
  goalkeeper: number;
  defense: number;
  midfield: number;
  attack: number;
  overall: number;
  averageCondition: number;
  chemistryBonus: number;
  homeAdvantageBonus: number;
  pitchBonus: number;
  postureMatchupBonus: number;
}

export interface LivePlayerState {
  player: Player;
  assignedSlot: Position;
  condition: number;
  yellowCards: number;
  sentOff: boolean;
  injured: boolean;
  goals: number;
  assists: number;
  saves: number;
}

export interface TeamLiveState {
  clubId: string;
  clubName: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  tactics: TeamTactics;
  chemistry: number;
  onPitch: LivePlayerState[];
  bench: Player[];
  substitutionsUsed: number;
  maxSubstitutions: number;
  stats: TeamMatchStats;
  ratings: SectorRatings;
}

export interface MatchEnvironment {
  stadiumCapacity: number;
  attendance: number;
  occupancyRate: number;
  pitchLevel: number;
  neutralVenue: boolean;
}

export type MatchStatus =
  | 'not_started'
  | 'first_half'
  | 'halftime'
  | 'second_half'
  | 'finished';

export interface MatchState {
  seed: number;
  rngState: number;
  minute: number;
  status: MatchStatus;
  ballZone: BallZone;
  possession: MatchSide;
  environment: MatchEnvironment;
  home: TeamLiveState;
  away: TeamLiveState;
  events: MatchEvent[];
}

export interface SimulateMatchOptions {
  seed?: number;
  neutralVenue?: boolean;
  occupancyRate?: number;
  maxSubstitutions?: number;
}

export interface MatchResultSummary {
  state: MatchState;
  winner: MatchSide | 'draw';
  score: {
    home: number;
    away: number;
  };
}
