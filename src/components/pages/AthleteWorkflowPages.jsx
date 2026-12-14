import React, { useEffect, useRef, useState } from 'react';
import { User, UserCheck, UserX } from 'lucide-react';
import { EVENT_NAMES, SKILL_LEVELS } from '../../engine/constants.js';
import { drawEligibility } from '../../worker/athleteWorkflow.js';
import { authFetch } from '../../services/authService.js';
import { parseAthleteText, readAthleteFile } from '../../services/athleteImport.js';
import { exportRosterExcel, printRosterPdf } from '../../services/athleteExport.js';

const statusLabels = { PENDING: 'Chưa điểm danh', PRESENT: 'Đã có mặt', ABSENT: 'Vắng mặt' };
const skillRank = player => SKILL_LEVELS.indexOf(player.level);
const nameCollator = new Intl.Collator('vi', { sensitivity: 'accent' });
const codeCollator = new Intl.Collator('vi', { numeric: true });
const givenName = name => name.trim().split(/\s+/).at(-1);
const compareGivenNames = (a, b, direction) => {
  const left = givenName(a.name);
  const right = givenName(b.name);
  if (!left || !right) return Number(!left) - Number(!right);
  return direction * nameCollator.compare(left, right) || nameCollator.compare(a.name.trim(), b.name.trim());
};
const searchKey = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
const dateTime = value => value ? new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'medium',
}).format(value) : '—';

function legacyArrivals(eventId, roster) {
  try {
    const raw = JSON.parse(localStorage.getItem('badminton.attendance.' + eventId));
    if (!Array.isArray(raw)) return [];
    const occurrences = new Map();
    return roster.filter(player => {
      const key = JSON.stringify([player.name.trim().normalize('NFC').toLocaleLowerCase('vi'), player.gender]);
      const occurrence = (occurrences.get(key) ?? 0) + 1;
      occurrences.set(key, occurrence);
      return occurrence === 1 && roster.filter(other => other.name.trim().normalize('NFC').toLocaleLowerCase('vi')
        === player.name.trim().normalize('NFC').toLocaleLowerCase('vi') && other.gender === player.gender).length === 1
        && player.attendance.status === 'PENDING' && raw.includes(JSON.stringify([key, occurrence]));
    });
  } catch {
    return [];
  }
}
const tier = (players, order) => players.map((player, index) => ({ ...player, index })).sort((a, b) => {
  switch (order) {
    case 'skill-desc': return skillRank(b) - skillRank(a) || codeCollator.compare(a.code || 'ZZ', b.code || 'ZZ');
    case 'skill-asc': return skillRank(a) - skillRank(b);
    case 'name': return a.name.localeCompare(b.name, 'vi');
    case 'name-desc': return b.name.localeCompare(a.name, 'vi');
    case 'given-name': return compareGivenNames(a, b, 1);
    case 'given-name-desc': return compareGivenNames(a, b, -1);
    case 'pending': return Number(b.attendance.status === 'PENDING') - Number(a.attendance.status === 'PENDING');
    case 'recent': return (b.attendance.checkedInAt ?? 0) - (a.attendance.checkedInAt ?? 0);
    default: return 0;
  }
});

function Sort({ order, onChange, attendance = false }) {
  return <label>Sắp xếp VĐV <select value={order} onChange={e => onChange(e.target.value)}>
    <option value="skill-desc">Trình độ cao đến thấp</option>
    <option value="skill-asc">Trình độ thấp đến cao</option>
    <option value="given-name">Tên gọi A–Z</option>
    <option value="given-name-desc">Tên gọi Z–A</option>
    <option value="name">Họ tên A–Z</option>
    {!attendance && <option value="name-desc">Họ tên Z–A</option>}
    <option value="original">Thứ tự đã lưu</option>
    {attendance && <><option value="pending">Ưu tiên chưa điểm danh</option><option value="recent">Check-in gần nhất</option></>}
  </select></label>;
}

function Feedback({ workflow }) {
  return <>
    <p role="status">{workflow.connected ? 'Đã kết nối máy chủ' : 'Chưa kết nối máy chủ · Đang thử đồng bộ'}
      {workflow.action && ' · Đang lưu…'}</p>
    {!workflow.connected && workflow.connectionError && <p role="status">{workflow.connectionError}</p>}
    {workflow.error && <p role="alert" className="workflow-error">{workflow.error}</p>}
  </>;
}

