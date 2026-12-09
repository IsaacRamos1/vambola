import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { PRESET_CLUBS } from '../data/presets';
import {
  evaluateMatchFinances,
  FACILITY_CATALOG,
  getAvailableSponsorOffers,
  getFacilityUpgradeCost,
  getStandUpgradeCost,
  MAX_BUILDING_LEVEL,
  STAND_LABELS,
  type FacilityKey,
  type FinancialTransaction,
  type MatchFinancialReport,
  type SponsorProgress,
  type StandSector,
} from '../engine/economy';
import {
  executeMedicalRecovery,
  executeTrainingSession,
  getMedicalSessionCost,
  getTrainingProgram,
  type TrainingProgramId,
  type TrainingResult,
} from '../engine/training';
import { clamp } from '../engine/tacticalModel';
import type {
  Club,
  ClubBadge,
  KitColors,
  MatchSide,
  MatchState,
  TeamTactics,
} from '../types';

export interface MatchHistoryEntry {
  id: string;
  round: number;
  homeName: string;
  awayName: string;
  homeGoals: number;
  awayGoals: number;
  playerSide: MatchSide;
  result: 'win' | 'draw' | 'loss';
  netBalance: number;
  attendance: number;
}

export interface ClubIdentityUpdate {
  name: string;
  shortName: string;
  badge: ClubBadge;
  homeKit: KitColors;
  awayKit: KitColors;
}

interface PersistedCareerData {
  version: 1;
  hasCompletedOnboarding: boolean;
  infiniteMoney: boolean;
  round: number;
  club: Club;
  transactions: FinancialTransaction[];
  sponsorProgress: SponsorProgress;
  matchHistory: MatchHistoryEntry[];
}

interface GameStore extends PersistedCareerData {
  completeOnboarding: (identity?: ClubIdentityUpdate) => void;
  toggleInfiniteMoney: () => void;
  updateClubIdentity: (identity: ClubIdentityUpdate) => void;
  upgradeStand: (sector: StandSector) => { ok: boolean; message: string };
  upgradeFacility: (key: FacilityKey) => { ok: boolean; message: string };
  updateClubTactics: (tactics: TeamTactics) => void;
  swapStarterAndBench: (starterId: string, benchId: string) => void;
  runTraining: (
    programId: TrainingProgramId,
  ) => { ok: boolean; message: string; result?: TrainingResult };
  runMedicalRecovery: () => { ok: boolean; message: string };
  signSponsor: (offerId: string) => { ok: boolean; message: string };
  recordClubMatch: (
    matchState: MatchState,
    playerSide: MatchSide,
  ) => MatchFinancialReport;
  exportSaveJson: () => string;
  importSaveJson: (raw: string) => { ok: boolean; message: string };
  addTestFunds: (amount: number) => void;
  setAllStadiumLevel: (level: number) => void;
  resetCareer: () => void;
}

function createInitialClub(): Club {
  const base = PRESET_CLUBS[0];
  return {
    ...base,
    id: 'player-club',
    name: 'Atlético Vambola',
    shortName: 'VMB',
    funds: 185000,
    prestige: 52,
    chemistry: 70,
    complex: {
      stadium: {
        north: 1,
        northeast: 1,
        east: 1,
        southeast: 1,
        south: 1,
        southwest: 1,
        west: 1,
        northwest: 1,
      },
      pitchAndLighting: 1,
      trainingCenter: 1,
      medicalDept: 1,
      adminMarketing: 1,
    },
    tactics: {
      formation: '4-4-2',
      posture: 'balanced',
    },
    squad: base.squad.map((p) => ({
      ...p,
      attributes: { ...p.attributes },
    })),
    startingXIIds: [...base.startingXIIds],
    benchIds: [...base.benchIds],
    sponsors: [],
  };
}

function createInitialCareerData(): PersistedCareerData {
  return {
    version: 1,
    hasCompletedOnboarding: false,
    infiniteMoney: true,
    round: 1,
    club: createInitialClub(),
    transactions: [
      {
        id: 'tx-init',
        round: 1,
        type: 'income',
        category: 'prize',
        amount: 185000,
        label: 'Capital inicial da diretoria',
      },
    ],
    sponsorProgress: {
      winsStreak: 0,
      goalsAccumulated: 0,
      cleanSheetsAccumulated: 0,
    },
    matchHistory: [],
  };
}

function safeInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.round(clamp(value, min, max));
}

function safeMoney(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.round(value);
}

function sanitizeClub(rawClub: Partial<Club> | undefined, fallback: Club): Club {
  if (!rawClub) return fallback;
  const rawStadium = (rawClub.complex?.stadium ?? {}) as Partial<
    Club['complex']['stadium']
  >;
  const rawComplex = (rawClub.complex ?? {}) as Partial<Club['complex']>;

  return {
    ...fallback,
    ...rawClub,
    name: typeof rawClub.name === 'string' && rawClub.name.trim() ? rawClub.name : fallback.name,
    shortName:
      typeof rawClub.shortName === 'string' && rawClub.shortName.trim()
        ? rawClub.shortName
        : fallback.shortName,
    funds: safeMoney(rawClub.funds, fallback.funds),
    prestige: safeInt(rawClub.prestige, fallback.prestige, 1, 99),
    chemistry: safeInt(rawClub.chemistry, fallback.chemistry, 0, 100),
    badge: { ...fallback.badge, ...(rawClub.badge ?? {}) },
    homeKit: { ...fallback.homeKit, ...(rawClub.homeKit ?? {}) },
    awayKit: { ...fallback.awayKit, ...(rawClub.awayKit ?? {}) },
    tactics: { ...fallback.tactics, ...(rawClub.tactics ?? {}) },
    complex: {
      stadium: {
        north: safeInt(rawStadium.north, 1, 0, MAX_BUILDING_LEVEL),
        northeast: safeInt(rawStadium.northeast, 0, 0, MAX_BUILDING_LEVEL),
        east: safeInt(rawStadium.east, 0, 0, MAX_BUILDING_LEVEL),
        southeast: safeInt(rawStadium.southeast, 0, 0, MAX_BUILDING_LEVEL),
        south: safeInt(rawStadium.south, 1, 0, MAX_BUILDING_LEVEL),
        southwest: safeInt(rawStadium.southwest, 0, 0, MAX_BUILDING_LEVEL),
        west: safeInt(rawStadium.west, 0, 0, MAX_BUILDING_LEVEL),
        northwest: safeInt(rawStadium.northwest, 0, 0, MAX_BUILDING_LEVEL),
      },
      pitchAndLighting: safeInt(rawComplex.pitchAndLighting, 1, 1, MAX_BUILDING_LEVEL),
      trainingCenter: safeInt(rawComplex.trainingCenter, 1, 1, MAX_BUILDING_LEVEL),
      medicalDept: safeInt(rawComplex.medicalDept, 1, 1, MAX_BUILDING_LEVEL),
      adminMarketing: safeInt(rawComplex.adminMarketing, 1, 1, MAX_BUILDING_LEVEL),
    },
    squad: Array.isArray(rawClub.squad) && rawClub.squad.length >= 11 ? rawClub.squad : fallback.squad,
    startingXIIds:
      Array.isArray(rawClub.startingXIIds) && rawClub.startingXIIds.length === 11
        ? rawClub.startingXIIds
        : fallback.startingXIIds,
    benchIds: Array.isArray(rawClub.benchIds) ? rawClub.benchIds : fallback.benchIds,
    sponsors: Array.isArray(rawClub.sponsors) ? rawClub.sponsors : [],
  };
}

