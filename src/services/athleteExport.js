const columns = [
  ['STT', 7], ['Mã VĐV', 18], ['Họ tên', 34],
  ['Giới tính', 12], ['Trình độ', 14], ['Ghi chú', 42],
];

function rosterRows(players) {
  return players.map((player, index) => [
    index + 1, player.code, player.name,
    { nam: 'Nam', 'nữ': 'Nữ' }[player.gender] ?? '',
    player.level ?? '', player.note ?? '',
  ]);
}

export async function exportRosterExcel(event, players) {
  const { default: writeExcel } = await import('write-excel-file');
  await writeExcel([
    columns.map(([value]) => ({ value, fontWeight: 'bold' })),
    ...rosterRows(players).map(row => row.map(value => ({ value, wrap: true }))),
  ], {
    columns: columns.map(([, width]) => ({ width })),
    sheet: event,
    fileName: `Danh sách VĐV - ${event}.xlsx`,
  });
}

export function printRosterPdf(event, players, { title, date } = {}) {
  const preview = window.open('', '_blank');
  if (!preview) throw new Error('Hãy cho phép mở cửa sổ để lưu PDF.');
  preview.opener = null;
  const doc = preview.document;
  doc.documentElement.lang = 'vi';
  doc.title = `VQ Badminton - Danh sách VĐV - ${event}`;
  const style = doc.createElement('style');
  style.textContent = `
    @page {
      size: A4;
      margin: 14mm 14mm 17mm;
      @bottom-left { content: "VQ BADMINTON"; font: bold 8pt Arial, sans-serif; color: #486472; }
      @bottom-right { content: "Trang " counter(page) " / " counter(pages); font: 8pt Arial, sans-serif; color: #486472; }
    }
    body { color: #163142; font: 10pt/1.35 Arial, sans-serif; max-width: 182mm; margin: 2rem auto; }
    .report-head { border-top: 4pt solid #086b62; padding: 11pt 0 13pt; break-after: avoid; }
    .brand { color: #086b62; font: bold 11pt Arial, sans-serif; letter-spacing: 1.5pt; margin: 0 0 4pt; }
    h1 { font-size: 23pt; line-height: 1.15; margin: 0 0 5pt; }
    .event { font-size: 13pt; font-weight: bold; margin: 0 0 8pt; }
    .metadata { display: flex; flex-wrap: wrap; gap: 5pt 17pt; margin: 0; color: #486472; }
    .metadata span { overflow-wrap: anywhere; }
    table { border-collapse: collapse; table-layout: fixed; width: 100%; font: inherit; }
    th, td { padding: 4.5pt 5pt; text-align: left; overflow-wrap: anywhere; vertical-align: top; }
    th { background: #e2f0ee; color: #124c48; border-block: 1pt solid #86aaa7; }
    td { border-bottom: .5pt solid #d1dee2; }
    tbody tr:nth-child(even) { background: #f3f7f8; }
    th:nth-child(1), td:nth-child(1), th:nth-child(3), td:nth-child(3), th:nth-child(4), td:nth-child(4) {
      text-align: center;
    }
    td:nth-child(1) { font-size: 11pt; font-weight: bold; font-variant-numeric: tabular-nums; }
    td:nth-child(2) { font-weight: 600; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    @media print {
      body { max-width: none; margin: 0; }
      th, tbody tr { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    }
  `;
  doc.head.append(style);
  const reportHead = doc.createElement('header');
  reportHead.className = 'report-head';
  const brand = doc.createElement('p');
  brand.className = 'brand';
  brand.textContent = 'GIẢI CẦU LÔNG VQ BADMINTON';
  const heading = doc.createElement('h1');
  heading.textContent = 'Danh sách vận động viên';
  const eventName = doc.createElement('p');
  eventName.className = 'event';
  eventName.textContent = event;
  const metadata = doc.createElement('p');
  metadata.className = 'metadata';
  const detail = [
    title?.trim(),
    /^\d{4}-\d{2}-\d{2}$/.test(date ?? '') ? `Ngày thi đấu ${date.split('-').reverse().join('/')}` : '',
    `Tổng số ${players.length} VĐV`,
  ];
  for (const value of detail.filter(Boolean)) {
    const item = doc.createElement('span');
    item.textContent = value;
    metadata.append(item);
  }
  reportHead.append(brand, heading, eventName, metadata);
  const table = doc.createElement('table');
  const pdfColumns = [['Mã VĐV', 12], ['Họ tên', 36], ['Giới tính', 12], ['Trình độ', 12], ['Ghi chú', 28]];
  const colgroup = doc.createElement('colgroup');
  for (const [, width] of pdfColumns) {
    const col = doc.createElement('col');
    col.style.width = width + '%';
    colgroup.append(col);
  }
  table.append(colgroup);
  const header = table.createTHead().insertRow();
  for (const [label] of pdfColumns) {
    const cell = doc.createElement('th');
    cell.scope = 'col';
    cell.textContent = label;
    header.append(cell);
  }
  const body = table.createTBody();
  const rows = rosterRows(players);
  for (const [index, [, , ...details]] of rows.entries()) {
    // The saved roster index stays stable when the display sort changes.
    const number = (players[index].index ?? index) + 1;
    const row = body.insertRow();
    for (const value of [String(number).padStart(2, '0'), ...details]) row.insertCell().textContent = value;
  }
  doc.body.append(reportHead, table);
  preview.print();
}
