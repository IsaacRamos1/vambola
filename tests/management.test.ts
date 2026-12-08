import { describe, expect, it } from 'vitest';
import { PRESET_CLUBS } from '../src/data/presets';
import {
  calculateComplexMaintenance,
  calculateSquadMatchSalaries,
  estimateHomeTicketRevenue,
  evaluateMatchFinances,
  getAvailableSponsorOffers,
  getFacilityUpgradeCost,
  getStandUpgradeCost,
} from '../src/engine/economy';
import {
  executeMedicalRecovery,
  executeTrainingSession,
} from '../src/engine/training';
import { simulateFullMatch } from '../src/engine/matchSimulator';
import type { Club } from '../src/types';

function clonePreset(idx = 0): Club {
  const base = PRESET_CLUBS[idx];
  return {
    ...base,
    complex: {
      ...base.complex,
      stadium: { ...base.complex.stadium },
    },
    tactics: { ...base.tactics },
    squad: base.squad.map((p) => ({ ...p, attributes: { ...p.attributes } })),
    startingXIIds: [...base.startingXIIds],
    benchIds: [...base.benchIds],
    sponsors: [...base.sponsors],
  };
}

describe('economy engine', () => {
  it('scales stand and facility upgrade costs progressively up to max level', () => {
    expect(getStandUpgradeCost(2)).toBeGreaterThan(getStandUpgradeCost(1));
    expect(getStandUpgradeCost(10)).toBe(0);

    expect(getFacilityUpgradeCost('trainingCenter', 3)).toBeGreaterThan(
      getFacilityUpgradeCost('trainingCenter', 1),
    );
    expect(getFacilityUpgradeCost('trainingCenter', 10)).toBe(0);
  });

  it('increases ticket revenue and sponsor values with infrastructure upgrades', () => {
    const clubSmall = clonePreset(2); // União do Vale (estádio pequeno)
    const clubBig = clonePreset(1); // Real Estrela (estádio grande)

    expect(estimateHomeTicketRevenue(clubBig)).toBeGreaterThan(
      estimateHomeTicketRevenue(clubSmall) * 3,
    );
    expect(calculateComplexMaintenance(clubBig.complex)).toBeGreaterThan(
      calculateComplexMaintenance(clubSmall.complex),
    );
    expect(calculateSquadMatchSalaries(clubBig)).toBeGreaterThan(
      calculateSquadMatchSalaries(clubSmall),
    );

    const lowMkt = getAvailableSponsorOffers(1);
    const highMkt = getAvailableSponsorOffers(8);
    expect(highMkt[0].perMatchFee).toBeGreaterThan(lowMkt[0].perMatchFee);
    expect(highMkt[0].goalBonus).toBeGreaterThan(lowMkt[0].goalBonus);
  });

  it('evaluates match finances and triggers sponsor goal bonuses accurately', () => {
    const home = clonePreset(1); // Real Estrela (forte)
    const away = clonePreset(2); // União do Vale (fraco)
    home.sponsors = [
      {
        id: 'sp-test',
        brandName: 'Energia Bolt',
        perMatchFee: 15000,
        goalType: 'wins_streak',
        goalTarget: 1,
        goalBonus: 30000,
        matchesRemaining: 2,
      },
    ];

    const match = simulateFullMatch(home, away, { seed: 42 });
    const { report, updatedSponsors } = evaluateMatchFinances({
      club: home,
      matchState: match.state,
      playerSide: 'home',
      progress: { winsStreak: 0, goalsAccumulated: 0, cleanSheetsAccumulated: 0 },
    });

    expect(report.ticketRevenue).toBeGreaterThan(0);
    expect(report.sponsorFixedRevenue).toBe(15000);
    expect(updatedSponsors).toHaveLength(1);
    expect(updatedSponsors[0].matchesRemaining).toBe(1);

    if (match.winner === 'home') {
      expect(report.sponsorBonusRevenue).toBe(30000);
      expect(report.completedGoals.length).toBe(1);
    }
  });
});

describe('training & medical engine', () => {
  it('improves targeted attributes, consumes funds/condition, and scales with CT level', () => {
    const lowCT = clonePreset(0);
    lowCT.complex.trainingCenter = 1;
    const highCT = clonePreset(0);
    highCT.complex.trainingCenter = 9;

    const resLow = executeTrainingSession(lowCT, 'passing_vision');
    const resHigh = executeTrainingSession(highCT, 'passing_vision');

    expect(resLow.affectedPlayers).toBeGreaterThan(0);
    expect(resLow.attributePointsGained).toBeGreaterThan(0);
    expect(resLow.updatedClub.funds).toBeLessThan(lowCT.funds);

    // CT mais evoluído gera mais pontos de atributo e menos fadiga
    expect(resHigh.attributePointsGained).toBeGreaterThan(resLow.attributePointsGained);
    expect(resHigh.averageEnergyCost).toBeLessThanOrEqual(resLow.averageEnergyCost);
  });

  it('recovers condition faster with higher Medical Dept level and decrements injuries', () => {
    const clubLowDM = clonePreset(0);
    const clubHighDM = clonePreset(0);
    clubLowDM.complex.medicalDept = 1;
    clubHighDM.complex.medicalDept = 9;

    for (const c of [clubLowDM, clubHighDM]) {
      c.squad.forEach((p) => {
        p.condition = 55;
      });
      c.squad[3].injuredMatches = 1;
    }

    const resLow = executeMedicalRecovery(clubLowDM, false);
    const resHigh = executeMedicalRecovery(clubHighDM, false);

    expect(resHigh.avgRecovery).toBeGreaterThan(resLow.avgRecovery);
    expect(resHigh.healedInjuries).toBe(1);
    expect(resHigh.updatedClub.squad[3].injuredMatches).toBe(0);
  });
});
