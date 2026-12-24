import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTournamentStore } from './hooks/useTournamentStore.js';
import { useAthleteWorkflow } from './hooks/useAthleteWorkflow.js';
import { useDrawRevealPending } from './hooks/useDrawRevealPending.js';
import { getMe, logout } from './services/authService.js';
import { LoginPage } from './components/auth/LoginPage.jsx';
import { Header } from './components/layout/Header.jsx';
import { Navigation } from './components/layout/Navigation.jsx';
import { StatusBanner } from './components/layout/StatusBanner.jsx';
import { OperationsPage } from './components/pages/OperationsPage.jsx';
import { OverviewPage } from './components/pages/OverviewPage.jsx';
import { GraphPage } from './components/pages/GraphPage.jsx';
import { CourtsPage } from './components/pages/CourtsPage.jsx';
import { SetupPage } from './components/pages/SetupPage.jsx';
import { AthleteRosterPage, AttendancePage, DrawWorkflowPage } from './components/pages/AthleteWorkflowPages.jsx';
import { PaymentsPage } from './components/pages/PaymentsPage.jsx';
import { ExportPage } from './components/pages/ExportPage.jsx';
import { ResultEditorModal } from './components/modals/ResultEditorModal.jsx';
import { NodeDetailModal } from './components/modals/NodeDetailModal.jsx';
import { DrawLotteryModal } from './components/modals/DrawLotteryModal.jsx';
import { RoundRosterModal } from './components/modals/RoundRosterModal.jsx';
import { DeleteTournamentModal } from './components/modals/DeleteTournamentModal.jsx';
import { LiveViewer } from './components/viewer/LiveViewer.jsx';
import { RoundScoringModal } from './components/modals/RoundScoringModal.jsx';
import { canConfigureRound } from './engine/tournamentEngine.js';
import { EVENT_NAMES } from './engine/constants.js';

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const localConsole = document.documentElement.hasAttribute('data-local-publisher');
  const isViewer =
    document.documentElement.hasAttribute('data-live-viewer') ||
    path === '/viewer' ||
    (path === '/' && !localConsole);

  if (isViewer) {
    return <LiveViewer />;
  }

  return <ProtectedBtcApp />;
}

