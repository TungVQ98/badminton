import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONFIG } from '../../src/engine/constants.js';
import {
  cp, create, drawRound, finishRotationDraw, pending, rotate, sample, sim, start, startRotationDraw, verify, waitingRotations,
} from '../../src/engine/tournamentEngine.js';
import { buildLiveSnapshot } from '../../src/services/liveSyncService.js';

test('rotation is locked after one draw and its matches wait for confirmation', () => {
  const cfg = { ...DEFAULT_CONFIG, mode: 'nam', n: 16 };
  const state = create(cfg, sample(cfg));
  state.manualRotation = true;
  while (!waitingRotations(state).length && sim(state));
  const node = waitingRotations(state)[0];
  assert.ok(node);

  const at = 1000;
  const replay = cp(state);
  startRotationDraw(state, node.nodeId, at, 12345);
  const draw = state.draws.at(-1);
  const saved = state.resultLog.at(-1);
  assert.equal(saved.drawSeed, 12345);
  rotate(replay, saved.rotation, 0, undefined, saved.drawSeed);
  assert.deepEqual(replay.teams, state.teams);
  const pairings = draw.newIds.map(id => state.teams[id - 1].players);
  assert.equal(draw.kind, 'ROTATE');
  assert.throws(() => startRotationDraw(state, node.nodeId, at + 1), /đang quay/);
  const match = pending(state).find(item => item.nodeId === node.nodeId);
  assert.throws(() => start(state, match.id), /Hãy chốt kết quả/);
  assert.throws(() => finishRotationDraw(state, draw.drawId, at + 1), /Chờ quay xong/);

  const publicState = buildLiveSnapshot(state);
  const publicNode = publicState.rounds[node.roundId - 1].nodes.find(item => item.nodeId === node.nodeId);
  assert.equal(publicState.matches[match.id - 1].awaitingRotation, true);
  assert.deepEqual(publicNode.matchIds, []);
  assert.deepEqual(publicState.drawAnnouncement.ids, [draw.drawId]);

  finishRotationDraw(state, draw.drawId, at + 60_000);
  assert.deepEqual(draw.newIds.map(id => state.teams[id - 1].players), pairings);
  assert.equal(buildLiveSnapshot(state).matches[match.id - 1].awaitingRotation, undefined);
  assert.throws(() => startRotationDraw(state, node.nodeId), /chưa sẵn sàng|đã đảo/);
  assert.equal(verify(state), true);
});

test('a later round records its seed and reproduces its pairings from the log', () => {
  const cfg = { ...DEFAULT_CONFIG, mode: 'nam', n: 8 };
  const state = create(cfg, sample(cfg));
  state.manualMedalDraw = true;
  while (sim(state));
  const round = state.rounds.find(round => round.awaitingDraw);
  assert.ok(round);
  const replay = cp(state);
  drawRound(state, round.index, null, 54321);
  const saved = state.resultLog.at(-1);
  assert.equal(saved.drawSeed, 54321);
  drawRound(replay, saved.roundDraw, saved.bestOf ?? null, saved.drawSeed);
  assert.deepEqual(replay.teams, state.teams);
  assert.equal(verify(state), true);
});
