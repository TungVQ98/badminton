import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = new URL(process.env.ATHLETE_QA_ORIGIN ?? 'http://127.0.0.1:19176');
assert.equal(origin.hostname, '127.0.0.1');
const { ATHLETE_QA_USER: username, ATHLETE_QA_PASSWORD: password, ATHLETE_QA_CHROME: executablePath } = process.env;
assert.ok(username && password);
const browser = await chromium.launch({ executablePath });
try {
  const page = await browser.newPage();
  await page.goto(origin.href);
  await page.locator('input[type=text]').first().fill(username);
  await page.locator('input[type=password]').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập BTC' }).click();
  const nav = name => page.locator('#nav').getByRole('button', { name });
  await nav('Đôi nữ').click();
  await nav(/^Quản lý VĐV/).click();
  await page.getByText('Chưa có danh sách chính thức', { exact: true }).waitFor();
  await page.getByText('Dán danh sách từ Excel', { exact: true }).click();
  const levels = ['Y', 'TB+', 'TBY', 'TB+'];
  const paste = Array.from({ length: 16 }, (_, index) =>
    `${index < 2 ? 'Hà Thị Ánh' : 'VĐV ' + index}\tnữ\t${levels[index % 4]}`).join('\n');
  await page.getByLabel('Họ tên, giới tính, trình độ').fill(paste);
  await page.getByRole('button', { name: 'Thêm các dòng đã dán' }).click();
  const sorted = page.getByLabel('Sắp xếp VĐV');
  const rows = page.locator('.workflow-row');
  assert.equal(await rows.count(), 16);
  assert.equal(await page.getByText('Trùng tên', { exact: true }).count(), 2);
  const values = (label) => rows.getByLabel(label).evaluateAll(inputs => inputs.map(input => input.value));
  assert.deepEqual((await values('Trình độ')).slice(0, 8), Array(8).fill('TB+'));
  await sorted.selectOption('original');
  const codes = await values('Mã VĐV');
  await sorted.selectOption('skill-asc');
  assert.equal((await values('Trình độ'))[0], 'Y');
  await page.getByRole('button', { name: 'Tự động sắp xếp theo trình độ' }).click();
  assert.deepEqual((await values('Mã VĐV')).slice(0, 2), [codes[1], codes[3]]);
  page.once('dialog', dialog => dialog.dismiss());
  await nav(/^Điểm danh VĐV/).click();
  await page.getByText('Có thay đổi chưa lưu', { exact: true }).waitFor();
  await page.route('**/api/btc/athlete-workflow/*', route => route.request().method() === 'POST'
    ? route.fulfill({ status: 503, json: { error: 'QA: không lưu được danh sách' } }) : route.continue());
  await page.getByRole('button', { name: 'Lưu danh sách VĐV', exact: true }).click();
  await page.getByText('QA: không lưu được danh sách', { exact: true }).waitFor();
  assert.equal(await rows.count(), 16);
  await page.unroute('**/api/btc/athlete-workflow/*');
  await page.getByRole('button', { name: 'Lưu và chuyển sang điểm danh' }).click();
  await page.getByRole('button', { name: 'Mở điểm danh' }).click();
  await page.getByRole('button', { name: 'Xác nhận toàn bộ VĐV chưa điểm danh là vắng mặt' }).click();
  await page.getByText(/16 VĐV sẽ được xác nhận vắng mặt/).waitFor();
  await page.getByRole('button', { name: 'Hủy', exact: true }).click();
  assert.equal(await page.locator('.workflow-player.pending').count(), 16);
  await page.getByRole('button', { name: 'Xác nhận vắng mặt', exact: true }).first().click();
  await page.locator('.workflow-player.absent').waitFor();
  await page.locator('.workflow-player.absent').getByRole('button', { name: 'Hoàn tác' }).click();
  await page.locator('.workflow-player.absent').waitFor({ state: 'detached' });
  await page.reload();
  await nav('Đôi nữ').click();
  await nav(/^Quản lý VĐV/).click();
  await page.getByText('Đã lưu vào D1', { exact: true }).waitFor();
  await sorted.selectOption('original');
  assert.deepEqual(await values('Mã VĐV'), codes);
  console.log('PASS: Excel paste, stable ranking, duplicate names, preserved IDs/order, unsaved guard, failed roster write, bulk cancellation, absence and undo, reload.');
} finally {
  await browser.close();
}
