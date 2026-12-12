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

export function printRosterPdf(event, players) {
  const preview = window.open('', '_blank');
  if (!preview) throw new Error('Hãy cho phép mở cửa sổ để lưu PDF.');
  preview.opener = null;
  const doc = preview.document;
  doc.documentElement.lang = 'vi';
  doc.title = `Danh sách VĐV - ${event}`;
  const style = doc.createElement('style');
  style.textContent = `
    @page { size: A4; margin: 14mm; }
    body { color: #111; font: 11pt Arial, sans-serif; margin: 2rem; }
    h1 { font-size: 17pt; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #777; padding: 5px 7px; text-align: left; overflow-wrap: anywhere; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    @media print { body { margin: 0; } }
  `;
  doc.head.append(style);
  const heading = doc.createElement('h1');
  heading.textContent = doc.title;
  const table = doc.createElement('table');
  const header = table.createTHead().insertRow();
  for (const [label] of columns) {
    const cell = doc.createElement('th');
    cell.scope = 'col';
    cell.textContent = label;
    header.append(cell);
  }
  const body = table.createTBody();
  for (const values of rosterRows(players)) {
    const row = body.insertRow();
    for (const value of values) row.insertCell().textContent = value;
  }
  doc.body.append(heading, table);
  preview.print();
}
