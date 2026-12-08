import type {
  Club,
  FormationId,
  Player,
  PlayerAttributes,
  Position,
  SportsComplex,
  TacticalPosture,
} from '../types';
import { clamp } from '../engine/tacticalModel';

interface ClubPresetSpec {
  id: string;
  name: string;
  shortName: string;
  tierRating: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  formation: FormationId;
  posture: TacticalPosture;
  chemistry: number;
  prestige: number;
  complex: SportsComplex;
  playerNames: string[];
}

function buildAttributesForPosition(
  position: Position,
  base: number,
  offset: number,
): PlayerAttributes {
  const b = (delta: number) => Math.round(clamp(base + delta + offset, 20, 97));

  switch (position) {
    case 'GOL':
      return {
        goalkeeping: b(4),
        passing: b(-8),
        finishing: b(-35),
        dribbling: b(-28),
        tackling: b(-25),
        pace: b(-15),
        stamina: b(-2),
        vision: b(-4),
      };
    case 'ZAG':
      return {
        goalkeeping: 18,
        tackling: b(5),
        passing: b(-3),
        finishing: b(-22),
        dribbling: b(-14),
        pace: b(-4),
        stamina: b(2),
        vision: b(-2),
      };
    case 'LAT':
      return {
        goalkeeping: 18,
        tackling: b(1),
        passing: b(1),
        finishing: b(-12),
        dribbling: b(0),
        pace: b(5),
        stamina: b(4),
        vision: b(-1),
      };
    case 'MEI':
      return {
        goalkeeping: 18,
        tackling: b(-4),
        passing: b(5),
        finishing: b(-4),
        dribbling: b(3),
        pace: b(0),
        stamina: b(2),
        vision: b(5),
      };
    case 'ATA':
      return {
        goalkeeping: 18,
        tackling: b(-20),
        passing: b(-3),
        finishing: b(6),
        dribbling: b(4),
        pace: b(4),
        stamina: b(-1),
        vision: b(0),
      };
  }
}

const SQUAD_TEMPLATE: Position[] = [
  // 11 titulares padrão (4-4-2 / flexível)
  'GOL',
  'ZAG',
  'ZAG',
  'LAT',
  'LAT',
  'MEI',
  'MEI',
  'MEI',
  'MEI',
  'ATA',
  'ATA',
  // 5 reservas cobrindo todos os setores
  'GOL',
  'ZAG',
  'LAT',
  'MEI',
  'ATA',
];

export function buildPresetClub(spec: ClubPresetSpec): Club {
  const squad: Player[] = SQUAD_TEMPLATE.map((position, idx) => {
    const isBench = idx >= 11;
    const deterministicOffset = ((idx * 7) % 5) - 2 - (isBench ? 4 : 0);
    return {
      id: `${spec.id}-p${idx + 1}`,
      name: spec.playerNames[idx] ?? `Jogador ${idx + 1}`,
      position,
      age: 20 + ((idx * 3) % 13),
      attributes: buildAttributesForPosition(position, spec.tierRating, deterministicOffset),
      condition: 100,
      salary: Math.round(spec.tierRating * 140 * (isBench ? 0.75 : 1)),
      injuredMatches: 0,
    };
  });

  return {
    id: spec.id,
    name: spec.name,
    shortName: spec.shortName,
    badge: {
      shape: 'shield',
      pattern: 'stripes',
      primaryColor: spec.primaryColor,
      secondaryColor: spec.secondaryColor,
      accentColor: spec.accentColor,
    },
    homeKit: {
      primary: spec.primaryColor,
      secondary: spec.secondaryColor,
      shorts: spec.secondaryColor,
    },
    awayKit: {
      primary: spec.secondaryColor,
      secondary: spec.primaryColor,
      shorts: spec.primaryColor,
    },
    funds: 250000,
    prestige: spec.prestige,
    chemistry: spec.chemistry,
    complex: spec.complex,
    tactics: {
      formation: spec.formation,
      posture: spec.posture,
    },
    squad,
    startingXIIds: squad.slice(0, 11).map((p) => p.id),
    benchIds: squad.slice(11).map((p) => p.id),
    sponsors: [],
  };
}