export function AthleteRosterPage({ workflow, config, onDirty, onAttendance, onPool, pool = false, sourceEventId }) {
  const { data, mutate, action, connected } = workflow;
  const [draft, setDraft] = useState(null);
  const [baseVersion, setBaseVersion] = useState(null);
  const [basePoolVersion, setBasePoolVersion] = useState(null);
  const [exportError, setExportError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [order, setOrder] = useState('skill-desc');
  const [query, setQuery] = useState('');
  const [payment, setPayment] = useState('');
  const [paste, setPaste] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  const [importProgress, setImportProgress] = useState(null);
  const [importError, setImportError] = useState('');
  const [importPreview, setImportPreview] = useState('');
  const [metadata, setMetadata] = useState(null);
  const [linkedId, setLinkedId] = useState('');
  const [poolQuery, setPoolQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [focusId, setFocusId] = useState(null);
  const listFile = useRef(null);
  const imageFile = useRef(null);
  const savedRoster = data?.roster ?? [];
  // Rows entered before the first read are additions to the roster loaded from D1.
  const roster = draft === null ? savedRoster : baseVersion === null ? [...savedRoster, ...draft] : draft;
  const locked = data && (data.hasReal || ['DRAWN', 'CLOSED'].includes(data.phase));
  const outdated = draft !== null && baseVersion !== null && (baseVersion !== data?.rosterVersion
    || (!pool && basePoolVersion !== data?.poolRosterVersion));
  const matches = tier(roster, order).filter(player =>
    searchKey(player.name + ' ' + player.code).includes(searchKey(query))
    && (!pool || !payment || (player.paid === true) === (payment === 'paid')));
  const availableLinks = [...new Map((data?.events ?? []).filter(event => pool || event.eventId !== config.mode)
    .flatMap(event => event.roster).map(player => [player.id, player])).values()]
    .filter(player => (pool || player.gender) && !roster.some(row => row.id === player.id)
      && (config.mode === 'mixed' || config.mode === player.gender));
  const poolCandidates = pool ? [] : (data?.poolRoster ?? []).filter(player =>
    player.paid === true && (['nam', 'nữ'].includes(player.gender) && (config.mode === 'mixed' || config.mode === player.gender))
    && !roster.some(row => row.id === player.id));
  const missingGender = (data?.poolRoster ?? []).filter(player => !player.gender).length;
  const legacyRoster = data?.legacyRosters?.[sourceEventId] ?? [];
  const invalid = !roster.length || roster.some(player => !player.name.trim()
    || (player.level && !SKILL_LEVELS.includes(player.level))
    || (player.gender && (config.mode === 'mixed' ? !['nam', 'nữ'].includes(player.gender) : player.gender !== config.mode)))
    || roster.length > 256;
  const levels = SKILL_LEVELS.filter(level => roster.some(player => player.level === level));

  useEffect(() => {
    if (draft === null) return;
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [draft]);

  function edit(next) {
    if (baseVersion === null && data) {
      setBaseVersion(data.rosterVersion);
      setBasePoolVersion(data.poolRosterVersion);
    }
    setDraft(next);
    onDirty(true);
  }
  function newPlayer(name = '', gender = config.mode === 'mixed' ? '' : config.mode, level = '') {
    const id = crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)),
      (byte, index) => (index === 6 ? (byte & 15) | 64 : index === 8 ? (byte & 63) | 128 : byte)
        .toString(16).padStart(2, '0')).join('').replace(/^(........)(....)(....)(....)/, '$1-$2-$3-$4-');
    return { id, code: '', name, gender, level, note: '' };
  }
  function appendImported(rows) {
    if (!rows.length || roster.length + rows.length > 256) {
      setImportError(rows.length ? 'Danh sách tối đa 256 VĐV.' : 'Không tìm thấy họ tên VĐV.');
      return false;
    }
    edit([...roster, ...rows.map(row => newPlayer(...row))]);
    setImportError('');
    return true;
  }

  function appendFromPool(players) {
    if (roster.length + players.length > 256) {
      setImportError('Danh sách nội dung tối đa 256 VĐV.');
      return;
    }
    edit([...roster, ...players]);
    setSelectedIds(new Set());
    setImportError('');
  }

  async function importFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImportBusy(true);
    setImportProgress(null);
    setImportError('');
    setImportPreview('');
    try {
      const rows = await readAthleteFile(file, setImportProgress);
      if (!rows.length) throw new Error('Không tìm thấy họ tên VĐV trong tệp.');
      setImportPreview(rows.map(row => row.join('\t')).join('\n'));
    } catch (error) {
      setImportError(error.message || 'Không đọc được tệp. Hãy thử ảnh rõ hơn hoặc dùng tệp danh sách.');
    } finally {
      setImportBusy(false);
    }
  }
  function update(id, key, value) {
    edit(roster.map(player => player.id === id ? { ...player, [key]: value } : player));
  }
  function discard() {
    setDraft(null);
    setBaseVersion(null);
    setBasePoolVersion(null);
    setMetadata(null);
    onDirty(false);
  }
  async function save(go) {
    if (!connected || !data || outdated || locked || invalid) return;
    const levelEdits = pool ? undefined : roster.filter(player => {
      const profile = data.poolRoster.find(row => row.id === player.id);
      return profile && profile.level !== player.level;
    }).map(({ id, level }) => ({ id, level }));
    const result = await mutate('save', { roster, ...metadata, levelEdits, poolRosterVersion: basePoolVersion });
    if (result) {
      discard();
      if (go) onAttendance();
    }
  }

  async function downloadRoster(format) {
    setExportError('');
    setExporting(true);
    const event = EVENT_NAMES[config.mode];
    const players = tier(savedRoster, order);
    try {
      if (format === 'excel') await exportRosterExcel(event, players);
      else printRosterPdf(event, players, { title: data?.title, date: data?.date });
    } catch (error) {
      setExportError(error.message || 'Không thể xuất danh sách VĐV.');
    } finally {
      setExporting(false);
    }
  }

  return <section id="athlete-roster" className="athlete-workflow">
    <h2>{pool ? 'Danh sách VĐV chung' : 'Quản lý VĐV · ' + EVENT_NAMES[config.mode]}</h2>
    {pool ? <p>Tích Đã chuyển khoản sau khi đối soát và bấm Lưu danh sách VĐV để mở đăng ký nội dung.</p>
      : <p>Chỉ VĐV đã xác nhận chuyển khoản và có giới tính phù hợp mới được thêm. Khi lưu trình độ, hồ sơ chung cũng được cập nhật.</p>}
    <button type="button" onClick={onPool}>{pool ? 'Quay lại danh sách nội dung' : 'Mở danh sách VĐV chung'}</button>
    <Feedback workflow={workflow} />
    {!connected && <p>{pool ? 'Có thể nhập trước. ' : ''}Cần kết nối D1 để lưu danh sách.</p>}
    <p>{draft ? 'Có thay đổi chưa lưu' : data?.rosterVersion ? 'Đã lưu vào D1' : 'Chưa có danh sách chính thức'}</p>
    {locked && data && <p>Danh sách đã khóa. {data.phase === 'CLOSED' && 'Mở lại điểm danh để chỉnh sửa.'}</p>}
    {outdated && <p role="alert">Danh sách chính thức đã thay đổi trên thiết bị khác. Hủy bản sửa này để tải danh sách mới.</p>}
    <p>{roster.length} VĐV {SKILL_LEVELS.map(level => `· ${level}: ${roster.filter(player => player.level === level).length}`).join(' ')}</p>
    {levels.length > 0 && <p>Cao nhất {levels.at(-1)} · Thấp nhất {levels[0]}</p>}
    <div className="workflow-tools">
      <label>Tìm VĐV <input value={query} onChange={e => setQuery(e.target.value)} /></label>
      {pool && <label>Chuyển khoản <select value={payment} onChange={e => setPayment(e.target.value)}>
        <option value="">Tất cả</option>
        <option value="paid">Đã chuyển khoản ({roster.filter(player => player.paid === true).length})</option>
        <option value="unpaid">Chưa chuyển khoản ({roster.filter(player => player.paid !== true).length})</option>
      </select></label>}
      <Sort order={order} onChange={setOrder} />
      <button type="button" aria-pressed={order === 'given-name'} onClick={() => setOrder('given-name')}>Xếp theo tên A–Z</button>
      <button onClick={() => setOrder('skill-desc')}>Tự động sắp xếp theo trình độ</button>
      {!pool && <>
        <button type="button" disabled={!savedRoster.length || exporting} onClick={() => downloadRoster('excel')}>Tải Excel</button>
        <button type="button" disabled={!savedRoster.length || exporting} onClick={() => downloadRoster('pdf')}>In / Lưu PDF</button>
      </>}
    </div>
    {exportError && <p role="alert">{exportError}</p>}
    {!pool && draft && savedRoster.length > 0 && <p>Tệp xuất dùng danh sách đã lưu.</p>}
    <fieldset disabled={Boolean(locked) || !!action}>
      {!pool && <div className="workflow-tools">
        <label>Tên giải <input maxLength={120} value={metadata?.title ?? data?.title ?? ''} onChange={e => {
          setMetadata({ ...metadata, title: e.target.value }); edit(roster);
        }} /></label>
        <label>Ngày tổ chức <input type="date" value={metadata?.date ?? data?.date ?? ''} onChange={e => {
          setMetadata({ ...metadata, date: e.target.value }); edit(roster);
        }} /></label>
      </div>}
      {!pool && data && !data.poolRoster?.length &&
        <p>Chưa có VĐV chung. Mở Danh sách VĐV chung để nhập, chọn giới tính và lưu trước.</p>}
      {!pool && missingGender > 0 &&
        <p>{missingGender} VĐV chung chưa chọn giới tính. Bổ sung và lưu hồ sơ để có thể đăng ký.</p>}
      {!pool && Boolean(data?.poolRoster?.length) && <details open>
        <summary>Chọn từ danh sách VĐV chung ({poolCandidates.length} có thể thêm)</summary>
        <div className="workflow-tools">
          <label>Tìm trong danh sách chung <input value={poolQuery} onChange={e => setPoolQuery(e.target.value)} /></label>
          {(['nam', 'nữ']).filter(gender => config.mode === 'mixed' || config.mode === gender).map(gender => {
            const players = poolCandidates.filter(player => player.gender === gender);
            return <button type="button" key={gender} disabled={!players.length}
              onClick={() => appendFromPool(players)}>Thêm toàn bộ {gender} ({players.length})</button>;
          })}
          <button type="button" disabled={!poolCandidates.some(player => selectedIds.has(player.id))}
            onClick={() => appendFromPool(poolCandidates.filter(player => selectedIds.has(player.id)))}>Thêm VĐV đã chọn</button>
        </div>
        <div className="workflow-pool-choices">
          {tier(poolCandidates, 'given-name').filter(player => searchKey(player.name + ' ' + player.code).includes(searchKey(poolQuery)))
            .map(player => <label key={player.id}>
              <input type="checkbox" checked={selectedIds.has(player.id)}
                onChange={event => setSelectedIds(current => {
                  const next = new Set(current);
                  if (event.target.checked) next.add(player.id);
                  else next.delete(player.id);
                  return next;
                })} /> {player.name} · {player.code} · {player.gender || 'Chưa rõ giới tính'} · {player.level || 'Chưa có trình độ'}
            </label>)}
        </div>
      </details>}
      {pool && <><div className="workflow-tools">
        <button type="button" onClick={() => {
          const player = newPlayer();
          setQuery('');
          setFocusId(player.id);
          edit([...roster, player]);
        }}>Thêm VĐV thủ công</button>
        <button onClick={() => edit([...roster, ...Array.from({ length: 5 }, () => newPlayer())])}>Thêm 5 dòng</button>
        {legacyRoster.length > 0 && <button onClick={() =>
          appendImported(legacyRoster.filter(row => row?.[0]?.trim()).map(([name, gender = '', level = '']) => [name, gender, level]))}>
          Nhập bản nháp cũ · {EVENT_NAMES[sourceEventId]}
        </button>}
      </div>
      {availableLinks.length > 0 && <div className="workflow-tools">
        <label>VĐV đã có trong {pool ? 'các nội dung' : 'nội dung khác'} <select value={linkedId} onChange={e => setLinkedId(e.target.value)}>
          <option value="">Chọn VĐV</option>
          {availableLinks.map(player => <option key={player.id} value={player.id}>{player.name} · {player.code}</option>)}
        </select></label>
        <button disabled={!linkedId} onClick={() => {
          const player = availableLinks.find(row => row.id === linkedId);
          if (player) edit([...roster, player]);
          setLinkedId('');
        }}>{pool ? 'Thêm vào danh sách chung' : 'Thêm đăng ký'}</button>
      </div>}
      <div className="workflow-tools">
        <button type="button" disabled={importBusy} onClick={() => listFile.current.click()}>Chọn tập tin danh sách</button>
        <input hidden type="file" ref={listFile} accept=".xlsx,.csv,.tsv,.txt" onChange={importFile} />
        <button type="button" disabled={importBusy} onClick={() => imageFile.current.click()}>Chọn ảnh danh sách</button>
        <input hidden type="file" ref={imageFile} accept=".png,.jpg,.jpeg,.webp,.bmp" onChange={importFile} />
      </div>
      {importBusy && <p role="status">Đang đọc tệp{importProgress === null ? '…' : ` · OCR ${importProgress}%`}</p>}
      {importPreview && <div className="workflow-tools">
        <label>Danh sách đọc được · Kiểm tra và chỉnh sửa trước khi thêm
          <textarea rows={6} value={importPreview} onChange={event => setImportPreview(event.target.value)} />
        </label>
        <button onClick={() => {
          try {
            if (appendImported(parseAthleteText(importPreview, '\t'))) setImportPreview('');
          } catch (error) { setImportError(error.message); }
        }}>Thêm vào danh sách</button>
        <button onClick={() => setImportPreview('')}>Hủy nhập tệp</button>
      </div>}
      <details><summary>Dán danh sách từ Excel</summary>
        <label>Họ tên, giới tính, trình độ (cột phân cách bằng tab)
          <textarea value={paste} onChange={e => setPaste(e.target.value)} />
        </label>
        <button disabled={!paste.trim()} onClick={() => {
          try {
            if (appendImported(parseAthleteText(paste, '\t'))) setPaste('');
          } catch (error) { setImportError(error.message); }
        }}>Thêm các dòng đã dán</button>
      </details></>}
      {importError && <p role="alert">{importError}</p>}
      <div className="workflow-roster">
        {matches.map((player, index) => {
          const duplicate = roster.some(row => row.id !== player.id && row.name.trim() &&
            row.name.trim().toLocaleLowerCase('vi') === player.name.trim().toLocaleLowerCase('vi'));
          return <div className="workflow-row" key={player.id}>
            <span>{index + 1}{!pool && config.format === 'fixed' && config.pairing === 'registered'
              && <small> · Cặp {Math.floor(player.index / 2) + 1}</small>}</span>
            <label>Mã VĐV <input value={player.code} placeholder="Cấp khi lưu" readOnly /></label>
            <div className="workflow-name">
              <label>Họ tên <input autoFocus={player.id === focusId} value={player.name} readOnly={!pool && data?.poolRoster?.some(row => row.id === player.id)}
                onChange={e => update(player.id, 'name', e.target.value)} />
                {duplicate && <small>Trùng tên</small>}</label>
              {pool && <label className="workflow-payment">
                <input type="checkbox" checked={player.paid === true} onChange={e => update(player.id, 'paid', e.target.checked)} />
                Đã chuyển khoản
              </label>}
            </div>
            <label>Giới tính <select value={player.gender} disabled={!pool && data?.poolRoster?.some(row => row.id === player.id)}
              onChange={e => update(player.id, 'gender', e.target.value)}>
              <option value="">Để trống</option>
              {config.mode !== 'nữ' && <option value="nam">Nam</option>}
              {config.mode !== 'nam' && <option value="nữ">Nữ</option>}
              {player.gender && config.mode !== 'mixed' && player.gender !== config.mode
                && <option value={player.gender}>Không phù hợp nội dung</option>}
            </select></label>
            <label>Trình độ <select value={player.level} onChange={e => update(player.id, 'level', e.target.value)}>
              <option value="">Để trống</option>{SKILL_LEVELS.map(level => <option key={level}>{level}</option>)}
            </select></label>
            <label>Ghi chú <input value={player.note} onChange={e => update(player.id, 'note', e.target.value)} /></label>
            <button aria-label={`Xóa VĐV ${player.name || index + 1}`} onClick={() => edit(roster.filter(row => row.id !== player.id))}>Xóa</button>
          </div>;
        })}
      </div>
      {draft && invalid && <p>Kiểm tra họ tên, giới tính đã nhập và giới hạn 256 VĐV.</p>}
      {!pool && <p>Có thể bổ sung trình độ cho VĐV có mặt trước khi bốc thăm.</p>}
      <div className="workflow-tools">
        <button disabled={!draft || !connected || invalid || outdated} onClick={() => save(false)}>Lưu danh sách VĐV</button>
        {!pool && <button className="btn-primary" disabled={!draft || !connected || invalid || outdated} onClick={() => save(true)}>Lưu và chuyển sang điểm danh</button>}
        {draft && <button onClick={discard}>Hủy thay đổi chưa lưu</button>}
      </div>
    </fieldset>
  </section>;
}

