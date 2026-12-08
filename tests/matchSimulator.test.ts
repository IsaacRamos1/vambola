import { describe, expect, it } from 'vitest';
import {
  applySubstitution,
  createMatchState,
  simulateFullMatch,
  stepMinute,
  updateTeamTactics,
} from '../src/engine/matchSimulator';
import { PRESET_CLUBS } from '../src/data/presets';
import type { Club } from '../src/types';

function cloneClub(club: Club, overrides: Partial<Club> = {}): Club {
  return {
    ...club,
    tactics: { ...club.tactics, ...(overrides.tactics ?? {}) },
    complex: {
      ...club.complex,
      stadium: { ...club.complex.stadium, ...(overrides.complex?.stadium ?? {}) },
      ...(overrides.complex ?? {}),
    },
    squad: club.squad.map((p) => ({
      ...p,
      attributes: { ...p.attributes },
    })),
    startingXIIds: [...club.startingXIIds],
    benchIds: [...club.benchIds],
    ...overrides,
  };
}

describe('matchSimulator — funcionalidades core', () => {
  const vambola = PRESET_CLUBS[0];
  const realEstrela = PRESET_CLUBS[1];
  const uniao = PRESET_CLUBS[2];

  it('is 100% deterministic for the same seed', () => {
    const runA = simulateFullMatch(vambola, realEstrela, { seed: 123456 });
    const runB = simulateFullMatch(vambola, realEstrela, { seed: 123456 });

    expect(runA.score).toEqual(runB.score);
    expect(runA.state.home.stats).toEqual(runB.state.home.stats);
    expect(runA.state.away.stats).toEqual(runB.state.away.stats);
    expect(runA.state.events).toEqual(runB.state.events);
  });

  it('steps cleanly from kickoff through halftime to minute 90', () => {
    let state = createMatchState(vambola, uniao, { seed: 99 });
    expect(state.status).toBe('not_started');
    expect(state.minute).toBe(0);

    for (let i = 0; i < 45; i++) {
      state = stepMinute(state);
    }
    expect(state.minute).toBe(45);
    expect(state.status).toBe('halftime');
    expect(state.events.some((e) => e.type === 'kickoff')).toBe(true);
    expect(state.events.some((e) => e.type === 'halftime')).toBe(true);

    for (let i = 0; i < 45; i++) {
      state = stepMinute(state);
    }
    expect(state.minute).toBe(90);
    expect(state.status).toBe('finished');
    expect(state.events.some((e) => e.type === 'fulltime')).toBe(true);
    expect(state.home.stats.possessionPct + state.away.stats.possessionPct).toBe(100);
  });

  it('supports live substitutions and tactical adjustments mid-match', () => {
    let state = createMatchState(vambola, realEstrela, { seed: 777 });
    for (let i = 0; i < 60; i++) {
      state = stepMinute(state);
    }

    const tiredMid = state.home.onPitch.find((p) => p.assignedSlot === 'MEI' && !p.sentOff)!;
    const freshSub = state.home.bench.find((p) => p.position === 'MEI') ?? state.home.bench[0];
    const condBefore = state.home.ratings.averageCondition;

    state = applySubstitution(state, 'home', tiredMid.player.id, freshSub.id);
    expect(state.home.substitutionsUsed).toBe(1);
    expect(state.home.onPitch.some((p) => p.player.id === freshSub.id)).toBe(true);
    expect(state.home.ratings.averageCondition).toBeGreaterThan(condBefore);

    const prevAttack = state.home.ratings.attack;
    state = updateTeamTactics(state, 'home', {
      formation: '4-3-3',
      posture: 'offensive',
    });
    expect(state.home.tactics.formation).toBe('4-3-3');
    expect(state.home.tactics.posture).toBe('offensive');
    expect(state.home.ratings.attack).toBeGreaterThan(prevAttack);
  });
});