export const PRESET_CLUBS: Club[] = [
  buildPresetClub({
    id: 'atletico-vambola',
    name: 'Atlético Vambola',
    shortName: 'VMB',
    tierRating: 75,
    primaryColor: '#10b981',
    secondaryColor: '#0f172a',
    accentColor: '#fbbf24',
    formation: '4-4-2',
    posture: 'balanced',
    chemistry: 76,
    prestige: 68,
    complex: {
      stadium: {
        north: 4,
        northeast: 3,
        east: 4,
        southeast: 3,
        south: 4,
        southwest: 3,
        west: 4,
        northwest: 3,
      },
      pitchAndLighting: 5,
      trainingCenter: 4,
      medicalDept: 4,
      adminMarketing: 4,
    },
    playerNames: [
      'Rafael Costa',
      'Bruno Rocha',
      'Thiago Mendes',
      'Caio Ribeiro',
      'Diego Farias',
      'Lucas Paiva',
      'Matheus Prado',
      'Igor Teixeira',
      'Renan Duarte',
      'Gabriel Moura',
      'Vinícius Lemos',
      'Fábio Nunes',
      'Henrique Sales',
      'André Bastos',
      'Pedro Alencar',
      'João Vitor',
    ],
  }),
  buildPresetClub({
    id: 'real-estrela',
    name: 'Real Estrela FC',
    shortName: 'RES',
    tierRating: 84,
    primaryColor: '#3b82f6',
    secondaryColor: '#f8fafc',
    accentColor: '#f59e0b',
    formation: '4-3-3',
    posture: 'offensive',
    chemistry: 84,
    prestige: 88,
    complex: {
      stadium: {
        north: 8,
        northeast: 8,
        east: 8,
        southeast: 8,
        south: 8,
        southwest: 8,
        west: 8,
        northwest: 8,
      },
      pitchAndLighting: 9,
      trainingCenter: 8,
      medicalDept: 8,
      adminMarketing: 8,
    },
    playerNames: [
      'Alisson Prado',
      'Danilo Castro',
      'Eduardo Lins',
      'Felipe Martins',
      'Guilherme Paz',
      'Arthur Nogueira',
      'Rodrigo Salles',
      'Gustavo Ferraz',
      'Luan Azevedo',
      'Cauã Barbosa',
      'Murilo Tavares',
      'Sérgio Lima',
      'Otávio Braga',
      'Samuel Correia',
      'Nicolas Ramos',
      'Enzo Cardoso',
    ],
  }),
  buildPresetClub({
    id: 'uniao-do-vale',
    name: 'União do Vale',
    shortName: 'UVA',
    tierRating: 63,
    primaryColor: '#f97316',
    secondaryColor: '#1e293b',
    accentColor: '#fde047',
    formation: '5-3-2',
    posture: 'counter_attack',
    chemistry: 68,
    prestige: 42,
    complex: {
      stadium: {
        north: 2,
        northeast: 0,
        east: 1,
        southeast: 0,
        south: 2,
        southwest: 0,
        west: 1,
        northwest: 0,
      },
      pitchAndLighting: 2,
      trainingCenter: 2,
      medicalDept: 2,
      adminMarketing: 2,
    },
    playerNames: [
      'Cláudio Souza',
      'Marcelo Teles',
      'Leandro Pinto',
      'Rogério Assis',
      'Jonas Ferreira',
      'Everton Gomes',
      'César Batista',
      'Ramon Campos',
      'Alex Santana',
      'Wesley Brito',
      'Davi Peixoto',
      'Márcio Reis',
      'Júlio Freitas',
      'Paulo César',
      'Tiago Lopes',
      'Breno Alves',
    ],
  }),
  buildPresetClub({
    id: 'ec-brisa',
    name: 'EC Brisa do Sul',
    shortName: 'BRI',
    tierRating: 75,
    primaryColor: '#06b6d4',
    secondaryColor: '#0f172a',
    accentColor: '#e2e8f0',
    formation: '4-2-3-1',
    posture: 'high_press',
    chemistry: 76,
    prestige: 68,
    complex: {
      stadium: {
        north: 4,
        northeast: 3,
        east: 4,
        southeast: 3,
        south: 4,
        southwest: 3,
        west: 4,
        northwest: 3,
      },
      pitchAndLighting: 5,
      trainingCenter: 4,
      medicalDept: 4,
      adminMarketing: 4,
    },
    playerNames: [
      'Douglas Vieira',
      'Renato Cunha',
      'Fernando Dias',
      'Yuri Silveira',
      'Léo Machado',
      'Heitor Moraes',
      'Kauan Oliveira',
      'Bernardo Melo',
      'Daniel Neves',
      'Vitor Hugo',
      'Erick Monteiro',
      'Camilo Pires',
      'Wallace Aguiar',
      'Raul Pacheco',
      'Ruan Borges',
      'Elias Fonseca',
    ],
  }),
];
