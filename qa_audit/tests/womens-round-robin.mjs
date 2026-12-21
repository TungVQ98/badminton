import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONFIG } from '../../src/engine/constants.js';
import { buildLiveSnapshot } from '../../src/services/liveSyncService.js';
import { drawEligibility } from '../../src/worker/athleteWorkflow.js';
import {
  confirmLeagueRanking, create, leagueStandings, pending, prepareResult, result, sample, sim, start, verify,
} from '../../src/engine/tournamentEngine.js';

function league() {
  const config = { ...DEFAULT_CONFIG, n: 6, mode: 'nữ', format: 'round-robin', pairing: 'registered' };
  return create(config, sample(config));
}

function play(state, winnerFor, marginFor = () => 6) {
  for (const match of pending(state)) {
    const [a, b] = [...match.teams].sort((left, right) => left - right);
    const winner = winnerFor(a, b);
    const side = match.teams.indexOf(winner);
    const loserPoints = 21 - marginFor(winner, a, b);
    result(state, match.id, side, side === 0 ? `21-${loserPoints}` : `${loserPoints}-21`);
    assert.equal(verify(state), true);
  }
}

test('six fixed pairs play 15 unique fixtures and award four places without playoffs', () => {
  const state = league();
  assert.equal(state.rounds.length, 1);
  assert.equal(state.matches.length, 15);
  assert.equal(new Set(state.matches.map(match => [...match.teams].sort().join())).size, 15);
  assert.deepEqual(state.teams.map(team => state.matches.filter(match => match.teams.includes(team.id)).length), Array(6).fill(5));
  assert.deepEqual(state.teams.map(team => team.players), [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9], [10, 11]]);
  const first = pending(state)[0];
  start(state, first.id);
  assert.throws(() => result(state, first.id, 0), /Nhập tỷ số/);
  play(state, a => a);
  assert.equal(state.phase, 'DONE');
  assert.deepEqual(leagueStandings(state).map(group => group.rows[0].points), [5, 4, 3, 2, 1, 0]);
  assert.deepEqual(Object.values(state.podium), [1, 2, 3, 4]);
  assert.equal(state.matches.length, 15);
});

test('a two-team tie is decided by their match, while the mini-table precedes overall difference', () => {
  const state = league();
  play(state, (a, b) => a === 1 && b === 3 ? b : a, (_, a, b) =>
    a === 1 && b === 2 ? 12 : a === 2 && b === 3 ? 5 : a === 1 && b === 3 ? 8 : b >= 4 && a === 2 ? 20 : 6);
  assert.deepEqual(Object.values(state.podium), [1, 3, 2, 4]);

  const two = league();
  play(two, (a, b) => a === 1 && b === 4 ? b : a);
  const groups = leagueStandings(two);
  assert.deepEqual(groups.slice(0, 2).map(group => group.rows[0].id), [1, 2]);
  assert.equal(groups[0].rows[0].points, groups[1].rows[0].points);
});

test('overall difference breaks a mini-table tie or BTC explicitly confirms unresolved prizes', () => {
  const winner = (a, b) => (a === 1 && b === 3) || (a === 4 && b === 6) ? b : a;
  const overall = league();
  play(overall, winner, (_, a, b) => a <= 3 && b >= 4 ? 6 + a : 6);
  assert.deepEqual(leagueStandings(overall).slice(0, 3).map(group => group.rows[0].id), [3, 2, 1]);

  const tied = league();
  play(tied, winner);
  assert.equal(tied.rounds[0].needsLeagueRanking, true);
  assert.equal(tied.phase, 'ACTIVE');
  assert.deepEqual(tied.podium, {});
  assert.equal(buildLiveSnapshot(tied).rounds[0].needsLeagueRanking, true);
  assert.deepEqual(leagueStandings(buildLiveSnapshot(tied)), leagueStandings(tied));
  assert.throws(() => confirmLeagueRanking(tied, { 1: 2, 2: 2, 3: 3, 4: 5 }), /từng hạng/);
  confirmLeagueRanking(tied, { 1: 2, 2: 1, 3: 3, 4: 5 });
  assert.equal(tied.phase, 'DONE');
  assert.deepEqual(Object.values(tied.podium), [2, 1, 3, 5]);
  assert.equal(verify(tied), true);
  const match = tied.matches.find(match => match.teams.includes(1) && match.teams.includes(2));
  const edited = prepareResult(tied, match.id, 1 - match.winner, match.winner === 0 ? '15-21' : '21-15').next;
  assert.equal(edited.matches.length, 15);
  assert.equal(edited.resultLog.some(event => event.leagueRanking), false);
  assert.equal(verify(edited), true);
});

test('official draw enforces six women’s pairs independently of older draft settings', () => {
  const roster = league().players.map((player, index) => ({
    id: index + 1, name: player.name, gender: player.gender, level: player.skillLevel,
    attendance: { status: 'PRESENT' },
  }));
  const event = { eventId: 'nữ', rosterVersion: 1, phase: 'CLOSED', roster, snapshot: { rosterVersion: 1, present: roster } };
  const eligibility = drawEligibility(event, { format: 'rotate' });
  assert.equal(eligibility.ready, true);
  assert.equal(eligibility.cfg.format, 'round-robin');
  assert.match(drawEligibility({ ...event, snapshot: { ...event.snapshot, present: roster.slice(2) } }).error, /12 VĐV/);
});

test('the existing men’s format and previously saved women’s formats remain supported', () => {
  for (const mode of ['nam', 'nữ']) {
    const config = { ...DEFAULT_CONFIG, mode, n: 8, format: 'rotate' };
    const state = create(config, sample(config));
    assert.deepEqual(state.plan.rounds.map(round => round.kind), ['short', 'medal']);
    while (sim(state));
    assert.equal(verify(state), true);
  }
});