describe('matchSimulator — validação estatística e realismo', () => {
  const vambola = PRESET_CLUBS[0]; // OVR ~75
  const realEstrela = PRESET_CLUBS[1]; // OVR ~84
  const uniao = PRESET_CLUBS[2]; // OVR ~63

  it('makes clearly superior teams win the large majority of matches without absurd scorelines', () => {
    const MATCHES = 400;
    let strongWins = 0;
    let draws = 0;
    let weakWins = 0;
    let strongGoals = 0;
    let weakGoals = 0;
    let extremeScores = 0;

    for (let i = 1; i <= MATCHES; i++) {
      const res = simulateFullMatch(realEstrela, uniao, {
        seed: 10000 + i,
        neutralVenue: true,
      });
      if (res.winner === 'home') strongWins++;
      else if (res.winner === 'away') weakWins++;
      else draws++;

      strongGoals += res.score.home;
      weakGoals += res.score.away;
      if (res.score.home >= 8 || res.score.away >= 8) {
        extremeScores++;
      }
    }

    const strongWinRate = strongWins / MATCHES;
    const avgStrongGoals = strongGoals / MATCHES;
    const avgWeakGoals = weakGoals / MATCHES;

    expect(strongWinRate).toBeGreaterThan(0.74);
    expect(weakWins / MATCHES).toBeLessThan(0.12);
    expect(avgStrongGoals).toBeGreaterThan(avgWeakGoals * 2.2);
    expect(avgStrongGoals).toBeLessThan(4.2);
    expect(extremeScores / MATCHES).toBeLessThan(0.02);
    expect(strongWins + draws + weakWins).toBe(MATCHES);
  });

  it('produces realistic football averages in balanced neutral matchups', () => {
    const MATCHES = 400;
    const homeMirror = cloneClub(vambola, {
      id: 'mirror-home',
      tactics: { formation: '4-4-2', posture: 'balanced' },
    });
    const awayMirror = cloneClub(vambola, {
      id: 'mirror-away',
      tactics: { formation: '4-4-2', posture: 'balanced' },
    });

    let totalGoals = 0;
    let totalShots = 0;
    let homeWins = 0;
    let awayWins = 0;
    let homePossSum = 0;

    for (let i = 1; i <= MATCHES; i++) {
      const res = simulateFullMatch(homeMirror, awayMirror, {
        seed: 20000 + i,
        neutralVenue: true,
      });
      totalGoals += res.score.home + res.score.away;
      totalShots += res.state.home.stats.shots + res.state.away.stats.shots;
      homePossSum += res.state.home.stats.possessionPct;
      if (res.winner === 'home') homeWins++;
      if (res.winner === 'away') awayWins++;
    }

    const avgGoals = totalGoals / MATCHES;
    const avgShotsPerTeam = totalShots / (MATCHES * 2);
    const avgHomePoss = homePossSum / MATCHES;

    expect(avgGoals).toBeGreaterThan(1.9);
    expect(avgGoals).toBeLessThan(3.4);
    expect(avgShotsPerTeam).toBeGreaterThan(7);
    expect(avgShotsPerTeam).toBeLessThan(15);
    expect(avgHomePoss).toBeGreaterThan(46);
    expect(avgHomePoss).toBeLessThan(54);
    expect(Math.abs(homeWins - awayWins) / MATCHES).toBeLessThan(0.12);
  });

  it('gives a measurable advantage to home stadium & crowd support', () => {
    const MATCHES = 400;
    const homeClub = cloneClub(vambola, {
      id: 'home-advantage',
      tactics: { formation: '4-4-2', posture: 'balanced' },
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
        pitchAndLighting: 8,
        trainingCenter: 5,
        medicalDept: 5,
        adminMarketing: 5,
      },
    });
    const awayClub = cloneClub(vambola, {
      id: 'away-visitor',
      tactics: { formation: '4-4-2', posture: 'balanced' },
    });

    let homeWins = 0;
    let awayWins = 0;

    for (let i = 1; i <= MATCHES; i++) {
      const res = simulateFullMatch(homeClub, awayClub, {
        seed: 30000 + i,
        neutralVenue: false,
        occupancyRate: 0.92,
      });
      if (res.winner === 'home') homeWins++;
      if (res.winner === 'away') awayWins++;
    }

    expect(homeWins).toBeGreaterThan(awayWins * 1.25);
  });

  it('rewards tactical counterplay and penalizes fatigue & high-press stamina drain', () => {
    const MATCHES = 350;

    // 1) Contra-ataque vs Pressão Alta entre elencos idênticos
    const counterClub = cloneClub(vambola, {
      id: 'counter-club',
      tactics: { formation: '4-4-2', posture: 'counter_attack' },
    });
    const highPressClub = cloneClub(vambola, {
      id: 'press-club',
      tactics: { formation: '4-4-2', posture: 'high_press' },
    });

    let counterWins = 0;
    let pressWins = 0;
    let counterEndCond = 0;
    let pressEndCond = 0;

    for (let i = 1; i <= MATCHES; i++) {
      const res = simulateFullMatch(counterClub, highPressClub, {
        seed: 40000 + i,
        neutralVenue: true,
      });
      if (res.winner === 'home') counterWins++;
      if (res.winner === 'away') pressWins++;
      counterEndCond += res.state.home.ratings.averageCondition;
      pressEndCond += res.state.away.ratings.averageCondition;
    }

    // Pressão Alta deve terminar com condicionamento bem menor que Contra-Ataque
    expect(pressEndCond / MATCHES).toBeLessThan(counterEndCond / MATCHES - 10);
    // Contra-Ataque deve levar vantagem no confronto tático direto
    expect(counterWins).toBeGreaterThan(pressWins);

    // 2) Time descansado (100%) vs Time exausto (42%)
    const freshClub = cloneClub(vambola, { id: 'fresh-club' });
    const tiredClub = cloneClub(vambola, { id: 'tired-club' });
    tiredClub.squad.forEach((p) => {
      p.condition = 42;
    });

    let freshWins = 0;
    let tiredWins = 0;
    for (let i = 1; i <= 250; i++) {
      const res = simulateFullMatch(freshClub, tiredClub, {
        seed: 50000 + i,
        neutralVenue: true,
      });
      if (res.winner === 'home') freshWins++;
      if (res.winner === 'away') tiredWins++;
    }
    expect(freshWins).toBeGreaterThan(tiredWins * 1.8);
  });
});
