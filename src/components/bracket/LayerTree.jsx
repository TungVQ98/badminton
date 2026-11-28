import React, { useLayoutEffect, useRef } from 'react';
import { team } from '../../engine/tournamentEngine.js';
import { nodeTitle } from '../../utils/formatters.js';
import { drawLayerTreeLines } from '../../utils/svgConnectors.js';
import { DisplayTeam, DrawBlock, FullMatch } from './BracketHelpers.jsx';
import { TeamBadge } from '../common/TeamBadge.jsx';

export function LayerTree({
  state,
  round,
  viewMode,
  pickedPlayer,
  collapsed,
  isViewer = false,
  onToggleFold,
  onOpenLottery,
  onWin,
  onEdit,
}) {
  const treeRef = useRef(null);
  const svgRef = useRef(null);

  useLayoutEffect(() => {
    const draw = () =>
      drawLayerTreeLines(treeRef.current, svgRef.current, round, state, pickedPlayer, (id) => team(state, id).players);
    draw();
    const ro = new ResizeObserver(draw);
    if (treeRef.current) ro.observe(treeRef.current);
    return () => ro.disconnect();
  }, [round, state, pickedPlayer, collapsed, viewMode]);

  const layers = [...new Set(round.nodes.map((n) => n.layerIndex))];
  const simple = viewMode === 'overview';
  const tv = viewMode === 'tv';

  const renderTerminalList = (items, yes) =>
    items.map((t) => (
      <article key={t.id} className={`v-terminal ${yes ? 'v-qualified' : 'v-eliminated'}`} data-terminal={t.id}>
        <DisplayTeam state={state} teamId={t.id} isViewer={isViewer} pickedPlayer={pickedPlayer} />
        <small>
          {yes
            ? `✓ ĐÃ KHÓA VÉ · CHỜ ${state.plan.rounds[round.index]?.kind === 'medal' ? 'TRANH GIẢI' : `VÒNG ${round.index + 1}`} · KHÔNG CẦN THI ĐẤU THÊM`
            : '× BỊ LOẠI'}{' '}
          · Lượt {t.layer}
        </small>
      </article>
    ));

  return (
    <div ref={treeRef} style={{ position: 'relative' }}>
      <svg ref={svgRef} id="v-wire" aria-hidden="true" />
      {layers.map((l) => {
        const nodes = round.nodes.filter((n) => n.layerIndex === l);
        const count = nodes.reduce((a, n) => a + n.expectedTeamCount, 0);
        const done = nodes.reduce((a, n) => a + n.matchIds.filter((i) => state.matches[i - 1].winner !== null).length, 0);
        const q = round.Q.filter((t) => t.layer === l);
        const z = round.X.filter((t) => t.layer === l);
        const closed = collapsed.has(`${round.index}:${l}`);
        const act = round.plan.kind.startsWith('knockout')
          ? l === 1 && round.plan.opening
            ? 'XẾP NHÁNH'
            : 'GIỮ CẶP'
          : l === 1
            ? round.plan.kind === 'medal'
              ? 'BỐC THĂM LẦN CUỐI'
              : 'BỐC THĂM'
            : nodes.some((n) => n.drawRequired)
              ? 'ĐẢO NGƯỜI'
              : 'GIỮ CẶP';

        const groupW = nodes.some((n) => n.expectedTeamCount >= 8) ? (nodes.length === 1 ? 1050 : 520) : 350;

        return (
          <section key={l} className="v-layer" data-layer={l}>
            <header className="v-heading">
              <h3>
                Lượt {l} — {count} đội — {count / 2} trận — {act}
              </h3>
              <b>
                {done}/{count / 2} đã xong
              </b>
              {done === count / 2 && (
                <button type="button" className="btn-sm" onClick={() => onToggleFold(round.index, l)}>
                  {closed ? 'Mở lượt' : 'Thu gọn'}
                </button>
              )}
            </header>

            <div className="v-layer-cols">
              <aside aria-label="Đội khóa vé">{renderTerminalList(q, true)}</aside>
              <div className="v-groups" style={{ '--groups': nodes.length, '--group-w': `${groupW}px` }}>
                {nodes.map((n) => {
                  const d = state.draws.find((dr) => dr.nodeId === n.nodeId);
                  const keep = n.layerIndex > 1 && !n.drawRequired;
                  const doneCount = n.matchIds.filter((i) => state.matches[i - 1].winner !== null).length;

                  return (
                    <section
                      key={n.nodeId}
                      className={`v-node ${n.nodeStatus === 'PENDING' ? 'pending' : ''} ${n.expectedTeamCount >= 8 ? 'v-wide' : ''}`}
                      data-node={n.nodeId}
                    >
                      <h4>{nodeTitle(n, round.nodes)}</h4>
                      <small>
                        {n.expectedTeamCount} đội · {doneCount}/{n.expectedTeamCount / 2} trận
                      </small>
                      {keep && <strong className="v-keep">GIỮ NGUYÊN ĐỒNG ĐỘI – TRẬN THỨ 2/2</strong>}
                      {!closed && !simple && (
                        <>
                          {d && !tv && (
                            <DrawBlock state={state} draw={d} isViewer={isViewer} pickedPlayer={pickedPlayer} onOpenLottery={onOpenLottery} />
                          )}
                          {round.byes.length > 0 && n.layerIndex === 1 && (
                            <p>
                              Đi thẳng:{' '}
                              {round.byes.map((tid, idx) => (
                                <React.Fragment key={tid}>
                                  {idx > 0 && ', '}
                                  <TeamBadge state={state} teamId={tid} />
                                </React.Fragment>
                              ))}
                            </p>
                          )}
                          {n.matchIds.length > 0 ? (
                            <div className="v-matches">
                              {n.matchIds.map((mid) => (
                                <FullMatch
                                  key={mid}
                                  state={state}
                                  match={state.matches[mid - 1]}
                                  round={round}
                                  node={n}
                                  isViewer={isViewer}
                                  viewMode={viewMode}
                                  pickedPlayer={pickedPlayer}
                                  onWin={onWin}
                                  onEdit={onEdit}
                                />
                              ))}
                            </div>
                          ) : (
                            <p>Chờ kết quả từ nhánh nguồn.</p>
                          )}
                        </>
                      )}
                    </section>
                  );
                })}
              </div>
              <aside aria-label="Đội bị loại">{renderTerminalList(z, false)}</aside>
            </div>
            <div className="v-gutter" data-gutter={l} />
          </section>
        );
      })}
    </div>
  );
}
