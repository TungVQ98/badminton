import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONFIG } from '../../src/engine/constants.js';
import {
  adjustMatchLiveScore, canConfigureRound, confirmMatchSet, create, pending, prepareResult, sample, setRoundScoring, sim, start, verify,
} from '../../src/engine/tournamentEngine.js';
import { buildEventsSnapshot } from '../../src/services/liveSyncService.js';

function fixture() {
  const config = { ...DEFAULT_CONFIG, n: 16, mode: 'nam', format: 'fixed' };
  const state = create(config, sample(config), true);
  return { state, match: pending(state)[0] };
}

test('selecting the set winner rejects conflicting scores without saving', () => {
  const { state, match } = fixture();
  start(state, match.id, { sets: 3, target: 21, cap: 21 });
  assert.throws(() => confirmMatchSet(state, match.id, '7-21', 0), /đội thắng đã chọn/);
  assert.deepEqual(match.setScores, []);
  assert.equal(confirmMatchSet(state, match.id, '7-21', 1), null);
  assert.equal(confirmMatchSet(state, match.id, '18-21', 1), 1);
  assert.equal(match.score, '7-21, 18-21');
  assert.equal(verify(state), true);
});

test('single set enforces deuce, cap and manual confirmation', () => {
  const { state, match } = fixture();
  assert.throws(() => start(state, match.id, { sets: 1, target: 21, cap: 20 }), /Điểm chạm/);
  start(state, match.id, { sets: 1, target: 21, cap: 25 });
  assert.throws(() => confirmMatchSet(state, match.id, '21-20'), /Tỷ số chưa hợp lệ/);
  for (let point = 0; point < 24; point++) {
    adjustMatchLiveScore(state, match.id, 0, 1);
    adjustMatchLiveScore(state, match.id, 1, 1);
  }
  adjustMatchLiveScore(state, match.id, 0, 1);
  assert.throws(() => adjustMatchLiveScore(state, match.id, 1, 1), /đủ điểm thắng/);
  assert.equal(confirmMatchSet(state, match.id, ''), 0);
  assert.equal(match.score, '25-24');
  assert.equal(match.live, false);
  verify(state);
});

test('two sets use the configured cap and a deciding set when tied', () => {
  const { state, match } = fixture();
  start(state, match.id, { sets: 2, target: 21, cap: 31 });
  assert.equal(confirmMatchSet(state, match.id, '31-30'), null);
  assert.deepEqual(match.liveScores, [0, 0]);
  assert.equal(confirmMatchSet(state, match.id, '19-21'), null);
  assert.equal(match.winner, null);
  assert.equal(state.players.reduce((sum, player) => sum + player.totalMatches, 0), 0);
  const snapshot = buildEventsSnapshot({ nam: { real: { state } } }, 'real');
  assert.deepEqual(snapshot.events.nam.matches[match.id - 1].setScores, [[31, 30], [19, 21]]);
  assert.equal(confirmMatchSet(state, match.id, '22-20'), 0);
  assert.equal(match.score, '31-30, 19-21, 22-20');
  assert.equal(state.players.reduce((sum, player) => sum + player.totalMatches, 0), 4);
  assert.throws(() => prepareResult(state, match.id, 0, '21-19, 21-16, 21-15'), /đủ số séc thắng/);
  const corrected = prepareResult(state, match.id, 1, '19-21, 20-22').next;
  assert.equal(corrected.matches[match.id - 1].winner, 1);
  assert.deepEqual(corrected.matches[match.id - 1].scoring, match.scoring);
  verify(corrected);
});

test('legacy simulation and tournament completion still work with configured matches', () => {
  for (const mode of ['nam', 'nữ', 'mixed']) {
    for (const n of [16, 22, 32]) {
      const config = { ...DEFAULT_CONFIG, mode, n };
      const state = create(config, sample(config), true);
      start(state, pending(state)[0].id, { sets: 3, target: 21, cap: 31 });
      while (sim(state)) {}
      assert.equal(state.phase, 'DONE');
      assert.equal(state.matches[0].setScores.length, 2);
      verify(state);
    }
  }
});

test('the round sets one rule for all matches and locks once play starts', () => {
  const { state, match } = fixture();
  const rules = { sets: 2, target: 21, cap: 31 };
  const nextMatch = pending(state).find(other => other.roundId === match.roundId && other.court !== match.court);
  assert.ok(nextMatch);
  assert.equal(canConfigureRound(state, match.roundId), true);
  setRoundScoring(state, match.roundId, rules);
  start(state, match.id);
  assert.equal(canConfigureRound(state, match.roundId), false);
  assert.throws(() => setRoundScoring(state, match.roundId, { ...rules, cap: 25 }), /trước khi vòng bắt đầu/);
  start(state, nextMatch.id);
  assert.deepEqual(nextMatch.scoring, rules);
  confirmMatchSet(state, nextMatch.id, '31-30');
  confirmMatchSet(state, match.id, '21-19');
  confirmMatchSet(state, match.id, '21-18');
  const corrected = prepareResult(state, match.id, 1, '19-21, 20-22').next;
  assert.deepEqual(corrected.rounds[match.roundId - 1].scoring, rules);
  assert.deepEqual(corrected.matches[nextMatch.id - 1].setScores, [[31, 30]]);
  while (state.rounds.at(-1).index === match.roundId && sim(state)) {}
  assert.equal(state.rounds.at(-1).scoring, undefined);
  verify(state);
});
