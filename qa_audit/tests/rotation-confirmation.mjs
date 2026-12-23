import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONFIG } from '../../src/engine/constants.js';
import {
  create, finishRotationDraw, pending, sample, sim, start, startRotationDraw, verify, waitingRotations,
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
  startRotationDraw(state, node.nodeId, at);
  const draw = state.draws.at(-1);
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