function ProtectedBtcApp() {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    let active = true;
    getMe()
      .then((u) => {
        if (!active) return;
        setUser(u);
        setAuthChecked(true);
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    setUser(null);
    if (!document.documentElement.hasAttribute('data-local-publisher')) window.location.assign('/');
  };

  if (!authChecked) {
    return (
      <div className="login-shell">
        <div className="login-card" style={{ textAlign: 'center', padding: 36 }}>
          <p style={{ margin: 0, fontWeight: 600 }}>Đang kiểm tra phiên đăng nhập BTC…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage onSuccess={(u) => setUser(u)} />;
  }

  return <OrganizerConsole user={user} onLogout={handleLogout} />;
}

function OrganizerConsole({ user, onLogout }) {
  const [roundScoringModal, setRoundScoringModal] = useState(null);
  const localPublisher = document.documentElement.hasAttribute('data-local-publisher');
  const qaLocal = document.documentElement.hasAttribute('data-qa-local');
  const store = useTournamentStore({ localPublisher, qaLocal });
  const workflow = useAthleteWorkflow(['pool', 'payments'].includes(store.page) ? 'pool' : store.eventId);
  const dirty = useRef(false);
  const courtDirty = useRef(false);
  const x = store.currentState;
  const drawRevealPending = useDrawRevealPending(x);
  const pendingRotation = x?.rotationPending;
  const rotationDraws = useMemo(() => pendingRotation
    ? x.draws.filter(draw => draw.drawId === pendingRotation.drawId) : null, [pendingRotation, x?.draws]);
  const openRoundScoring = roundId => setRoundScoringModal({ roundId, state: x });
  const openStartMatch = id => {
    const roundId = x.matches[id - 1].roundId;
    if (!x.rounds[roundId - 1].scoring && canConfigureRound(x, roundId)) {
      setRoundScoringModal({ roundId, matchId: id, state: x });
      return;
    }
    try {
      store.startMatch(id);
    } catch (error) {
      store.setNotice(error.message);
    }
  };
  const phase = workflow.data?.phase;
  const workflowSteps = {
    athletes: workflow.data?.hasReal || phase === 'CLOSED' ? 'Đang bị khóa'
      : workflow.data?.rosterVersion ? 'Đã hoàn thành' : 'Chưa thực hiện',
    attendance: workflow.data?.hasReal || !workflow.data?.rosterVersion ? 'Đang bị khóa'
      : phase === 'CLOSED' ? 'Đã hoàn thành' : phase === 'OPEN' ? 'Đang thực hiện' : 'Chưa thực hiện',
    draw: workflow.data?.hasReal ? 'Đã hoàn thành' : phase === 'CLOSED' ? 'Chưa thực hiện' : 'Đang bị khóa',
  };
  const allowNavigation = () => {
    if (workflow.action) return false;
    if ((dirty.current || courtDirty.current) && !window.confirm('Có thay đổi chưa lưu. Rời trang và bỏ thay đổi?')) return false;
    dirty.current = false;
    courtDirty.current = false;
    return true;
  };
  const selectPage = page => {
    if (page !== store.page && allowNavigation()) store.setPage(page);
  };
  const selectEvent = event => {
    if (event !== store.eventId && allowNavigation()) store.selectEvent(event);
  };

  const openResultEditor = (matchId, selectedWinner) => {
    store.setResultModal({ matchId, selectedWinner, openedState: x });
  };

  const openNodeDetail = (nodeId, branch) => {
    store.setNodeDetailModal({ nodeId, branch });
  };

  const openLottery = (drawId) => {
    if (!x) return;
    store.setLotteryDraws(x.draws.filter((d) => d.drawId === drawId));
  };

  return (
    <>
      <div className="sticky-chrome">
        <Header
          isViewer={false}
          user={user}
          onLogout={() => { if (allowNavigation()) onLogout(); }}
          state={x}
          onRoundRoster={(idx) => store.setRoundRosterIndex(idx)}
          onOpenRotate={(nodeId) => {
            openNodeDetail(nodeId);
          }}
          onOpenLottery={openLottery}
        />

        <Navigation
          eventId={store.eventId}
          page={store.page}
          onSelectEvent={selectEvent}
          onSelectPage={selectPage}
          workflowSteps={workflowSteps}
        />
      </div>

      <StatusBanner
        isViewer={false}
        eventId={store.eventId}
        mode={store.mode}
        page={store.page}
        qaLocal={qaLocal}
        notice={store.notice}
        liveStatusText={store.liveMessage}
      />

      <main className="app-main">
        {drawRevealPending ? <div id="main" className="workspace">
          <p role="status">Đang công bố bốc thăm · {EVENT_NAMES[store.eventId]}</p>
          <button type="button" onClick={() => store.setLotteryDraws(x.draws.filter(draw =>
            x.drawAnnouncement.ids.includes(draw.drawId)))}>Xem bốc thăm trực tiếp</button>
        </div> : <div id="main" className="workspace">
          {store.page === 'overview' && (
            <OverviewPage
              state={x}
              cfg={store.cfg}
              overviewPlayer={store.overviewPlayer}
              onChangePlayer={store.setOverviewPlayer}
              onGoSetup={() => store.setPage('setup')}
              onOpenRound={(roundIdx) => {
                store.setPage('graph');
                store.setViewRound(roundIdx);
                store.setPickedPlayer(store.overviewPlayer);
                store.setViewMode(store.overviewPlayer === null ? 'detail' : 'player');
              }}
              onOpenDetail={openNodeDetail}
              onResolveRule={store.resolveRule}
              onRoundRoster={(idx) => store.setRoundRosterIndex(idx)}
              onOpenRotate={(nodeId) => {
                openNodeDetail(nodeId);
              }}
            />
          )}

          {store.page === 'setup' && (
            <SetupPage
              key={store.eventId}
              cfg={store.cfg}
              workflow={workflow}
              onCourtDirty={value => { courtDirty.current = value; }}
              onBeforeCourtSave={store.prepareCourtChange}
              onCourtSaved={store.applyCourtChange}
              courtInput={store.courtInput}
              courtStatus={store.courtStatus}
              planPreview={store.planPreview}
              onUpdateConfig={store.updateConfigField}
              onUpdateCourts={store.updateCourtsSettings}
              onPreviewPlan={store.computePlanPreview}
              onGoOverview={() => selectPage('overview')}
              onGoAthletePool={() => selectPage('pool')}
              onGoRoster={() => selectPage('athletes')}
            />
          )}

          {store.page === 'athletes' && <AthleteRosterPage key={store.eventId} workflow={workflow} config={store.cfg}
            onDirty={value => { dirty.current = value; }} onAttendance={() => selectPage('attendance')}
            onPool={() => selectPage('pool')} onPayments={() => selectPage('payments')} />}
          {store.page === 'pool' && <AthleteRosterPage key={`pool-${store.eventId}`} pool workflow={workflow} config={{ ...store.cfg, mode: 'mixed' }}
            sourceEventId={store.eventId} onDirty={value => { dirty.current = value; }} onPool={() => selectPage('athletes')}
            onPayments={() => selectPage('payments')} />}
          {store.page === 'payments' && <PaymentsPage key={store.eventId} workflow={workflow}
            onDirty={value => { dirty.current = value; }} onPool={() => selectPage('pool')} />}
          {store.page === 'attendance' && <AttendancePage key={store.eventId} workflow={workflow} eventId={store.eventId}
            onSelectEvent={selectEvent} onDraw={() => selectPage('draw')} />}
          {store.page === 'draw' && <DrawWorkflowPage key={store.eventId} workflow={workflow} config={store.cfg}
            onRoster={() => selectPage('athletes')} onAttendance={() => selectPage('attendance')}
            onSetup={() => selectPage('setup')} onDraw={store.acceptOfficialDraw} />}

          {store.page === 'export' && (
            <ExportPage
              state={x}
              qaLocal={qaLocal}
              localPublisher={localPublisher}
              liveMessage={store.liveMessage}
              onExportJson={store.exportJson}
              onExportCsv={store.exportCsv}
              onUndo={store.undoLast}
              onImportJson={store.importJsonFile}
              onConnectLiveKey={store.connectLiveKeyFile}
            />
          )}

          {store.page === 'graph' &&
            (x ? (
              <GraphPage
                state={x}
                viewRound={store.viewRound}
                viewMode={store.viewMode}
                pickedPlayer={store.pickedPlayer}
                collapsed={store.collapsed}
                zoom={store.zoom}
                theme={store.theme}
                onSelectRound={store.setViewRound}
                onSelectViewMode={(vm) => {
                  store.setViewMode(vm);
                  if (vm !== 'player') store.setPickedPlayer(null);
                }}
                onSelectPlayer={(pid) => {
                  store.setPickedPlayer(pid);
                  store.setViewMode('player');
                }}
                onZoomChange={store.setZoom}
                onToggleTheme={store.toggleTheme}
                onToggleFold={store.toggleFold}
                onUndo={store.undoLast}
                onGoOverview={() => store.setPage('overview')}
                onOpenDetail={openNodeDetail}
                onOpenLottery={openLottery}
                onWin={openResultEditor}
                onEdit={(id) => openResultEditor(id)}
                onResolveRule={store.resolveRule}
                onOpenRotate={(nodeId) => {
                  openNodeDetail(nodeId);
                }}
              />
            ) : (
              <OperationsPage state={null} onGoSetup={() => store.setPage('setup')} />
            ))}

          {store.page === 'courts' && (
            <CourtsPage
              state={x}
              onGoSetup={() => store.setPage('setup')}
              onStart={openStartMatch}
              onWin={openResultEditor}
              onEdit={(id) => openResultEditor(id)}
              onAdjustScore={store.adjustLiveScore}
              onResolveRule={store.resolveRule}
              onRoundRoster={(idx) => store.setRoundRosterIndex(idx)}
              onOpenRotate={(nodeId) => {
                openNodeDetail(nodeId);
              }}
            />
          )}

          {store.page === 'run' && (
            <OperationsPage
              state={x}
              mode={store.mode}
              eventId={store.eventId}
              onGoSetup={() => store.setPage('setup')}
              onGoCourts={() => store.setPage('courts')}
              onStart={openStartMatch}
              onWin={openResultEditor}
              onEdit={(id) => openResultEditor(id)}
              onConfigureRound={openRoundScoring}
              onConfirmRanking={store.saveLeagueRanking}
              onAdjustScore={store.adjustLiveScore}
              onResolveRule={store.resolveRule}
              onRoundRoster={(idx) => store.setRoundRosterIndex(idx)}
              onOpenRotate={(nodeId) => {
                openNodeDetail(nodeId);
              }}
              onRequestDelete={() => store.setDeleteModalOpen(true)}
            />
          )}
        </div>}
      </main>

      <ResultEditorModal
        state={x}
        modal={drawRevealPending ? null : store.resultModal}
        onClose={() => store.setResultModal(null)}
        onSubmit={store.submitResult}
      />

      <NodeDetailModal
        state={x}
        cfg={store.cfg}
        modal={drawRevealPending ? null : store.nodeDetailModal}
        onClose={() => store.setNodeDetailModal(null)}
        onConfirmRotate={store.confirmRotation}
        announceDraw={store.mode === 'real'}
        onOpenLottery={openLottery}
        onStart={openStartMatch}
        onQuickSave={(matchId, sideIndex, scoreText) =>
          store.submitResult(matchId, sideIndex, scoreText, x, { keepNodeModal: true })
        }
        onEdit={(id) => openResultEditor(id)}
        onAdjustScore={store.adjustLiveScore}
      />

      {roundScoringModal && roundScoringModal.state === x && <RoundScoringModal
        key={roundScoringModal.roundId}
        round={x.rounds[roundScoringModal.roundId - 1]}
        starting={Boolean(roundScoringModal.matchId)}
        onClose={() => setRoundScoringModal(null)}
        onSave={rules => {
          const { matchId, roundId } = roundScoringModal;
          if (matchId) store.startMatch(matchId, rules);
          else store.saveRoundScoring(roundId, rules);
          setRoundScoringModal(null);
        }}
      />}

      <DrawLotteryModal
        state={x}
        draws={rotationDraws ?? store.lotteryDraws}
        eventName={EVENT_NAMES[store.eventId]}
        announcedAt={pendingRotation?.at ?? (x?.drawAnnouncement && x.drawAnnouncement.ids.join(',') === store.lotteryDraws?.map(draw => draw.drawId).join(',')
          && (drawRevealPending || Date.now() - x.drawAnnouncement.at < 120_000) ? x.drawAnnouncement.at : undefined)}
        onClose={pendingRotation ? undefined : () => store.setLotteryDraws(null)}
        onConfirm={pendingRotation ? store.finishRotation : undefined}
      />

      <RoundRosterModal
        state={x}
        announceDraw={store.mode === 'real'}
        roundIndex={drawRevealPending ? null : store.roundRosterIndex}
        onClose={() => store.setRoundRosterIndex(null)}
        onConfirmDraw={(idx, bestOf) => store.confirmRoundDraw(idx, bestOf)}
      />

      <DeleteTournamentModal
        open={store.deleteModalOpen}
        eventId={store.eventId}
        onClose={() => store.setDeleteModalOpen(false)}
        onConfirmDelete={store.deleteRealTournament}
      />
    </>
  );
}
