# Hồ sơ lỗi QA

Luồng trạng thái OPEN → IN PROGRESS → FIXED → RETEST → VERIFIED → CLOSED. Developer ghi FIXED sau khi sửa. Tester ghi VERIFIED hoặc CLOSED sau khi kiểm thử lại thành công. Lỗi tái phát chuyển REOPENED với cùng Bug ID. Giữ mọi sự kiện trong lịch sử registry.

## BUG-0001 · Smoke thất bại · Mô phỏng 22 đội

FIXED · P3 · QA-08-03

- 2026-11-28T04:03:15.618Z · OPEN · AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: + actual - expected  + undefined - 'adaptive'      at QA-08-03 (file:///C:/Users/Admin/Downloads/Bang-giai-cau-long-truc-tiep/qa_audit/run-smoke.mjs:82:12)     at file:///C:/Users/Admin/Downloads/Bang-giai-cau-long-truc-tiep/qa_audit/run-smoke.mjs:177:25     at ModuleJob.run (node:internal/modules/esm/module_job:343:25)     at async onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:681:26)     at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:117:5) [QA-08-03-2026-11-28T04-03-15-618Z-03a6d4a9-62a1-4aef-a10e-8dcbd031fd3a.log](logs/QA-08-03-2026-11-28T04-03-15-618Z-03a6d4a9-62a1-4aef-a10e-8dcbd031fd3a.log)
- 2026-11-28T04:03:45.974Z · FIXED · Assertion đọc kind ở runtime round, trong khi Engine lưu trường này trong plan.rounds. Đã sửa assertion và giữ log FAIL ban đầu. —

## BUG-0002 · Smoke thất bại · Mô phỏng 32 đội

FIXED · P3 · QA-08-04

- 2026-11-28T04:03:15.671Z · OPEN · AssertionError [ERR_ASSERTION]: Expected values to be strictly equal: + actual - expected  + undefined - 'double-triangle'      at QA-08-04 (file:///C:/Users/Admin/Downloads/Bang-giai-cau-long-truc-tiep/qa_audit/run-smoke.mjs:89:12)     at file:///C:/Users/Admin/Downloads/Bang-giai-cau-long-truc-tiep/qa_audit/run-smoke.mjs:177:25     at ModuleJob.run (node:internal/modules/esm/module_job:343:25)     at async onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:681:26)     at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:117:5) [QA-08-04-2026-11-28T04-03-15-671Z-ad310fa0-12ef-404f-81b2-42a68dce4fec.log](logs/QA-08-04-2026-11-28T04-03-15-671Z-ad310fa0-12ef-404f-81b2-42a68dce4fec.log)
- 2026-11-28T04:03:45.974Z · FIXED · Assertion đọc kind ở runtime round, trong khi Engine lưu trường này trong plan.rounds. Đã sửa assertion và giữ log FAIL ban đầu. —

## BUG-0003 · Smoke thất bại · Thử lại sau mất kết nối

FIXED · P3 · QA-23-01

- 2026-11-28T04:10:54.161Z · OPEN · AssertionError [ERR_ASSERTION]: Exception in thread Thread-1 (serve_forever): Traceback (most recent call last): Fatal Python error: _enter_buffered_busy: could not acquire lock for <_io.BufferedWriter name='<stderr>'> at interpreter shutdown, possibly due to daemon threads Python runtime state: finalizing (tstate=0x00007ffaaed25960)  Current thread 0x00002368 (most recent call first):   <no Python frame>   3221226505 !== 0      at file:///C:/Users/Admin/Downloads/Bang-giai-cau-long-truc-tiep/qa_audit/run-smoke.mjs:51:12     at Array.map (<anonymous>)     at publisherCheck (file:///C:/Users/Admin/Downloads/Bang-giai-cau-long-truc-tiep/qa_audit/run-smoke.mjs:47:16)     at QA-23-01 (file:///C:/Users/Admin/Downloads/Bang-giai-cau-long-truc-tiep/qa_audit/run-smoke.mjs:70:18)     at file:///C:/Users/Admin/Downloads/Bang-giai-cau-long-truc-tiep/qa_audit/run-smoke.mjs:212:25     at process.processTicksAndRejections (node:internal/process/task_queues:103:5) [QA-23-01-2026-11-28T04-10-54-161Z-728baf9d-3786-4f94-82de-03d6cab0c333.log](logs/QA-23-01-2026-11-28T04-10-54-161Z-728baf9d-3786-4f94-82de-03d6cab0c333.log)
- 2026-11-28T04:11:53.448Z · FIXED · Stub HTTP bị đóng khi thread còn serve_forever. Fixture đã shutdown và join thread trước khi thoát. —
- 2026-11-28T04:11:54.131Z · REOPENED · AssertionError [ERR_ASSERTION]:   File "C:\Users\Admin\Downloads\Bang-giai-cau-long-truc-tiep\qa_audit\tests\publisher.py", line 51     finally:     ^ IndentationError: expected an indented block after 'try' statement on line 49   1 !== 0      at file:///C:/Users/Admin/Downloads/Bang-giai-cau-long-truc-tiep/qa_audit/run-smoke.mjs:51:12     at Array.map (<anonymous>)     at publisherCheck (file:///C:/Users/Admin/Downloads/Bang-giai-cau-long-truc-tiep/qa_audit/run-smoke.mjs:47:16)     at QA-23-01 (file:///C:/Users/Admin/Downloads/Bang-giai-cau-long-truc-tiep/qa_audit/run-smoke.mjs:70:18)     at file:///C:/Users/Admin/Downloads/Bang-giai-cau-long-truc-tiep/qa_audit/run-smoke.mjs:212:25     at ModuleJob.run (node:internal/modules/esm/module_job:343:25)     at async onImport.tracePromise.__proto__ (node:internal/modules/esm/loader:681:26)     at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:117:5) [QA-23-01-2026-11-28T04-11-54-131Z-131df99f-8a8d-4e8e-93a7-0d8df64d94df.log](logs/QA-23-01-2026-11-28T04-11-54-131Z-131df99f-8a8d-4e8e-93a7-0d8df64d94df.log)
- 2026-11-28T04:12:14.144Z · FIXED · Đã kiểm tra lại nội dung fixture và hoàn tất teardown bằng shutdown/join. —

## BUG-0004 · Viewer hiển thị undefined cạnh tên VĐV khi snapshot thiếu trình độ

FIXED · P3 · QA-09-04

- 2026-11-28T05:14:48.704Z · OPEN · Ảnh chụp DOM của lượt QA trước hiển thị dòng «QA Resume Nam 8 undefined» trong sơ đồ Viewer. liveSnapshot chỉ gửi playerId/name. [viewer-undefined-before-2026-11-28T05-17-53-455Z.json](logs/viewer-undefined-before-2026-11-28T05-17-53-455Z.json)
- 2026-11-28T05:17:53.455Z · FIXED · Renderer xử lý trường tùy chọn ở HTML và Worker; giữ snapshot rút gọn và escape trình độ nếu có. [ui-QA-09-04-2026-11-28T05-17-53-539Z.json](logs/ui-QA-09-04-2026-11-28T05-17-53-539Z.json)

## BUG-0005 · Viewer giữ tỷ số và đội thắng cũ trong popup đang mở

FIXED · P2 · QA-19-03

- 2026-11-28T05:21:21.855Z · OPEN · Sau khi BTC lưu 21-19, thẻ chung kết của Viewer đã hiện Đội 04 (QA Diem 3 + QA Diem 6). Cùng lúc, popup đang mở vẫn hiện 17-21 và Đội 01 THẮNG. Đóng rồi mở lại popup mới hiện 21-19 và Đội 04 THẮNG. [ui-QA-19-03-2026-11-28T05-21-21-855Z.json](logs/ui-QA-19-03-2026-11-28T05-21-21-855Z.json)
- 2026-11-28T06:36:08.024Z · FIXED · Popup nằm ngoài main và giữ HTML cũ. Khi snapshot đổi, cập nhật popup nhóm đang mở bằng snapshot mới. [full-e2e-repro-1795847713870.jsonl](traces/full-e2e-repro-1795847713870.jsonl)
- 2026-11-28T06:43:09.635Z · FIXED · Firefox xác nhận tỷ số và đội thắng mới tự cập nhật trong popup đang mở. Giữ FIXED đến khi có nghiệm thu độc lập. [full-e2e-full-1795847922106.jsonl](traces/full-e2e-full-1795847922106.jsonl), [full-e2e-repro-1795847713870.jsonl](traces/full-e2e-repro-1795847713870.jsonl)

## BUG-0006 · Chốt thể lệ giải thật chặn đảo cặp sau lượt 2

FIXED · P0 · QA-12-03

- 2026-11-28T05:34:27.017Z · OPEN · Sau 16 trận đã xác nhận, cả bốn nhóm WW/WL/LW/LL có bốn đội, không có trận và waitingRotations trả rỗng. [p0-rotation-before.json](logs/p0-rotation-before.json)
- 2026-11-28T05:34:27.017Z · FIXED · Gỡ chốt cho nhánh đã có thể lệ, khôi phục trạng thái kẹt và thêm bước bốc thử/xác nhận. Chờ kiểm thử E2E độc lập. [p0-rotation-after.json](logs/p0-rotation-after.json)
- 2026-11-28T06:43:09.635Z · FIXED · Firefox xác nhận bốc lại và lịch hai trận ở WW/WL/LW/LL, cả ba nội dung 16 đội. Chờ nghiệm thu độc lập và các cấu hình còn lại. [full-e2e-full-1795847922106.jsonl](traces/full-e2e-full-1795847922106.jsonl), [full-e2e-interleaved-1795848046624.jsonl](traces/full-e2e-interleaved-1795848046624.jsonl)

## BUG-0007 · Lịch từng nội dung chiếm cùng sân và xếp trùng giờ VĐV đăng ký chéo

OPEN · P1 · QA-13-04

- 2026-11-28T06:43:09.635Z · OPEN · API của ba lịch mở màn có 24 cặp trùng sân và 1 cặp trùng VĐV. Engine lập lịch riêng theo từng state; không có bộ phân bổ sân hoặc hồ sơ VĐV dùng chung. [full-e2e-interleaved-1795848046624.jsonl](traces/full-e2e-interleaved-1795848046624.jsonl), [shared-schedule.png](screenshots/full-e2e-interleaved-1795848046624/shared-schedule.png)
- 2026-12-10T02:50:09.791Z · OPEN · Tái kiểm tra riêng đôi nam và đôi nữ dùng chung sân 1–3: 50 cặp trận chồng giờ. Ví dụ hai trận số 1 ở sân 2, bắt đầu phút 3. [nam-nu-reserves-e2e.json](logs/nam-nu-reserves-e2e.json)
- 2026-12-10T02:57:24.655Z · OPEN · Phân bổ sân độc quyền đã đạt trên đôi nam và đôi nữ. Phạm vi VĐV đăng ký chéo và lịch dùng chung chưa được nghiệm thu ở đây. [court-allocation-qa.json](logs/court-allocation-qa.json)

## BUG-0008 · Khóa nhầm nhập VĐV và chọn tệp khi API chưa kết nối

FIXED · P2 · QA-05-08

- 2026-12-10T01:33:12.584Z · OPEN · Chrome tái hiện với API trả 503 trên ddd6c5d. [athlete-picker-regression-qa.log](logs/athlete-picker-regression-qa.log)
- 2026-12-10T01:33:12.584Z · FIXED · Tách nhập bản nháp khỏi điều kiện lưu D1, dùng nút chọn tệp và ảnh riêng. [athlete-picker-regression-qa.log](logs/athlete-picker-regression-qa.log)