function makeTxId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      ...createInitialCareerData(),

      completeOnboarding: (identity) => {
        set((state) => ({
          hasCompletedOnboarding: true,
          club: identity
            ? {
                ...state.club,
                name: identity.name.trim() || state.club.name,
                shortName:
                  identity.shortName.trim().toUpperCase().slice(0, 3) ||
                  state.club.shortName,
                badge: { ...identity.badge },
                homeKit: { ...identity.homeKit },
                awayKit: { ...identity.awayKit },
              }
            : state.club,
        }));
      },

      updateClubIdentity: (identity) => {
        set((state) => ({
          club: {
            ...state.club,
            name: identity.name.trim() || state.club.name,
            shortName:
              identity.shortName.trim().toUpperCase().slice(0, 3) ||
              state.club.shortName,
            badge: { ...identity.badge },
            homeKit: { ...identity.homeKit },
            awayKit: { ...identity.awayKit },
          },
        }));
      },

      toggleInfiniteMoney: () => {
        set((state) => ({ infiniteMoney: !state.infiniteMoney }));
      },

      upgradeStand: (sector) => {
        const { club, round, transactions, infiniteMoney } = get();
        const currentLevel = safeInt(club.complex.stadium[sector], 0, 0, MAX_BUILDING_LEVEL);
        if (currentLevel >= MAX_BUILDING_LEVEL) {
          return { ok: false, message: 'Este setor já atingiu o nível máximo.' };
        }
        const cost = getStandUpgradeCost(currentLevel);
        const currentFunds = safeMoney(club.funds, 0);
        if (!infiniteMoney && currentFunds < cost) {
          return {
            ok: false,
            message: `Saldo insuficiente. Necessário R$ ${cost.toLocaleString('pt-BR')}.`,
          };
        }

        const nextLevel = currentLevel + 1;
        set({
          club: {
            ...club,
            funds: infiniteMoney ? currentFunds : currentFunds - cost,
            prestige: clamp(safeInt(club.prestige, 50, 1, 99) + 1, 1, 99),
            complex: {
              ...club.complex,
              stadium: {
                ...club.complex.stadium,
                [sector]: nextLevel,
              },
            },
          },
          transactions: [
            {
              id: makeTxId('tx-stand'),
              round,
              type: 'expense' as const,
              category: 'upgrade' as const,
              amount: cost,
              label: `Obra: ${STAND_LABELS[sector]} (Nível ${nextLevel})`,
            },
            ...transactions,
          ].slice(0, 60),
        });

        return {
          ok: true,
          message: `${STAND_LABELS[sector]} evoluída para o nível ${nextLevel}!`,
        };
      },

      upgradeFacility: (key) => {
        const { club, round, transactions, infiniteMoney } = get();
        const currentLevel = safeInt(club.complex[key], 1, 1, MAX_BUILDING_LEVEL);
        if (currentLevel >= MAX_BUILDING_LEVEL) {
          return { ok: false, message: 'Esta estrutura já está no nível máximo.' };
        }
        const cost = getFacilityUpgradeCost(key, currentLevel);
        const currentFunds = safeMoney(club.funds, 0);
        if (!infiniteMoney && currentFunds < cost) {
          return {
            ok: false,
            message: `Saldo insuficiente. Necessário R$ ${cost.toLocaleString('pt-BR')}.`,
          };
        }

        const nextLevel = currentLevel + 1;
        set({
          club: {
            ...club,
            funds: infiniteMoney ? currentFunds : currentFunds - cost,
            prestige: clamp(safeInt(club.prestige, 50, 1, 99) + 1, 1, 99),
            complex: {
              ...club.complex,
              [key]: nextLevel,
            },
          },
          transactions: [
            {
              id: makeTxId('tx-fac'),
              round,
              type: 'expense' as const,
              category: 'upgrade' as const,
              amount: cost,
              label: `Obra: ${FACILITY_CATALOG[key].name} (Nível ${nextLevel})`,
            },
            ...transactions,
          ].slice(0, 60),
        });

        return {
          ok: true,
          message: `${FACILITY_CATALOG[key].name} evoluído para o nível ${nextLevel}!`,
        };
      },

      updateClubTactics: (tactics) => {
        set((state) => ({
          club: {
            ...state.club,
            tactics: { ...tactics },
          },
        }));
      },

      swapStarterAndBench: (starterId, benchId) => {
        set((state) => {
          const sIdx = state.club.startingXIIds.indexOf(starterId);
          const bIdx = state.club.benchIds.indexOf(benchId);
          if (sIdx === -1 || bIdx === -1) return state;

          const nextStarters = [...state.club.startingXIIds];
          const nextBench = [...state.club.benchIds];
          nextStarters[sIdx] = benchId;
          nextBench[bIdx] = starterId;

          return {
            club: {
              ...state.club,
              startingXIIds: nextStarters,
              benchIds: nextBench,
            },
          };
        });
      },

      runTraining: (programId) => {
        const { club, round, transactions, infiniteMoney } = get();
        const program = getTrainingProgram(programId);

        if (club.complex.trainingCenter < program.minCTLevel) {
          return {
            ok: false,
            message: `Requer Centro de Treinamento nível ${program.minCTLevel}.`,
          };
        }
        if (!infiniteMoney && club.funds < program.cost) {
          return {
            ok: false,
            message: `Saldo insuficiente. Necessário R$ ${program.cost.toLocaleString('pt-BR')}.`,
          };
        }

        const result = executeTrainingSession(club, programId);
        if (result.affectedPlayers === 0) {
          return {
            ok: false,
            message: 'Nenhum atleta elegível com condicionamento suficiente (>= 25%).',
          };
        }

        const nextClub = infiniteMoney
          ? { ...result.updatedClub, funds: club.funds }
          : result.updatedClub;

        set({
          club: nextClub,
          transactions: [
            {
              id: makeTxId('tx-train'),
              round,
              type: 'expense' as const,
              category: 'training' as const,
              amount: result.cost,
              label: `Treino: ${program.name}`,
            },
            ...transactions,
          ].slice(0, 60),
        });

        return {
          ok: true,
          message: `${program.name} concluído: +${result.attributePointsGained} pts em ${result.affectedPlayers} atletas e +${result.chemistryGain} entrosamento.`,
          result,
        };
      },

      runMedicalRecovery: () => {
        const { club, round, transactions, infiniteMoney } = get();
        const cost = getMedicalSessionCost(club.complex.medicalDept);
        if (!infiniteMoney && club.funds < cost) {
          return {
            ok: false,
            message: `Saldo insuficiente. Necessário R$ ${cost.toLocaleString('pt-BR')}.`,
          };
        }

        const res = executeMedicalRecovery(club, false);
        const nextClub = infiniteMoney
          ? { ...res.updatedClub, funds: club.funds }
          : res.updatedClub;
        set({
          club: nextClub,
          transactions: [
            {
              id: makeTxId('tx-med'),
              round,
              type: 'expense' as const,
              category: 'medical' as const,
              amount: res.cost,
              label: `Fisioterapia / Recuperação do elenco`,
            },
            ...transactions,
          ].slice(0, 60),
        });

        return {
          ok: true,
          message: `Recuperação concluída: +${res.avgRecovery}% de condicionamento médio${res.healedInjuries > 0 ? ` e ${res.healedInjuries} atleta(s) liberado(s) do DM` : ''}.`,
        };
      },

      signSponsor: (offerId) => {
        const { club } = get();
        if (club.sponsors.length >= 2) {
          return {
            ok: false,
            message: 'Limite de 2 patrocinadores ativos simultâneos atingido.',
          };
        }
        const offers = getAvailableSponsorOffers(club.complex.adminMarketing);
        const offer = offers.find((o) => o.id === offerId);
        if (!offer) {
          return { ok: false, message: 'Proposta não encontrada.' };
        }
        if (club.complex.adminMarketing < offer.minMarketingLevel) {
          return {
            ok: false,
            message: `Requer Prédio Administrativo/Marketing nível ${offer.minMarketingLevel}.`,
          };
        }
        if (club.sponsors.some((s) => s.brandName === offer.brandName)) {
          return { ok: false, message: 'Você já possui contrato ativo com esta marca.' };
        }

        set({
          club: {
            ...club,
            sponsors: [
              ...club.sponsors,
              {
                id: `${offer.id}-${Date.now()}`,
                brandName: offer.brandName,
                perMatchFee: offer.perMatchFee,
                goalType: offer.goalType,
                goalTarget: offer.goalTarget,
                goalBonus: offer.goalBonus,
                matchesRemaining: offer.durationMatches,
              },
            ],
          },
        });

        return {
          ok: true,
          message: `Contrato assinado com ${offer.brandName} por ${offer.durationMatches} partidas!`,
        };
      },

      recordClubMatch: (matchState, playerSide) => {
        const { club, round, transactions, sponsorProgress, matchHistory } = get();
        const oppSide: MatchSide = playerSide === 'home' ? 'away' : 'home';
        const goalsFor = matchState[playerSide].stats.goals;
        const goalsAgainst = matchState[oppSide].stats.goals;
        const result: 'win' | 'draw' | 'loss' =
          goalsFor > goalsAgainst
            ? 'win'
            : goalsFor === goalsAgainst
              ? 'draw'
              : 'loss';

        const { report, updatedSponsors, updatedProgress } = evaluateMatchFinances({
          club,
          matchState,
          playerSide,
          progress: sponsorProgress,
        });

        // Aplica desgaste real da partida aos jogadores que entraram em campo
        const liveById = new Map(
          matchState[playerSide].onPitch.map((lp) => [lp.player.id, lp]),
        );

        const fatiguedClub: Club = {
          ...club,
          funds: club.funds + report.netBalance,
          chemistry: clamp(
            club.chemistry + (result === 'win' ? 2 : result === 'draw' ? 1 : -1),
            10,
            100,
          ),
          prestige: clamp(
            club.prestige + (result === 'win' ? 2 : result === 'draw' ? 0 : -1),
            10,
            99,
          ),
          sponsors: updatedSponsors,
          squad: club.squad.map((p) => {
            const live = liveById.get(p.id);
            if (!live) {
              return { ...p, attributes: { ...p.attributes } };
            }
            return {
              ...p,
              attributes: { ...p.attributes },
              condition: Math.round(clamp(live.condition, 10, 100)),
              injuredMatches: live.injured ? Math.max(p.injuredMatches, 2) : p.injuredMatches,
            };
          }),
        };

        // Recuperação automática pós-jogo escalando com o Departamento Médico
        const recovered = executeMedicalRecovery(fatiguedClub, true).updatedClub;

        const newTxs: FinancialTransaction[] = [];
        if (report.ticketRevenue > 0) {
          newTxs.push({
            id: makeTxId('tx-tkt'),
            round,
            type: 'income',
            category: 'ticket_sales',
            amount: report.ticketRevenue,
            label: `Bilheteria (${matchState.home.shortName} x ${matchState.away.shortName})`,
          });
        }
        if (report.prizeRevenue > 0) {
          newTxs.push({
            id: makeTxId('tx-prz'),
            round,
            type: 'income',
            category: 'prize',
            amount: report.prizeRevenue,
            label: `Premiação da partida (${result === 'win' ? 'Vitória' : result === 'draw' ? 'Empate' : 'Participação'})`,
          });
        }
        if (report.sponsorFixedRevenue > 0) {
          newTxs.push({
            id: makeTxId('tx-sp'),
            round,
            type: 'income',
            category: 'sponsor_fee',
            amount: report.sponsorFixedRevenue,
            label: 'Patrocínio fixo por partida',
          });
        }
        if (report.sponsorBonusRevenue > 0) {
          newTxs.push({
            id: makeTxId('tx-spb'),
            round,
            type: 'income',
            category: 'sponsor_bonus',
            amount: report.sponsorBonusRevenue,
            label: `Bônus de meta: ${report.completedGoals.join(' • ')}`,
          });
        }
        newTxs.push({
          id: makeTxId('tx-sal'),
          round,
          type: 'expense',
          category: 'salaries',
          amount: report.salariesExpense,
          label: 'Folha salarial da rodada',
        });
        newTxs.push({
          id: makeTxId('tx-mnt'),
          round,
          type: 'expense',
          category: 'maintenance',
          amount: report.maintenanceExpense,
          label: 'Manutenção do complexo esportivo',
        });

        const historyEntry: MatchHistoryEntry = {
          id: `match-${round}-${Date.now()}`,
          round,
          homeName: matchState.home.clubName,
          awayName: matchState.away.clubName,
          homeGoals: matchState.home.stats.goals,
          awayGoals: matchState.away.stats.goals,
          playerSide,
          result,
          netBalance: report.netBalance,
          attendance: matchState.environment.attendance,
        };

        set({
          round: round + 1,
          club: recovered,
          sponsorProgress: updatedProgress,
          transactions: [...newTxs, ...transactions].slice(0, 60),
          matchHistory: [historyEntry, ...matchHistory].slice(0, 30),
        });

        return report;
      },

      exportSaveJson: () => {
        const s = get();
        const payload: PersistedCareerData = {
          version: 1,
          hasCompletedOnboarding: s.hasCompletedOnboarding,
          infiniteMoney: s.infiniteMoney,
          round: s.round,
          club: s.club,
          transactions: s.transactions,
          sponsorProgress: s.sponsorProgress,
          matchHistory: s.matchHistory,
        };
        return JSON.stringify(payload, null, 2);
      },

      importSaveJson: (raw) => {
        try {
          const parsed = JSON.parse(raw) as Partial<PersistedCareerData>;
          if (
            !parsed ||
            parsed.version !== 1 ||
            !parsed.club ||
            !Array.isArray(parsed.club.squad) ||
            !parsed.club.complex
          ) {
            return { ok: false, message: 'Arquivo JSON inválido ou incompatível com o Vambola.' };
          }
          set({
            version: 1,
            hasCompletedOnboarding: Boolean(parsed.hasCompletedOnboarding),
            round: typeof parsed.round === 'number' ? parsed.round : 1,
            club: parsed.club,
            transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
            sponsorProgress: parsed.sponsorProgress ?? {
              winsStreak: 0,
              goalsAccumulated: 0,
              cleanSheetsAccumulated: 0,
            },
            matchHistory: Array.isArray(parsed.matchHistory) ? parsed.matchHistory : [],
          });
          return { ok: true, message: `Save do clube "${parsed.club.name}" importado com sucesso!` };
        } catch {
          return { ok: false, message: 'Não foi possível ler o JSON. Verifique o arquivo.' };
        }
      },

      addTestFunds: (amount) => {
        const { club, round, transactions } = get();
        const currentFunds = safeMoney(club.funds, 0);
        set({
          club: {
            ...club,
            funds: currentFunds + amount,
          },
          transactions: [
            {
              id: makeTxId('tx-dev'),
              round,
              type: 'income' as const,
              category: 'prize' as const,
              amount,
              label: 'Aporte de teste (Modo Dev)',
            },
            ...transactions,
          ].slice(0, 60),
        });
      },

      setAllStadiumLevel: (level) => {
        const clampedStand = safeInt(level, 1, 0, MAX_BUILDING_LEVEL);
        const clampedPitch = safeInt(level, 1, 1, MAX_BUILDING_LEVEL);
        set((state) => ({
          club: {
            ...state.club,
            complex: {
              ...state.club.complex,
              stadium: {
                north: clampedStand,
                northeast: clampedStand,
                east: clampedStand,
                southeast: clampedStand,
                south: clampedStand,
                southwest: clampedStand,
                west: clampedStand,
                northwest: clampedStand,
              },
              pitchAndLighting: clampedPitch,
            },
          },
        }));
      },

      resetCareer: () => {
        set(createInitialCareerData());
      },
    }),
    {
      name: 'vambola-save-v1',
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<GameStore> | undefined;
        if (!persisted) return currentState;

        const cleanClub = sanitizeClub(persisted.club, currentState.club);
        const cleanTransactions = Array.isArray(persisted.transactions)
          ? persisted.transactions
              .filter((t) => t && typeof t === 'object')
              .map((t) => ({
                ...t,
                round: safeInt(t.round, 1, 1, 99999),
                amount: safeMoney(t.amount, 0),
                label: typeof t.label === 'string' ? t.label : 'Movimentação',
              }))
          : currentState.transactions;

        return {
          ...currentState,
          ...persisted,
          infiniteMoney:
            typeof persisted.infiniteMoney === 'boolean' ? persisted.infiniteMoney : true,
          round: safeInt(persisted.round, currentState.round, 1, 99999),
          club: cleanClub,
          transactions: cleanTransactions,
          sponsorProgress: {
            winsStreak: safeInt(persisted.sponsorProgress?.winsStreak, 0, 0, 999),
            goalsAccumulated: safeInt(persisted.sponsorProgress?.goalsAccumulated, 0, 0, 9999),
            cleanSheetsAccumulated: safeInt(
              persisted.sponsorProgress?.cleanSheetsAccumulated,
              0,
              0,
              999,
            ),
          },
          matchHistory: Array.isArray(persisted.matchHistory)
            ? persisted.matchHistory
            : currentState.matchHistory,
        };
      },
      partialize: (state) => ({
        version: state.version,
        hasCompletedOnboarding: state.hasCompletedOnboarding,
        infiniteMoney: state.infiniteMoney,
        round: state.round,
        club: state.club,
        transactions: state.transactions,
        sponsorProgress: state.sponsorProgress,
        matchHistory: state.matchHistory,
      }),
    },
  ),
);