export function AttendancePage({ workflow, eventId, onSelectEvent, onDraw }) {
  const { data, mutate, action, connected } = workflow;
  const [clock, setClock] = useState(Date.now);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [skill, setSkill] = useState('');
  const [order, setOrder] = useState('pending');
  const [layout, setLayout] = useState('cards');
  const [all, setAll] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [confirmedVersion, setConfirmedVersion] = useState(null);
  const [history, setHistory] = useState(null);
  const [historyError, setHistoryError] = useState('');
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const official = data?.roster ?? [];
  const roster = all ? [...new Map((data?.events ?? []).flatMap(event => event.roster).map(player => [player.id, player])).values()] : official;
  const waiting = official.filter(player => player.attendance.status === 'PENDING');
  const present = roster.filter(player => player.attendance.status === 'PRESENT');
  const absent = roster.filter(player => player.attendance.status === 'ABSENT');
  const visible = tier(roster, order).filter(player =>
    (!status || status === player.attendance.status) && (!skill || skill === player.level) &&
    searchKey(`${player.name} ${player.code} ${player.index + 1}`).includes(searchKey(query)));
  const editable = connected && data?.phase === 'OPEN' && !data.hasReal && !all;
  const percentage = count => roster.length ? Math.round(count * 100 / roster.length) : 0;
  const progress = percentage(present.length + absent.length);
  const names = players => players.map(player => player.name).join(', ') || '—';
  const carried = editable ? legacyArrivals(eventId, official) : [];
  const ask = operation => { setConfirm(operation); setConfirmedVersion(data.version); };

  function buttons(player) {
    if (!editable) return null;
    return player.attendance.status === 'PENDING' ? <div className="workflow-actions">
      <button className="btn-primary" disabled={!!action} onClick={() => mutate('attendance', { id: player.id, status: 'PRESENT' })}>Xác nhận có mặt</button>
      <button disabled={!!action} onClick={() => mutate('attendance', { id: player.id, status: 'ABSENT' })}>Xác nhận vắng mặt</button>
    </div> : <button disabled={!!action} onClick={() => mutate('attendance', { id: player.id, status: 'PENDING' })}>Hoàn tác</button>;
  }

  async function loadHistory() {
    setHistoryError('');
    try {
      const res = await authFetch(`/api/btc/athlete-workflow/${encodeURIComponent(eventId)}/audit`);
      if (!res.ok) throw new Error();
      setHistory((await res.json()).history);
    } catch {
      setHistoryError('Không thể tải lịch sử điểm danh.');
    }
  }

  return <section className="athlete-workflow">
    <header className="workflow-header">
      <UserCheck size={26} />
      <div><strong>VQ BADMINTON</strong><h2>Trung tâm điểm danh VĐV</h2>
        {data?.title && <p>{data.title}{data.date && ' · ' + data.date.split('-').reverse().join('/')}</p>}
        <p>{EVENT_NAMES[eventId]} · {dateTime(clock)} · {data?.phase === 'OPEN' ? 'Đang mở' : data?.phase === 'NEW' ? 'Chưa mở' : 'Đã khóa'}</p></div>
    </header>
    <Feedback workflow={workflow} />
    {!data?.rosterVersion && <p>Bạn cần lưu danh sách VĐV vào hệ thống trước khi thực hiện điểm danh.</p>}
    {data?.hasReal && <p>Kết quả bốc thăm đã được lưu. Phiên điểm danh đã khóa.</p>}
    {data?.rosterVersion > 0 && <p>Danh sách D1 · Phiên bản {data.rosterVersion}</p>}
    {data?.phase === 'NEW' && data.rosterVersion > 0 && !data.hasReal &&
      <button className="btn-primary" disabled={!connected || !!action} onClick={() => mutate('open')}>Mở điểm danh</button>}
    {data?.snapshot && <p>Chốt lúc {dateTime(data.snapshot.at)} · {data.snapshot.by}</p>}
    <div className="workflow-tools">
      <label>Nội dung <select value={all ? 'all' : eventId} onChange={e => {
        setAll(e.target.value === 'all');
        if (e.target.value !== 'all' && e.target.value !== eventId) onSelectEvent(e.target.value);
      }}>
        <option value="all">Tất cả VĐV</option>
        {Object.entries(EVENT_NAMES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select></label>
      {all && <p>Chọn một nội dung để thao tác.</p>}
    </div>
    {all && <ul>{data?.events?.map(event => <li key={event.eventId}>
      {EVENT_NAMES[event.eventId]} · {event.roster.length} đăng ký · {event.roster.filter(p => p.attendance.status === 'PRESENT').length} có mặt
      · {event.roster.filter(p => p.attendance.status === 'PENDING').length} chưa điểm danh
      · {event.roster.filter(p => p.attendance.status === 'ABSENT').length} vắng · {event.snapshot ? 'Đã chốt' : 'Chưa chốt'}
    </li>)}</ul>}
    <div className="workflow-stats">
      {[
        ['Đăng ký', roster.length], ['Có mặt', present.length], ['Chưa điểm danh', roster.length - present.length - absent.length],
        ['Vắng mặt', absent.length], ['Trong danh sách đã chốt', all ? new Set(data?.events?.flatMap(event =>
          event.snapshot?.present.map(player => player.id) ?? [])).size : data?.snapshot?.present.length ?? 0],
        ['Tỷ lệ có mặt', percentage(present.length) + '%'],
      ].map(([label, value]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}
    </div>
    <label className="workflow-progress">Tiến độ xử lý {progress}% <progress value={progress} max="100" /></label>
    <div className="workflow-tools workflow-filters">
      <label>Tên, mã hoặc STT <input value={query} onChange={e => setQuery(e.target.value)} /></label>
      <label>Trạng thái <select value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">Tất cả</option>{Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label>Trình độ <select value={skill} onChange={e => setSkill(e.target.value)}>
        <option value="">Tất cả</option>{SKILL_LEVELS.map(level => <option key={level}>{level}</option>)}
      </select></label>
      <Sort order={order} onChange={setOrder} attendance />
      <button aria-pressed={layout === 'cards'} onClick={() => setLayout('cards')}>Dạng thẻ</button>
      <button aria-pressed={layout === 'list'} onClick={() => setLayout('list')}>Dạng danh sách</button>
    </div>
    <div className={layout === 'cards' ? 'workflow-cards' : 'workflow-list'}>
      {visible.map(player => {
        const Icon = player.attendance.status === 'PRESENT' ? UserCheck : player.attendance.status === 'ABSENT' ? UserX : User;
        const registrations = data?.events?.filter(event => event.roster.some(row => row.id === player.id))
          .map(event => EVENT_NAMES[event.eventId]).join(', ') || EVENT_NAMES[eventId];
        return <article className={`workflow-player ${player.attendance.status.toLowerCase()}`} key={player.id}>
          <div><Icon size={19} /> <small>{player.index + 1} · {player.code}</small><h3>{player.name}</h3></div>
          <p>{player.level} · {registrations}</p>
          <p className="workflow-status">{statusLabels[player.attendance.status]}</p>
          {player.attendance.checkedInAt && <time>{dateTime(player.attendance.checkedInAt)}</time>}
          {player.attendance.note && <p>{player.attendance.note}</p>}
          {buttons(player)}
        </article>;
      })}
    </div>
    {!visible.length && roster.length > 0 && <p>Không tìm thấy VĐV phù hợp.</p>}
    <div className="workflow-tools">
      {editable && <>
        {carried.length > 0 && <button disabled={!!action} onClick={() => ask('importAttendance')}>Rà soát điểm danh cũ trên trình duyệt</button>}
        <button disabled={!!action || !waiting.length} onClick={() => ask('absentAll')}>Xác nhận toàn bộ VĐV chưa điểm danh là vắng mặt</button>
        <button className="btn-primary" disabled={!!action || !!waiting.length} onClick={() => ask('close')}>Hoàn tất và chốt điểm danh</button>
      </>}
      {!all && data?.phase === 'CLOSED' && <>
        <button disabled={!connected || !!action || data.hasReal} onClick={() => ask('reopen')}>Mở lại điểm danh</button>
        <button onClick={onDraw}>Kiểm tra điều kiện bốc thăm</button>
      </>}
      <button onClick={loadHistory}>Xem lịch sử</button>
    </div>
    {historyError && <p role="alert">{historyError}</p>}
    {history && <details open><summary>Lịch sử thao tác gần nhất</summary>
      <ul>{history.map(row => <li key={row.version}>{dateTime(row.updated_at)} · {row.updated_by} · {row.operation.action}
        {row.operation.changes?.map(change => <div key={change.id}>
          {official.find(player => player.id === change.id)?.name ?? change.id} · {statusLabels[change.before.status]} → {statusLabels[change.after.status]}
        </div>)}</li>)}</ul></details>}
    {confirm && <dialog open className="workflow-confirm" aria-label="Xác nhận thao tác">
      {confirmedVersion !== data?.version && <p role="alert">Dữ liệu đã đổi. Hủy và mở lại bước xác nhận.</p>}
      {confirm === 'importAttendance' && <p>Ghi nhận có mặt cho {carried.length} VĐV khớp duy nhất và còn chờ điểm danh: {names(carried)}.</p>}
      {confirm === 'absentAll' && <p>{waiting.length} VĐV sẽ được xác nhận vắng mặt. {names(waiting)}</p>}
      {confirm === 'close' && <><p>{official.length} đăng ký · {present.length} có mặt · {absent.length} vắng mặt</p>
        <p>Đủ điều kiện theo điểm danh: {names(present)}</p><p>Không tham gia: {names(absent)}</p></>}
      {confirm === 'reopen' && <p>Mở lại sẽ hủy hiệu lực danh sách đã chốt. BTC cần chốt lại trước khi bốc thăm.</p>}
      <button disabled={!!action} onClick={() => setConfirm('')}>Hủy</button>
      <button className="btn-primary" disabled={!!action || !connected || confirmedVersion !== data?.version || (!editable && confirm !== 'reopen')}
        onClick={async () => { if (await mutate(confirm, { ids: carried.map(player => player.id) })) setConfirm(''); }}>Xác nhận</button>
    </dialog>}
  </section>;
}

export function DrawWorkflowPage({ workflow, config, onRoster, onAttendance, onSetup, onDraw }) {
  const { data, connected, action, mutate } = workflow;
  const [approved, setApproved] = useState(false);
  const result = data ? drawEligibility(data, config) : null;
  const labels = {
    saved: 'Danh sách VĐV đã lưu', resolved: 'Đã xử lý toàn bộ điểm danh', closed: 'Đã chốt điểm danh',
    count: 'Số lượng VĐV hợp lệ', levels: 'Trình độ hợp lệ', gender: 'Điều kiện nội dung thi đấu hợp lệ',
    courts: 'Sân không trùng nội dung khác',
  };
  return <section className="athlete-workflow">
    <h2>Bốc thăm · {EVENT_NAMES[config.mode]}</h2>
    <Feedback workflow={workflow} />
    <ul className="workflow-checks">{Object.entries(labels).map(([key, label]) => <li key={key}
      className={result?.checks[key] ? 'met' : result?.error && ['count', 'levels', 'gender'].includes(key) ? 'invalid' : 'waiting'}>
      {result?.checks[key] ? '✓ ' : '○ '}{label}</li>)}
      <li>{result?.ready ? '✓ ' : '○ '}Sẵn sàng bốc thăm</li>
    </ul>
    {data?.hasReal && <p>Nội dung đã có kết quả. Dùng trang vận hành để tiếp tục giải.</p>}
    {result?.error && <p role="alert">{result.error}</p>}
    {data?.snapshot && <details><summary>Xem {data.snapshot.present.length} VĐV đủ điều kiện theo điểm danh</summary>
      <ol>{data.snapshot.present.map(player => <li key={player.id}>{player.name} · {player.level}</li>)}</ol>
    </details>}
    {result?.ready && <>
      <p>{result.cfg.n} đội · {result.cfg.format === 'fixed' ? 'Cặp cố định' : 'Đảo cặp'} · {result.cfg.courtIds
        ? `Sân ${result.cfg.courtIds.join(', ')}` : `${result.cfg.courts} sân`}</p>
      <label><input type="checkbox" checked={approved} onChange={e => setApproved(e.target.checked)} />
        Xác nhận cấu hình, danh sách và phương án sơ loại hoặc suất miễn nếu có.</label>
    </>}
    <div className="workflow-tools">
      <button onClick={onRoster}>Quản lý VĐV</button>
      <button onClick={onAttendance}>Điểm danh VĐV</button>
      <button onClick={onSetup}>Thiết lập sân</button>
      <button className="btn-primary" disabled={!result?.ready || !approved || !connected || !!action}
        onClick={async () => {
          const response = await mutate('draw', { settings: config, approved });
          if (response?.drawRecord) await onDraw(response.drawRecord);
        }}>Bốc thăm và công bố</button>
    </div>
  </section>;
}
