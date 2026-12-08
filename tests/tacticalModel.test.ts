import { describe, expect, it } from 'vitest';
import {
  calculateConditionMultiplier,
  calculateHomeAdvantageBonus,
  calculatePositionCompatibility,
  calculateSectorRatings,
  calculateStadiumCapacity,
  getPostureMatchupBonus,
} from '../src/engine/tacticalModel';
import { createMatchState } from '../src/engine/matchSimulator';
import { PRESET_CLUBS } from '../src/data/presets';

describe('tacticalModel', () => {
  it('calculates position compatibility with clear penalties out of position', () => {
    expect(calculatePositionCompatibility('ATA', 'ATA')).toBe(1);
    expect(calculatePositionCompatibility('MEI', 'ATA')).toBeLessThan(1);
    expect(calculatePositionCompatibility('ZAG', 'ATA')).toBeLessThan(
      calculatePositionCompatibility('MEI', 'ATA'),
    );
    expect(calculatePositionCompatibility('ATA', 'GOL')).toBe(0.35);
    expect(calculatePositionCompatibility('GOL', 'MEI')).toBe(0.35);
  });

  it('reduces player efficiency sharply when condition drops', () => {
    const fresh = calculateConditionMultiplier(100);
    const moderate = calculateConditionMultiplier(65);
    const exhausted = calculateConditionMultiplier(35);

    expect(fresh).toBeCloseTo(1, 2);
    expect(moderate).toBeLessThan(fresh);
    expect(exhausted).toBeLessThan(moderate);
    expect(exhausted).toBeLessThan(0.8);
  });

  it('computes stadium capacity and home advantage respecting neutral venues', () => {
    const smallCap = calculateStadiumCapacity({
      north: 1,
      northeast: 0,
      east: 0,
      southeast: 0,
      south: 1,
      southwest: 0,
      west: 0,
      northwest: 0,
    });
    const bigCap = calculateStadiumCapacity({
      north: 8,
      northeast: 8,
      east: 8,
      southeast: 8,
      south: 8,
      southwest: 8,
      west: 8,
      northwest: 8,
    });
    expect(bigCap).toBeGreaterThan(smallCap);

    const homeBig = calculateHomeAdvantageBonus(
      {
        stadiumCapacity: bigCap,
        attendance: Math.round(bigCap * 0.95),
        occupancyRate: 0.95,
        pitchLevel: 8,
        neutralVenue: false,
      },
      true,
    );
    const homeSmall = calculateHomeAdvantageBonus(
      {
        stadiumCapacity: smallCap,
        attendance: Math.round(smallCap * 0.5),
        occupancyRate: 0.5,
        pitchLevel: 2,
        neutralVenue: false,
      },
      true,
    );
    const neutral = calculateHomeAdvantageBonus(
      {
        stadiumCapacity: bigCap,
        attendance: bigCap,
        occupancyRate: 1,
        pitchLevel: 8,
        neutralVenue: true,
      },
      true,
    );

    expect(homeBig).toBeGreaterThan(homeSmall);
    expect(neutral).toBe(0);
  });

  it('applies tactical matchup advantages between postures', () => {
    expect(getPostureMatchupBonus('counter_attack', 'high_press')).toBeGreaterThan(0);
    expect(getPostureMatchupBonus('high_press', 'counter_attack')).toBeLessThan(0);
    expect(getPostureMatchupBonus('defensive', 'counter_attack')).toBeGreaterThan(0);
    expect(getPostureMatchupBonus('offensive', 'defensive')).toBeGreaterThan(0);
  });

  it('penalizes sector ratings when a player is sent off', () => {
    const [home, away] = PRESET_CLUBS;
    const state = createMatchState(home, away, { seed: 42, neutralVenue: true });
    const fullRatings = calculateSectorRatings(
      state.home,
      state.away.tactics.posture,
      state.environment,
      true,
    );

    const reducedTeam = {
      ...state.home,
      onPitch: state.home.onPitch.map((p, idx) =>
        idx === 5 ? { ...p, sentOff: true } : p,
      ),
    };
    const tenManRatings = calculateSectorRatings(
      reducedTeam,
      state.away.tactics.posture,
      state.environment,
      true,
    );

    expect(tenManRatings.overall).toBeLessThan(fullRatings.overall - 3);
  });
});
