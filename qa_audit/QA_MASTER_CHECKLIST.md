# Checklist QA chính thức

Nguồn dữ liệu [QA_TEST_REGISTRY.json](QA_TEST_REGISTRY.json). Chỉnh registry và chạy `node qa_audit/sync.mjs`. Các mã đã cấp được giữ nguyên.

Source d14d3db02741-d54efcfb3fd4 · 2026-12-10T03:11:21.935Z

PASS 2 · FAIL 1 · RETEST 49 · NOT TESTED 22 · BLOCKED 3 · VERIFIED 0 · IN PROGRESS 0

## Quy trình mỗi phiên

1. Đọc checklist, trạng thái phiên và hồ sơ lỗi. Chạy `node qa_audit/sync.mjs --impact` và xem Git status, diff, so sánh SHA-256.
2. Phân tích ảnh hưởng trực tiếp và gián tiếp qua UI/CSS, dependency chung, API, database, cấu hình và môi trường. Mở rộng hồi quy khi phạm vi chưa rõ. Giữ nguyên PASS/VERIFIED của mục ngoài phạm vi.
3. Chạy lại mục IN PROGRESS bị gián đoạn trước khi kết luận. Ưu tiên RETEST, FAIL, NOT TESTED và BLOCKED đã gỡ trở ngại. Chạy smoke và hồi quy tự động phù hợp.
4. Ghi thời điểm, source, SHA-256, môi trường, dữ liệu, kết quả và bằng chứng vào lịch sử. Đồng bộ sau mỗi mục hoặc nhóm nhỏ. PASS cần bằng chứng thực thi, VERIFIED cần nghiệm thu độc lập.

## QA-01 · Giao diện UI

- [ ] **BLOCKED · QA-01-01 · Chủ đề sáng/tối**
  - Trang/route và điều kiện: Vận hành · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Đổi chủ đề hai lần → Màu đổi và trở về ban đầu
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: render, CSS
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: Ứng dụng kết nối trình duyệt báo host không khả dụng. Yêu cầu truy cập Firefox hết thời gian.

## QA-02 · Trải nghiệm UX

- [ ] **RETEST · QA-02-01 · Bố cục và hướng dẫn bốc thăm**
  - Trang/route và điều kiện: Thiết lập · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Giả lập nhanh và mở bốc thăm → Nhận biết bước thiết lập và nút tiếp theo
  - Kết quả thực tế: CTA Bốc thăm giả lập xuất hiện sau khi mở giả lập. Bấm CTA mở dialog Bốc thăm vòng tranh giải, có Công bố cặp tiếp và Hiện toàn bộ.
  - Lần gần nhất: 2026-11-28T05:14:48.578Z · Source: ca98bbdf9e17-2bbd7a1c9eb8 · Số lần: 2
  - Module/dependency: demoSetup, render
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `8031000c361421aaf7326e16631394968c8f9d6f6cbe28a8adfc938c32caf127`
  - Bug: — · Bằng chứng: [ui-QA-02-01-2026-11-28T05-14-48-578Z.json](logs/ui-QA-02-01-2026-11-28T05-14-48-578Z.json) · Automation: —
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html
- [ ] **NOT TESTED · QA-02-02 · Điều khiển bằng bàn phím**
  - Trang/route và điều kiện: Dialog · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Tab, Shift+Tab, Escape → Có focus rõ và đóng dialog đúng
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: dialog, CSS
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —

## QA-03 · Responsive

- [ ] **RETEST · QA-03-01 · Viewer desktop và di động**
  - Trang/route và điều kiện: /viewer · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: 1440 và 390 CSS px → Tương tác và đọc nội dung ở cả hai kích thước
  - Kết quả thực tế: Ở 1440 px đọc đủ 8 tên và chọn VĐV 8; chiều rộng cuộn tài liệu 1425 px. Ở 390 px chọn QA Resume Nam 8 · #8 thành công, chiều rộng cuộn tài liệu 375 px.
  - Lần gần nhất: 2026-11-28T05:14:48.619Z · Source: ca98bbdf9e17-2bbd7a1c9eb8 · Số lần: 3
  - Module/dependency: viewer, CSS
  - Tệp/SHA-256: worker.mjs `f47495895d7011c78b988d5a13ec2f1bdd86ab77b272582bfaa4cbe6618b05c4`, .openai/hosting.json `444ae995f92483aa2be162bbc229f4590400270378a7590bea7969e89cb3ac9a`, Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `8031000c361421aaf7326e16631394968c8f9d6f6cbe28a8adfc938c32caf127`
  - Bug: — · Bằng chứng: [ui-QA-03-01-2026-11-28T05-14-48-619Z.json](logs/ui-QA-03-01-2026-11-28T05-14-48-619Z.json) · Automation: —
  - Lý do kiểm thử lại: SHA-256: worker.mjs · SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html
- [ ] **RETEST · QA-03-02 · Dialog bốc thăm desktop và di động**
  - Trang/route và điều kiện: Vận hành · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: 1440 và 390 CSS px → Nút và danh sách thao tác được
  - Kết quả thực tế: Hiện toàn bộ hoạt động ở hai kích thước. Popup rộng 366 px ở viewport 390 và 660 px ở viewport 1440. Danh sách hiện cặp QA Resume Nam 8 + QA Resume Nam 5 và ba cặp còn lại.
  - Lần gần nhất: 2026-11-28T05:14:48.647Z · Source: ca98bbdf9e17-2bbd7a1c9eb8 · Số lần: 3
  - Module/dependency: showDrawLottery, CSS
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `8031000c361421aaf7326e16631394968c8f9d6f6cbe28a8adfc938c32caf127`
  - Bug: — · Bằng chứng: [ui-QA-03-02-2026-11-28T05-14-48-647Z.json](logs/ui-QA-03-02-2026-11-28T05-14-48-647Z.json) · Automation: —
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html

## QA-04 · Điều hướng

- [ ] **BLOCKED · QA-04-01 · Điều hướng các tab**
  - Trang/route và điều kiện: / · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Bấm từng mục menu BTC → Nội dung và aria-current tương ứng
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: render, act
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: Ứng dụng kết nối trình duyệt báo host không khả dụng. Yêu cầu truy cập Firefox hết thời gian.
- [ ] **NOT TESTED · QA-04-02 · Đi tới chi tiết vòng**
  - Trang/route và điều kiện: Sơ đồ toàn giải · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Chọn vòng và VĐV → Cây mở tại đúng vòng và VĐV
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: tournamentTree, BracketRenderer
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —
- [ ] **RETEST · QA-04-03 · Chỉ một nút điều hướng được tô xanh**
  - Trang/route và điều kiện: / · BTC qua main.py QA, ba giải mẫu có dữ liệu phân biệt
  - Dữ liệu và kỳ vọng: Bấm đủ ba nội dung và bảy trang chức năng, kiểm tra mỗi lần bấm và sau F5 → Chỉ nút vừa bấm được tô xanh. Nội dung, trang và dữ liệu giải giữ đúng. Đường phân cách giữ nguyên.
  - Kết quả thực tế: 10/10 lần bấm có đúng một nút xanh; chuyển trang giữ Đôi nữ. Tải lại khi ở Thiết lập/Đôi nam giữ Đôi nam.
  - Lần gần nhất: 2026-11-28T06:19:54.530Z · Source: ca98bbdf9e17-4d6883ddd6be · Số lần: 3
  - Module/dependency: renderNavigation, selectEvent, localStorage, main.py
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `f5aa08c57e33354a486f7e1efb97cd53a7f1e17bc98642f1c980d69fbb8b08b4`, main.py `4d08fb0c166f9a484a074e0a64a33a817ab7704c62bc80f921dbf21121cce6cd`
  - Bug: — · Bằng chứng: [e2e-real-setup-20261128.json](traces/e2e-real-setup-20261128.json) · Automation: [navigation.mjs](tests/navigation.mjs)
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html

## QA-05 · Đăng ký vận động viên

- [ ] **RETEST · QA-05-01 · Nhập danh sách hợp lệ**
  - Trang/route và điều kiện: Thiết lập · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: 32 VĐV mẫu → Đọc đủ VĐV và thông tin tên
  - Kết quả thực tế: Đọc đủ 32 VĐV, kiểm tra tên đầu tiên, giới tính và trình độ.
  - Lần gần nhất: 2026-11-28T05:15:58.470Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: Engine.parse
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`
  - Bug: — · Bằng chứng: [QA-05-01-2026-11-28T05-15-58-470Z-7c3a2c45-49a3-4158-9039-b98ef74965fc.log](logs/QA-05-01-2026-11-28T05-15-58-470Z-7c3a2c45-49a3-4158-9039-b98ef74965fc.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html
- [ ] **RETEST · QA-05-02 · Từ chối danh sách thiếu**
  - Trang/route và điều kiện: Thiết lập · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: 31/32 VĐV → Báo lỗi và giữ giải hiện tại
  - Kết quả thực tế: Engine từ chối 31/32 VĐV. Snapshot giải mẫu giữ nguyên.
  - Lần gần nhất: 2026-11-28T05:15:58.711Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: Engine.parse
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`
  - Bug: — · Bằng chứng: [QA-05-02-2026-11-28T05-15-58-711Z-f13353c2-ecdc-4cd5-aa90-65c82b693acb.log](logs/QA-05-02-2026-11-28T05-15-58-711Z-f13353c2-ecdc-4cd5-aa90-65c82b693acb.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html
- [ ] **RETEST · QA-05-03 · Điểm danh VĐV**
  - Trang/route và điều kiện: Thiết lập · Chrome 390px, tài khoản và SQLite QA cô lập
  - Dữ liệu và kỳ vọng: 32 VĐV mẫu, một dòng bỏ trống, đổi nội dung thi đấu → Đúng danh sách và số lượng có mặt, lưu sau tải lại, tách theo nội dung
  - Kết quả thực tế: Chrome tạo danh sách, bỏ dòng trống, lưu dấu khi tải lại, tách nội dung, bỏ dấu và kiểm tra Viewer.
  - Lần gần nhất: 2026-12-09T17:52:33.268Z · Source: 23730ff55d91-27d103e381cd · Số lần: 1
  - Module/dependency: RosterTable, AttendanceChecklist, localStorage
  - Tệp/SHA-256: src/components/pages/SetupPage.jsx `a8de0eacdefd2132d6ebbcac56dd66ddc2b68b7386f4fc0e46aa7908c6f98bc3`, Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `ab1c4beecae15cd17e92166bba7c3304e19a91f79597ebca9021d78934345482`
  - Bug: — · Bằng chứng: [QA-05-03-attendance-chrome.log](logs/QA-05-03-attendance-chrome.log) · Automation: —
  - Lý do kiểm thử lại: SHA-256: src/components/pages/SetupPage.jsx · SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html · Phạm vi chưa rõ: src/App.jsx, src/components/layout/Navigation.jsx, src/engine/constants.js, src/hooks/useTournamentStore.js, src/styles/app.css, src/worker/index.js, migrations/0001_athlete_workflow.sql, src/components/pages/AthleteWorkflowPages.jsx, src/hooks/useAthleteWorkflow.js, src/worker/athleteWorkflow.js
- [ ] **RETEST · QA-05-04 · Quản lý danh sách D1**
  - Trang/route và điều kiện: Quản lý VĐV · Wrangler local D1 và Chrome hoặc Node/SQLite
  - Dữ liệu và kỳ vọng: 0/16/32/44/64 VĐV, Excel, trùng tên và trình độ → Lưu dữ liệu hợp lệ, giữ ID/thứ tự và giữ bản nháp khi lỗi
  - Kết quả thực tế: API kiểm tra dữ liệu thiếu hoặc sai. Chrome xác nhận sắp xếp ổn định, lỗi lưu và tải lại.
  - Lần gần nhất: 2026-12-09T18:27:42.153Z · Source: 2ac44e25a664-f495d6a374f4 · Số lần: 1
  - Module/dependency: src/components/pages/AthleteWorkflowPages.jsx, src/hooks/useAthleteWorkflow.js, src/worker/athleteWorkflow.js
  - Tệp/SHA-256: src/components/pages/AthleteWorkflowPages.jsx `7c811faae75de48b69605049ad241f9945ece30a3b444ebc581e477ff51eaf30`, src/hooks/useAthleteWorkflow.js `73de7fc61ed6c6fc00455803b462970775f057d5ee01db6ef055e842aa6ff54b`, src/worker/athleteWorkflow.js `8ee341c79e7915a5a1d888f3e0a633a68a7dc09df748bad7fbab9eecd7da1065`
  - Bug: — · Bằng chứng: [athlete-workflow-d1-qa.log](logs/athlete-workflow-d1-qa.log), [roster.png](screenshots/athlete-workflow/roster.png) · Automation: —
  - Lý do kiểm thử lại: SHA-256: src/components/pages/AthleteWorkflowPages.jsx · SHA-256: src/worker/athleteWorkflow.js · Phạm vi chưa rõ: package-lock.json
- [ ] **RETEST · QA-05-05 · Điểm danh và hoàn tác**
  - Trang/route và điều kiện: Điểm danh VĐV · Wrangler local D1 và Chrome hoặc Node/SQLite
  - Dữ liệu và kỳ vọng: Có mặt/vắng/hoàn tác, lỗi 503 giả lập, kết nối lại → D1 là nguồn trạng thái và cập nhật thành công chỉ sau xác nhận
  - Kết quả thực tế: Chrome xác nhận thao tác, tìm tên không dấu, dạng thẻ/danh sách, tải lại và lỗi ghi 503.
  - Lần gần nhất: 2026-12-09T18:27:42.153Z · Source: 2ac44e25a664-f495d6a374f4 · Số lần: 1
  - Module/dependency: src/components/pages/AthleteWorkflowPages.jsx, src/hooks/useAthleteWorkflow.js, src/worker/athleteWorkflow.js
  - Tệp/SHA-256: src/components/pages/AthleteWorkflowPages.jsx `7c811faae75de48b69605049ad241f9945ece30a3b444ebc581e477ff51eaf30`, src/hooks/useAthleteWorkflow.js `73de7fc61ed6c6fc00455803b462970775f057d5ee01db6ef055e842aa6ff54b`, src/worker/athleteWorkflow.js `8ee341c79e7915a5a1d888f3e0a633a68a7dc09df748bad7fbab9eecd7da1065`
  - Bug: — · Bằng chứng: [athlete-workflow-d1-qa.log](logs/athlete-workflow-d1-qa.log), [attendance-desktop.png](screenshots/athlete-workflow/attendance-desktop.png) · Automation: —
  - Lý do kiểm thử lại: SHA-256: src/components/pages/AthleteWorkflowPages.jsx · SHA-256: src/worker/athleteWorkflow.js · Phạm vi chưa rõ: package-lock.json
- [ ] **RETEST · QA-05-06 · Xung đột đồng bộ và audit D1**
  - Trang/route và điều kiện: Worker API · Wrangler local D1 và Chrome hoặc Node/SQLite
  - Dữ liệu và kỳ vọng: Hai phiên BTC, yêu cầu cũ và lặp → Không tạo trùng, thiết bị khác nhận dữ liệu mới
  - Kết quả thực tế: Phiên B đọc được cập nhật A. Yêu cầu cũ trả 409; cùng trạng thái không ghi thêm audit. Chrome nhận cập nhật ngoài phiên.
  - Lần gần nhất: 2026-12-09T18:27:42.153Z · Source: 2ac44e25a664-f495d6a374f4 · Số lần: 1
  - Module/dependency: src/hooks/useAthleteWorkflow.js, src/worker/athleteWorkflow.js, migrations/0001_athlete_workflow.sql
  - Tệp/SHA-256: src/hooks/useAthleteWorkflow.js `73de7fc61ed6c6fc00455803b462970775f057d5ee01db6ef055e842aa6ff54b`, src/worker/athleteWorkflow.js `8ee341c79e7915a5a1d888f3e0a633a68a7dc09df748bad7fbab9eecd7da1065`, migrations/0001_athlete_workflow.sql `f9f3820a68e483e1e0aebc24f4041e825578f72b125424d249a5bba185c719e9`
  - Bug: — · Bằng chứng: [athlete-workflow-d1-qa.log](logs/athlete-workflow-d1-qa.log) · Automation: —
  - Lý do kiểm thử lại: SHA-256: src/worker/athleteWorkflow.js · Phạm vi chưa rõ: package-lock.json
- [ ] **RETEST · QA-05-07 · Chốt, khóa và mở lại điểm danh**
  - Trang/route và điều kiện: Điểm danh VĐV · Wrangler local D1 và Chrome hoặc Node/SQLite
  - Dữ liệu và kỳ vọng: 28 có mặt + 4 chờ, sau đó xác nhận vắng → Chặn PENDING, khóa sau chốt, hủy snapshot cũ khi mở lại
  - Kết quả thực tế: Chặn khi còn PENDING; xác nhận/hủy vắng hàng loạt; chốt, khóa, mở lại và chốt phiên bản mới.
  - Lần gần nhất: 2026-12-09T18:27:42.153Z · Source: 2ac44e25a664-f495d6a374f4 · Số lần: 1
  - Module/dependency: src/components/pages/AthleteWorkflowPages.jsx, src/worker/athleteWorkflow.js, migrations/0001_athlete_workflow.sql
  - Tệp/SHA-256: src/components/pages/AthleteWorkflowPages.jsx `7c811faae75de48b69605049ad241f9945ece30a3b444ebc581e477ff51eaf30`, src/worker/athleteWorkflow.js `8ee341c79e7915a5a1d888f3e0a633a68a7dc09df748bad7fbab9eecd7da1065`, migrations/0001_athlete_workflow.sql `f9f3820a68e483e1e0aebc24f4041e825578f72b125424d249a5bba185c719e9`
  - Bug: — · Bằng chứng: [athlete-workflow-d1-qa.log](logs/athlete-workflow-d1-qa.log) · Automation: —
  - Lý do kiểm thử lại: SHA-256: src/components/pages/AthleteWorkflowPages.jsx · SHA-256: src/worker/athleteWorkflow.js · Phạm vi chưa rõ: package-lock.json
- [ ] **RETEST · QA-05-08 · Nhập VĐV từ Thiết lập, tệp và ảnh**
  - Trang/route và điều kiện: Thiết lập và Bốc thăm · Chrome headless và Wrangler D1 local
  - Dữ liệu và kỳ vọng: CSV, XLSX, PNG và VĐV thiếu giới tính/trình độ → Xem trước, thêm, lưu D1; chỉ chặn bốc thăm khi thông tin của VĐV có mặt còn thiếu
  - Kết quả thực tế: Hai nút mở hộp chọn tệp thực. Ba cách nhập hoạt động, giữ bản ghi cũ, lưu 5 VĐV, bốc thăm đúng 4 VĐV có mặt.
  - Lần gần nhất: 2026-12-10T01:33:12.584Z · Source: ddd6c5d1e34a-e79b50f1c19f · Số lần: 2
  - Module/dependency: Nhập VĐV, OCR Tesseract, D1, Cổng bốc thăm
  - Tệp/SHA-256: src/App.jsx `3eaa18ea4fb79c8f4c66e30f61da3c52f7b51f7a7ad8492f52b5e85ff8d87c02`, src/components/pages/SetupPage.jsx `9d3e2f922035bac81a31b26e2720be6aad90f503fc4e972b3f391adbe9ca4132`, src/components/pages/AthleteWorkflowPages.jsx `2798a7eca23c5e82e8a08b04c872c59f187fcf1dd32db078bacc77a6819a7634`, src/services/athleteImport.js `6a74c1427bf71c748932b0c97d85546f5095f01051e60cac1b59e0cc68d54057`, src/worker/athleteWorkflow.js `af5f0b01c8466af767e79e40c54004cd11fd92f494ee9f55d72991a1daf5519c`, src/hooks/useAthleteWorkflow.js `9ff53dc6da866d09b3bec504a8de26ac37532f69318e55c4c6fc8886277014bf`
  - Bug: BUG-0008 · Bằng chứng: [athlete-picker-regression-qa.log](logs/athlete-picker-regression-qa.log) · Automation: —
  - Lý do kiểm thử lại: SHA-256: src/App.jsx · SHA-256: src/components/pages/SetupPage.jsx · SHA-256: src/components/pages/AthleteWorkflowPages.jsx · SHA-256: src/worker/athleteWorkflow.js · Phạm vi chưa rõ: src/components/layout/Navigation.jsx, src/engine/constants.js
- [ ] **RETEST · QA-05-09 · Danh sách VĐV chung và đăng ký theo nội dung**
  - Trang/route và điều kiện: Danh sách VĐV chung và Quản lý VĐV · Chrome và D1 local cô lập
  - Dữ liệu và kỳ vọng: 100 hồ sơ nam nữ lẫn nhau, một hồ sơ thiếu giới tính và trình độ → Lưu và bổ sung sau, giữ ID, chỉ đăng ký khi BTC chọn và lưu nội dung
  - Kết quả thực tế: Lưu 100 hồ sơ, sửa hồ sơ thiếu sau tải lại, chọn 50 nam và 50 nữ cho hai nội dung, chọn thủ công một VĐV cho đôi nam nữ với cùng ID.
  - Lần gần nhất: 2026-12-10T02:01:18.008Z · Source: f061e0af328e-48e264af1f01 · Số lần: 1
  - Module/dependency: Danh sách chung, Danh sách nội dung, D1
  - Tệp/SHA-256: src/App.jsx `be008060c0c48ceb09b116000020f935eae7ff800bf5257c645cb752d15236b8`, src/components/pages/AthleteWorkflowPages.jsx `b5c2bd1fe9a96d995573959953f2b92d8d65ded15e95c5367a8db9684283003f`, src/components/pages/SetupPage.jsx `91b5d10afcefb39b715fb27c25eac46e234e0f6528f03ec4c2d600a627a84271`, src/worker/athleteWorkflow.js `a4155a2b308a30a3c2c5b173ad11107c3f12bd6a7f5662ab94cff4b9f0cecefb`
  - Bug: — · Bằng chứng: [shared-athlete-pool-qa.log](logs/shared-athlete-pool-qa.log) · Automation: —
  - Lý do kiểm thử lại: SHA-256: src/components/pages/AthleteWorkflowPages.jsx
- [ ] **RETEST · QA-05-10 · Sắp xếp VĐV theo tên gọi**
  - Trang/route và điều kiện: Danh sách VĐV chung · Chrome và Wrangler D1 local
  - Dữ liệu và kỳ vọng: Bốn tên tiếng Việt có họ và tên gọi khác nhau → Sắp theo tên gọi, giữ bộ lọc và thứ tự lưu
  - Kết quả thực tế: Đúng An, Bình, Đạt, Yến ở A–Z và ngược lại ở Z–A; giữ bộ lọc và khôi phục thứ tự ban đầu.
  - Lần gần nhất: 2026-12-10T02:40:43.189Z · Source: 7c9ef3b0a214-adcd0694b8f9 · Số lần: 1
  - Module/dependency: Sắp xếp danh sách VĐV
  - Tệp/SHA-256: src/components/pages/AthleteWorkflowPages.jsx `5f8f8d9a45005b2dc9141fc32661a30177fff53cfef9cb798558628e6179bdbf`
  - Bug: — · Bằng chứng: [athlete-given-name-sort.log](logs/athlete-given-name-sort.log) · Automation: —
  - Lý do kiểm thử lại: SHA-256: src/components/pages/AthleteWorkflowPages.jsx · Phạm vi chưa rõ: src/hooks/useTournamentStore.js
- [x] **PASS · QA-05-11 · Quản lý VĐV theo hồ sơ chung**
  - Trang/route và điều kiện: Thiết lập, Danh sách chung và Quản lý VĐV · Chrome và Wrangler D1 local
  - Dữ liệu và kỳ vọng: CSV/XLSX dạng dán, OCR PNG, hồ sơ thiếu hoặc sai giới tính → Chỉ hồ sơ chung có giới tính phù hợp được đăng ký mới. Thiết lập không lặp màn nhập.
  - Kết quả thực tế: Chrome xếp hạng, lọc và nhập; API chặn đăng ký sai, Chrome cho chọn sau khi cập nhật giới tính đúng.
  - Lần gần nhất: 2026-12-10T03:11:21.935Z · Source: d14d3db02741-d54efcfb3fd4 · Số lần: 1
  - Module/dependency: src/App.jsx, src/components/pages/AthleteWorkflowPages.jsx, src/components/pages/SetupPage.jsx, src/styles/app.css, src/worker/athleteWorkflow.js
  - Tệp/SHA-256: src/App.jsx `09249b47bd71c4fe217bee87e89c5df0e266e09309546a694a72acd35170da6a`, src/components/pages/AthleteWorkflowPages.jsx `1fddea4e503bf415a4d1a2b070c13257d413d7c5737be3007f32c483d40fb2c8`, src/components/pages/SetupPage.jsx `067477c35ed7f736f185c9877a42c595a1e1d0f08c1f53104f22ec9a78e059f6`, src/styles/app.css `942c55e5fea18078f833cf40af87271edeb921988621518af5537cc7c0b9a859`, src/worker/athleteWorkflow.js `7d396a79806ecf06b450bc63101cd39d024c5c9318e63bb475c8802901236794`
  - Bug: — · Bằng chứng: [pool-registration-ui-audit.log](logs/pool-registration-ui-audit.log) · Automation: —
  - Lý do kiểm thử lại: —

## QA-06 · Quản lý vận động viên

- [ ] **NOT TESTED · QA-06-01 · Sửa tên và trình độ**
  - Trang/route và điều kiện: Thiết lập · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Đổi tên và sức mạnh trước bốc thăm → Đội dùng dữ liệu mới
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: rosterEditor, read
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —
- [ ] **NOT TESTED · QA-06-02 · Đổi nội dung và cỡ danh sách**
  - Trang/route và điều kiện: Thiết lập · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Nam, nữ, hỗn hợp và đổi số đội → Danh sách theo nội dung và số đội
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: selectEvent, rosterEditor
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —

## QA-07 · Ghép cặp và bốc thăm

- [ ] **RETEST · QA-07-01 · Ghép đôi nam nữ**
  - Trang/route và điều kiện: Thiết lập · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Danh sách hỗn hợp hợp lệ → Mỗi cặp có một nam và một nữ, đủ người
  - Kết quả thực tế: 16 cặp hỗn hợp hợp lệ, mỗi VĐV xuất hiện đúng một lần.
  - Lần gần nhất: 2026-11-28T05:15:58.504Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: Engine.draw
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`
  - Bug: — · Bằng chứng: [QA-07-01-2026-11-28T05-15-58-504Z-162671c6-ff0f-4413-8bb3-b5275b48f104.log](logs/QA-07-01-2026-11-28T05-15-58-504Z-162671c6-ff0f-4413-8bb3-b5275b48f104.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html
- [ ] **RETEST · QA-07-02 · Quay lần lượt và hiện tất cả**
  - Trang/route và điều kiện: Dialog bốc thăm · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Mở bốc thăm demo 16 đội → Hiện một cặp rồi đủ 16 cặp
  - Kết quả thực tế: DOM lịch sử ghi <body data-result="PASS"> (dist/lottery-sequence.txt). Phạm vi theo assertion của fixture.
  - Lần gần nhất: — · Source: legacy-9feb9649bc3e · Số lần: 1
  - Module/dependency: showDrawLottery
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: [legacy-lottery-sequence.txt](evidence/legacy-lottery-sequence.txt) · Automation: —
  - Lý do kiểm thử lại: Log cũ ghi PASS. Cần xác nhận trên source hiện tại.
- [ ] **RETEST · QA-07-03 · Bốc thăm vòng 2**
  - Trang/route và điều kiện: Vận hành · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Hoàn tất vòng 1, mở danh sách chờ → Có 16 VĐV và công bố 8 đội
  - Kết quả thực tế: Popup Vòng 2 liệt kê 16 VĐV. Sau khi bấm Bắt đầu bốc thăm rồi Hiện toàn bộ, popup có đúng 8 mục và thông báo Đã công bố 8/8 đội.
  - Lần gần nhất: 2026-11-28T05:17:53.503Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: drawRound, showRoundRoster
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`
  - Bug: — · Bằng chứng: [ui-QA-07-03-2026-11-28T05-17-53-503Z.json](logs/ui-QA-07-03-2026-11-28T05-17-53-503Z.json) · Automation: —
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html
- [ ] **RETEST · QA-07-04 · Cổng bốc thăm và công bố**
  - Trang/route và điều kiện: Bốc thăm và Worker API · Wrangler local D1 và Chrome hoặc Node/SQLite
  - Dữ liệu và kỳ vọng: Chưa lưu, chưa chốt, snapshot cũ, đua hai yêu cầu → Chỉ bốc 28 VĐV đủ điều kiện và tạo một kết quả
  - Kết quả thực tế: Chặn yêu cầu sớm. Hai lần bốc đồng thời trả 200 và 409. Validator chặn số lẻ, giới tính sai, trình độ sai và cặp thiếu.
  - Lần gần nhất: 2026-12-09T18:27:42.153Z · Source: 2ac44e25a664-f495d6a374f4 · Số lần: 1
  - Module/dependency: src/worker/index.js, src/worker/athleteWorkflow.js, migrations/0001_athlete_workflow.sql
  - Tệp/SHA-256: src/worker/index.js `e18c0eecbd0752f75c21d82a8edfa71a2873af908a54ba6cbdfe63fa8a5ccace`, src/worker/athleteWorkflow.js `8ee341c79e7915a5a1d888f3e0a633a68a7dc09df748bad7fbab9eecd7da1065`, migrations/0001_athlete_workflow.sql `f9f3820a68e483e1e0aebc24f4041e825578f72b125424d249a5bba185c719e9`
  - Bug: — · Bằng chứng: [athlete-workflow-d1-qa.log](logs/athlete-workflow-d1-qa.log), [draw-locked.png](screenshots/athlete-workflow/draw-locked.png), [draw-ready.png](screenshots/athlete-workflow/draw-ready.png) · Automation: —
  - Lý do kiểm thử lại: SHA-256: src/worker/athleteWorkflow.js · Phạm vi chưa rõ: package-lock.json

## QA-08 · Thuật toán thi đấu

- [ ] **RETEST · QA-08-01 · Mô phỏng giải chuẩn**
  - Trang/route và điều kiện: TEST LAB · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: 16 đội mặc định → Giải kết thúc và kiểm tra bất biến thành công
  - Kết quả thực tế: Engine kết thúc ở DONE, verify thành công, 52 trận đã tạo.
  - Lần gần nhất: 2026-11-28T05:15:58.534Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: TournamentGraph, Engine
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`
  - Bug: — · Bằng chứng: [QA-08-01-2026-11-28T05-15-58-534Z-1920b848-e3db-499b-a01d-c06906206e6d.log](logs/QA-08-01-2026-11-28T05-15-58-534Z-1920b848-e3db-499b-a01d-c06906206e6d.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html
- [ ] **RETEST · QA-08-02 · Sơ loại và suất miễn ở thể thức cũ**
  - Trang/route và điều kiện: Thiết lập · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: 5 đội, bật legacy32, chưa phê duyệt rồi phê duyệt → Chặn trước phê duyệt và tạo lịch sau phê duyệt
  - Kết quả thực tế: Thể thức cũ chặn khi chưa duyệt và mở đúng một trận sơ loại sau khi duyệt.
  - Lần gần nhất: 2026-11-28T05:15:58.736Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: TournamentGraph.plan, create
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`
  - Bug: — · Bằng chứng: [QA-08-02-2026-11-28T05-15-58-736Z-a39170e6-f7b0-4a2d-8149-4fa9082a80cd.log](logs/QA-08-02-2026-11-28T05-15-58-736Z-a39170e6-f7b0-4a2d-8149-4fa9082a80cd.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html
- [ ] **RETEST · QA-08-03 · Mô phỏng 22 đội**
  - Trang/route và điều kiện: Engine · TEST LAB · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: 22 đội xoay cặp, seed mặc định → Nhánh adaptive xuống 16 đội, kết thúc giải và bất biến đạt
  - Kết quả thực tế: 22 đội, 44 VĐV, mở nhánh adaptive xuống 16 đội. Giải DONE và qua kiểm tra bất biến.
  - Lần gần nhất: 2026-11-28T05:15:58.648Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 3
  - Module/dependency: TournamentGraph, Engine
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`
  - Bug: — · Bằng chứng: [QA-08-03-2026-11-28T05-15-58-648Z-6c589642-fcec-4130-a576-f5f7e567a161.log](logs/QA-08-03-2026-11-28T05-15-58-648Z-6c589642-fcec-4130-a576-f5f7e567a161.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html
- [ ] **RETEST · QA-08-04 · Mô phỏng 32 đội**
  - Trang/route và điều kiện: Engine · TEST LAB · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: 32 đội xoay cặp, seed mặc định → Vòng double-triangle xuống 16 đội, kết thúc giải và bất biến đạt
  - Kết quả thực tế: 32 đội, 64 VĐV, vòng double-triangle xuống 16 đội. Giải DONE và qua kiểm tra bất biến.
  - Lần gần nhất: 2026-11-28T05:15:58.679Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 3
  - Module/dependency: TournamentGraph, Engine
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`
  - Bug: — · Bằng chứng: [QA-08-04-2026-11-28T05-15-58-679Z-7e9c3699-c624-40cc-9209-6498e4b817ad.log](logs/QA-08-04-2026-11-28T05-15-58-679Z-7e9c3699-c624-40cc-9209-6498e4b817ad.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html
- [ ] **RETEST · QA-08-05 · Khởi tạo theo quy mô được hỗ trợ**
  - Trang/route và điều kiện: Engine · TEST LAB · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Fixed 2–64 đội và rotate 4–64 đội, seed mặc định → Lập kế hoạch, đủ VĐV, có trận mở đầu và bất biến đạt
  - Kết quả thực tế: Tạo và kiểm tra trạng thái mở giải cho 124 cỡ/thể thức (fixed 2–64, rotate 4–64).
  - Lần gần nhất: 2026-11-28T05:17:28.889Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: TournamentGraph, Engine
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`
  - Bug: — · Bằng chứng: [QA-08-05-2026-11-28T05-17-28-889Z-e39c1918-82f4-42e4-bff7-957405c06e82.log](logs/QA-08-05-2026-11-28T05-17-28-889Z-e39c1918-82f4-42e4-bff7-957405c06e82.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html
- [ ] **RETEST · QA-08-06 · Hồi quy Engine và vận hành sau bốc thăm**
  - Trang/route và điều kiện: Engine và Vận hành · Wrangler local D1 và Chrome hoặc Node/SQLite
  - Dữ liệu và kỳ vọng: Ba nội dung × 16/22/32 đội; một giải thật QA 14 đội → Engine hoàn tất, Viewer xuất podium khớp D1
  - Kết quả thực tế: 9 mô phỏng Engine hoàn tất. Giải QA 14 đội ghi kết quả, qua các vòng và kết thúc qua API, podium khớp Viewer.
  - Lần gần nhất: 2026-12-09T18:27:42.153Z · Source: 2ac44e25a664-f495d6a374f4 · Số lần: 1
  - Module/dependency: src/worker/index.js, src/worker/athleteWorkflow.js, src/engine/tournamentEngine.js
  - Tệp/SHA-256: src/worker/index.js `e18c0eecbd0752f75c21d82a8edfa71a2873af908a54ba6cbdfe63fa8a5ccace`, src/worker/athleteWorkflow.js `8ee341c79e7915a5a1d888f3e0a633a68a7dc09df748bad7fbab9eecd7da1065`, src/engine/tournamentEngine.js `ac556049a2bc7aa0ddf36c5be3f0a561b600e89480fc52e8daa92bf66a2a7cd9`
  - Bug: — · Bằng chứng: [athlete-workflow-d1-qa.log](logs/athlete-workflow-d1-qa.log) · Automation: —
  - Lý do kiểm thử lại: SHA-256: src/worker/athleteWorkflow.js · Phạm vi chưa rõ: package-lock.json
- [ ] **NOT TESTED · QA-08-07 · Nghiệm thu toàn giải bằng giao diện**
  - Trang/route và điều kiện: BTC và Viewer · Wrangler local D1 và Chrome hoặc Node/SQLite
  - Dữ liệu và kỳ vọng: Ba nội dung × 16/22/32 đội → Đạt toàn bộ hành trình UI
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: src/components/pages/AthleteWorkflowPages.jsx, src/worker/index.js, src/worker/athleteWorkflow.js
  - Tệp/SHA-256: src/components/pages/AthleteWorkflowPages.jsx `—`, src/worker/index.js `—`, src/worker/athleteWorkflow.js `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: Chưa chạy hết ma trận UI. BUG-0007 P1 vẫn mở.
- [ ] **RETEST · QA-08-08 · Đôi nam và đôi nữ có VĐV dự bị đến chung cuộc**
  - Trang/route và điều kiện: D1 QA, Worker và Viewer · Wrangler local và Chrome; dùng Engine để vận hành qua API
  - Dữ liệu và kỳ vọng: 70 VĐV chung; mỗi nội dung đăng ký 33, 32 có mặt, 1 vắng, 2 dự bị ở danh sách chung → Mỗi nội dung tạo 16 đội, hoàn tất và xuất podium; dự bị và người vắng không vào bốc thăm
  - Kết quả thực tế: Hai nội dung hoàn tất 50 trận mỗi nội dung. Viewer khớp podium D1. Vắng và dự bị không được bốc thăm. Kiểm tra dùng chung sân ghi riêng BUG-0007.
  - Lần gần nhất: 2026-12-10T02:50:09.791Z · Source: c6e198a34f86-adcd0694b8f9 · Số lần: 1
  - Module/dependency: Athlete workflow, Tournament Engine, Viewer
  - Tệp/SHA-256: src/worker/athleteWorkflow.js `a4155a2b308a30a3c2c5b173ad11107c3f12bd6a7f5662ab94cff4b9f0cecefb`, src/worker/index.js `e18c0eecbd0752f75c21d82a8edfa71a2873af908a54ba6cbdfe63fa8a5ccace`, src/engine/tournamentEngine.js `ac556049a2bc7aa0ddf36c5be3f0a561b600e89480fc52e8daa92bf66a2a7cd9`, src/components/viewer/LiveViewer.jsx `2d19eec2a12cd9e3d0c77c5363d325291fda047827fe7fc5eac62bf2c1814dd7`
  - Bug: — · Bằng chứng: [nam-nu-reserves-e2e.json](logs/nam-nu-reserves-e2e.json), [viewer-nam.png](screenshots/nam-nu-reserves/viewer-nam.png), [viewer-nu.png](screenshots/nam-nu-reserves/viewer-nu.png) · Automation: —
  - Lý do kiểm thử lại: SHA-256: src/worker/athleteWorkflow.js · SHA-256: src/worker/index.js · Phạm vi chưa rõ: src/hooks/useTournamentStore.js

## QA-09 · Sơ đồ thi đấu

- [ ] **RETEST · QA-09-01 · Sơ đồ 16 đội và chi tiết nhánh**
  - Trang/route và điều kiện: Cây thi đấu · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Demo 16 đội → Nhánh và chi tiết tương ứng
  - Kết quả thực tế: DOM lịch sử ghi <body data-test="PASS"> (dist/branch-16.txt). Phạm vi theo assertion của fixture.
  - Lần gần nhất: — · Source: legacy-628b0919207a · Số lần: 1
  - Module/dependency: BracketRenderer
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: [legacy-branch-16.txt](evidence/legacy-branch-16.txt) · Automation: —
  - Lý do kiểm thử lại: Log cũ ghi PASS. Cần xác nhận trên source hiện tại.
- [ ] **RETEST · QA-09-02 · Sơ đồ giải 5 đội**
  - Trang/route và điều kiện: Cây thi đấu · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Giải 5 đội → Hiển thị giai đoạn mở đầu và các nhánh
  - Kết quả thực tế: DOM lịch sử ghi <body data-test="PASS"> (dist/branch-5.txt). Phạm vi theo assertion của fixture.
  - Lần gần nhất: — · Source: legacy-628b0919207a · Số lần: 1
  - Module/dependency: BracketRenderer
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: [legacy-branch-5.txt](evidence/legacy-branch-5.txt) · Automation: —
  - Lý do kiểm thử lại: Log cũ ghi PASS. Cần xác nhận trên source hiện tại.
- [ ] **NOT TESTED · QA-09-03 · Zoom, kéo, TV và in**
  - Trang/route và điều kiện: Cây thi đấu · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Cây có nhiều nút → Giữ được nội dung khi chuyển chế độ
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: BracketRenderer, CSS
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —
- [ ] **RETEST · QA-09-04 · Tên VĐV khi snapshot thiếu trình độ**
  - Trang/route và điều kiện: /viewer · Viewer dùng snapshot QA rút gọn
  - Dữ liệu và kỳ vọng: Snapshot 32 VĐV chỉ có playerId và name, mở sơ đồ và chi tiết vòng 2 → Tên vẫn hiển thị và không có chữ undefined cạnh tên
  - Kết quả thực tế: API QA trả 32 VĐV đều không có skillLevel. DOM Viewer hiện 120 thẻ đội; kiểm tra sơ đồ và hộp chi tiết vòng 2 đều có tên VĐV và không có chữ undefined.
  - Lần gần nhất: 2026-11-28T05:17:53.539Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: liveSnapshot, pair, displayTeam, drawBlock, Viewer Worker
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`, worker.mjs `f51bba0da61306d81763ae5a6775db24e6e0ee2105d2fd67b55319ca0a915b41`
  - Bug: BUG-0004 · Bằng chứng: [ui-QA-09-04-2026-11-28T05-17-53-539Z.json](logs/ui-QA-09-04-2026-11-28T05-17-53-539Z.json) · Automation: —
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html

## QA-10 · Nhập và chỉnh sửa kết quả

- [ ] **RETEST · QA-10-01 · Ghi đội thắng và tỷ số**
  - Trang/route và điều kiện: Vận hành · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Một trận đang chờ, tỷ số hợp lệ → Lưu đúng đội thắng và tỷ số
  - Kết quả thực tế: BTC lưu thành công; Viewer đổi 0/4 → 1/4. Chi tiết trận hiện 21-17, Đội 04 THẮNG vào chung kết và Đội 01 THUA xuống tranh hạng ba.
  - Lần gần nhất: 2026-11-28T05:21:21.855Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: Engine.result, validateScore
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`
  - Bug: — · Bằng chứng: [ui-QA-10-01-2026-11-28T05-21-21-855Z.json](logs/ui-QA-10-01-2026-11-28T05-21-21-855Z.json) · Automation: —
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html
- [ ] **RETEST · QA-10-02 · Sửa tỷ số và đổi đội thắng**
  - Trang/route và điều kiện: Vận hành · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Sửa trận có kết quả → Kết quả và nhánh phụ thuộc nhất quán
  - Kết quả thực tế: BTC và Viewer đều hiển thị 17-21 ở chi tiết trận; Đội 01 chuyển vào chung kết cùng Đội 03, Đội 04 chuyển xuống tranh hạng ba cùng Đội 02. Sửa lại 21-19, Đội 04 trở lại chung kết.
  - Lần gần nhất: 2026-11-28T05:21:21.855Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 1
  - Module/dependency: prepareResult, rebuildResult
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`
  - Bug: — · Bằng chứng: [ui-QA-10-02-2026-11-28T05-21-21-855Z.json](logs/ui-QA-10-02-2026-11-28T05-21-21-855Z.json) · Automation: —
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html

## QA-11 · Tính điểm và chuyển vòng

- [ ] **NOT TESTED · QA-11-01 · Cập nhật điểm và vòng**
  - Trang/route và điều kiện: Vận hành · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Hoàn tất một nhóm và vòng → Lượt sau và suất đi tiếp đúng
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: roundLedger, Engine
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —

## QA-12 · Đảo đồng đội

- [ ] **RETEST · QA-12-01 · Chờ đủ kết quả trước khi đảo**
  - Trang/route và điều kiện: Vận hành · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Hoàn thành từng trận cần thiết → Nút đảo chỉ mở khi đủ điều kiện
  - Kết quả thực tế: DOM lịch sử ghi <body data-test="PASS"> (dist/gated-rotation.txt). Phạm vi theo assertion của fixture.
  - Lần gần nhất: — · Source: legacy-f380205d18be · Số lần: 1
  - Module/dependency: waitingRotations
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: [legacy-gated-rotation.txt](evidence/legacy-gated-rotation.txt) · Automation: —
  - Lý do kiểm thử lại: Log cũ ghi PASS. Cần xác nhận trên source hiện tại.
- [ ] **RETEST · QA-12-02 · Đảo cặp thủ công**
  - Trang/route và điều kiện: Vận hành · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Mở đảo nhóm đủ điều kiện → Cặp mới hợp lệ và lượt mới mở
  - Kết quả thực tế: DOM lịch sử ghi <body data-test="PASS"> (dist/manual-rotation.txt). Phạm vi theo assertion của fixture.
  - Lần gần nhất: — · Source: legacy-2f7b740f318b · Số lần: 1
  - Module/dependency: rotate, showDrawLottery
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: [legacy-manual-rotation.txt](evidence/legacy-manual-rotation.txt) · Automation: —
  - Lý do kiểm thử lại: Log cũ ghi PASS. Cần xác nhận trên source hiện tại.
- [ ] **RETEST · QA-12-03 · Phục hồi và xác nhận đảo cặp của giải thật**
  - Trang/route và điều kiện: BTC → Vận hành/Cây thi đấu → Chi tiết bảng · Dữ liệu mẫu qua main.py --qa-local; xác minh trình duyệt, API và lưu trữ
  - Dữ liệu và kỳ vọng: Giải thật QA đã hoàn tất hai lượt; 8/16/22/32 đội và nhánh lẻ/miễn → Hiện điều kiện, bốc lại trước xác nhận, lập đúng hai trận cho bốn đội, giữ tỷ số đã ghi, không đảo nhóm hai đội
  - Kết quả thực tế: Sau 16 trận đã xác nhận, cả bốn nhóm WW/WL/LW/LL có bốn đội, không có trận và waitingRotations trả rỗng.
  - Lần gần nhất: 2026-11-28T05:34:27.017Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 1
  - Module/dependency: Engine, BracketRenderer, localStorage, Publisher, SQLite
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`, main.py `4d08fb0c166f9a484a074e0a64a33a817ab7704c62bc80f921dbf21121cce6cd`
  - Bug: BUG-0006 · Bằng chứng: [p0-rotation-before.json](logs/p0-rotation-before.json) · Automation: [rotation-p0.mjs](tests/rotation-p0.mjs)
  - Lý do kiểm thử lại: Firefox đã xác nhận đủ WW/WL/LW/LL, bốc lại và xếp hai trận cho mỗi nhóm ở cả ba giải 16 đội; chưa tái kiểm đủ phạm vi 8/22/32 và phục hồi giải cũ bằng trình duyệt.

## QA-13 · Điều hành sân

- [ ] **NOT TESTED · QA-13-01 · Thiết lập số hiệu sân và xếp lịch**
  - Trang/route và điều kiện: Lịch sân · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Số sân tùy chỉnh → Không trùng sân hoặc VĐV cùng thời điểm
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: schedule, saveCourtSettings
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —
- [ ] **RETEST · QA-13-02 · Bắt đầu trận**
  - Trang/route và điều kiện: Vận hành · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Trận chờ và trận đã bắt đầu → Chỉ trận hợp lệ chuyển đang đấu
  - Kết quả thực tế: Trận chờ chuyển sang đang đấu, lần bắt đầu thứ hai bị từ chối.
  - Lần gần nhất: 2026-11-28T05:15:58.764Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: Engine.start
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`
  - Bug: — · Bằng chứng: [QA-13-02-2026-11-28T05-15-58-764Z-9f247de4-0590-405c-bbcf-acd7b71b5070.log](logs/QA-13-02-2026-11-28T05-15-58-764Z-9f247de4-0590-405c-bbcf-acd7b71b5070.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html
- [ ] **NOT TESTED · QA-13-03 · Bốc thăm sân**
  - Trang/route và điều kiện: Lịch sân · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Demo và sân khả dụng → Trận nhận sân khả dụng
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: schedule, showDrawLottery
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —
- [ ] **FAIL · QA-13-04 · Lịch dùng chung ba nội dung, VĐV đăng ký chéo**
  - Trang/route và điều kiện: Lịch sân · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Ba giải thật 16 đội cùng số sân và hai VĐV mẫu tham dự chéo → Không có khoảng thời gian chồng lấn trên cùng sân hoặc với cùng VĐV
  - Kết quả thực tế: API của ba lịch mở màn có 24 cặp trùng sân và 1 cặp trùng VĐV. Engine lập lịch riêng theo từng state; không có bộ phân bổ sân hoặc hồ sơ VĐV dùng chung.
  - Lần gần nhất: 2026-11-28T06:43:09.635Z · Source: ca98bbdf9e17-619f2d868050 · Số lần: 1
  - Module/dependency: schedule, saveCourtSettings
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `e55b4864401f987dd84579bb67675ed3cb5cec8c53c157df37e863ad0f2389a5`
  - Bug: BUG-0007 · Bằng chứng: [full-e2e-interleaved-1795848046624.jsonl](traces/full-e2e-interleaved-1795848046624.jsonl), [shared-schedule.png](screenshots/full-e2e-interleaved-1795848046624/shared-schedule.png) · Automation: [full-e2e-firefox.mjs](tests/full-e2e-firefox.mjs)
  - Lý do kiểm thử lại: —
- [ ] **RETEST · QA-13-05 · Phân bổ sân riêng cho các nội dung**
  - Trang/route và điều kiện: Thiết lập, Bốc thăm, Worker và Viewer · Chrome và Wrangler D1 local; vận hành hai giải qua API
  - Dữ liệu và kỳ vọng: Đôi nam sân 3, 5, 7; đôi nữ sân 9; mỗi nội dung 16 đội → Chặn chọn trùng trên UI và API, lưu qua F5, khóa sau bốc thăm, lịch hoàn tất không trùng sân
  - Kết quả thực tế: Đạt Chrome, API và lịch sau 100 trận. Không có trận nào trùng sân giữa hai nội dung.
  - Lần gần nhất: 2026-12-10T02:57:24.655Z · Source: c6e198a34f86-f6c01b3356ab · Số lần: 1
  - Module/dependency: Phân bổ sân D1, Bốc thăm, Lịch sân
  - Tệp/SHA-256: src/App.jsx `0a8cda4b226f2f08a1009ff4b0713468f472ff6cdb77ebf6172a3ad909586d0e`, src/components/pages/CourtAllocation.jsx `2cfc29d97333a105d8445a11deb4a39a4d92781e679d05fb4a590c4bfd0dd4e9`, src/components/pages/SetupPage.jsx `f8c2e1d1dd7511c983d9ac985cb9d822e5c7547da9cb32e60e74402fccce54c4`, src/worker/athleteWorkflow.js `1ac6d6110ca98b3374c8cad0d61cea045eeae75114278ec64b874ffe5b19652c`, src/worker/index.js `acc8e7a3486cd7dbeb56d5b4ead2f796adc5c053df8c2f539308eb52b47385b4`
  - Bug: — · Bằng chứng: [court-allocation-qa.json](logs/court-allocation-qa.json) · Automation: —
  - Lý do kiểm thử lại: SHA-256: src/App.jsx · SHA-256: src/components/pages/SetupPage.jsx · SHA-256: src/worker/athleteWorkflow.js

## QA-14 · Xác định thứ hạng và vô địch

- [ ] **RETEST · QA-14-01 · Xếp hạng và podium**
  - Trang/route và điều kiện: Kết quả chung cuộc · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Chạy hết giải 16 đội → Có đủ danh hiệu theo thể thức
  - Kết quả thực tế: Ba nội dung đều có nhất, nhì, ba và hạng tư trên Viewer, đối chiếu tên VĐV và dữ liệu giải.
  - Lần gần nhất: 2026-11-28T06:43:09.635Z · Source: ca98bbdf9e17-619f2d868050 · Số lần: 1
  - Module/dependency: podium, Engine
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `e55b4864401f987dd84579bb67675ed3cb5cec8c53c157df37e863ad0f2389a5`
  - Bug: — · Bằng chứng: [full-e2e-verify-1795848139417.jsonl](traces/full-e2e-verify-1795848139417.jsonl), [viewer-final-nam.png](screenshots/full-e2e-verify-1795848139417/viewer-final-nam.png), [viewer-final-mixed.png](screenshots/full-e2e-verify-1795848139417/viewer-final-mixed.png), [viewer-final-nữ.png](screenshots/full-e2e-verify-1795848139417/viewer-final-nu%CC%9B%CC%83.png) · Automation: —
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html · Phạm vi chưa rõ: db.sql, index.html, package-lock.json, package.json, schema.sql, src/App.jsx, src/components/auth/LoginPage.jsx, src/components/bracket/BracketHelpers.jsx, src/components/bracket/LayerTree.jsx, src/components/bracket/ReferenceBoard.jsx, src/components/bracket/WholeBracket.jsx, src/components/common/LatestResult.jsx, src/components/common/LiveTimer.jsx, src/components/common/MatchCard.jsx, src/components/common/Podium.jsx, src/components/common/RoundStandings.jsx, src/components/common/TeamBadge.jsx, src/components/layout/Header.jsx, src/components/layout/Navigation.jsx, src/components/layout/StatusBanner.jsx, src/components/modals/DeleteTournamentModal.jsx, src/components/modals/DrawLotteryModal.jsx, src/components/modals/NodeDetailModal.jsx, src/components/modals/ResultEditorModal.jsx, src/components/modals/RoundRosterModal.jsx, src/components/pages/CourtsPage.jsx, src/components/pages/ExportPage.jsx, src/components/pages/GraphPage.jsx, src/components/pages/LabPage.jsx, src/components/pages/OperationsPage.jsx, src/components/pages/OverviewPage.jsx, src/components/pages/SetupPage.jsx, src/components/viewer/LiveViewer.jsx, src/engine/constants.js, src/engine/tournamentEngine.js, src/hooks/useLiveViewer.js, src/hooks/useTournamentStore.js, src/main.jsx, src/services/authService.js, src/services/liveSyncService.js, src/services/storageService.js, src/styles/app.css, src/utils/formatters.js, src/utils/svgConnectors.js, src/worker/crypto.js, src/worker/index.js, vite.config.js

## QA-15 · Lưu và khôi phục giải

- [ ] **NOT TESTED · QA-15-01 · Khôi phục sau tải lại trang**
  - Trang/route và điều kiện: / · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Tạo giải mẫu và reload → Giữ dữ liệu và nội dung giải đã lưu
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: localStorage, save
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —
- [ ] **NOT TESTED · QA-15-02 · Hoàn tác kết quả cuối**
  - Trang/route và điều kiện: Dữ liệu · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Nhập kết quả làm phát sinh trận → Hoàn tác kết quả và trận phụ thuộc
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: save, undo
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —

## QA-16 · Import và Export

- [ ] **NOT TESTED · QA-16-01 · Vòng khứ hồi JSON**
  - Trang/route và điều kiện: Dữ liệu · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Xuất, tải và nhập JSON mẫu → Khôi phục giải tương đương
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: download, import, Engine.verify
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —
- [ ] **NOT TESTED · QA-16-02 · Xuất CSV trận**
  - Trang/route và điều kiện: Dữ liệu · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Giải có kết quả → Header, sân, đội thắng và dấu tiếng Việt đúng
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: download, csv
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —

## QA-17 · Backend và API

- [ ] **RETEST · QA-17-01 · Đọc snapshot và ETag**
  - Trang/route và điều kiện: /api/live · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: R2 giả lập rỗng rồi có bản ghi → 200, nội dung hợp lệ và 304 khi ETag khớp
  - Kết quả thực tế: Đọc rỗng 200, đọc snapshot 200 và trả 304 khi ETag trùng.
  - Lần gần nhất: 2026-11-28T05:17:28.754Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: Worker, R2
  - Tệp/SHA-256: worker.mjs `f51bba0da61306d81763ae5a6775db24e6e0ee2105d2fd67b55319ca0a915b41`, .openai/hosting.json `444ae995f92483aa2be162bbc229f4590400270378a7590bea7969e89cb3ac9a`
  - Bug: — · Bằng chứng: [QA-17-01-2026-11-28T05-17-28-754Z-c714456f-58c6-4022-9801-80b12dadffcb.log](logs/QA-17-01-2026-11-28T05-17-28-754Z-c714456f-58c6-4022-9801-80b12dadffcb.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: worker.mjs · Phạm vi chưa rõ: db.sql, index.html, package-lock.json, package.json, schema.sql, src/App.jsx, src/components/auth/LoginPage.jsx, src/components/bracket/BracketHelpers.jsx, src/components/bracket/LayerTree.jsx, src/components/bracket/ReferenceBoard.jsx, src/components/bracket/WholeBracket.jsx, src/components/common/LatestResult.jsx, src/components/common/LiveTimer.jsx, src/components/common/MatchCard.jsx, src/components/common/Podium.jsx, src/components/common/RoundStandings.jsx, src/components/common/TeamBadge.jsx, src/components/layout/Header.jsx, src/components/layout/Navigation.jsx, src/components/layout/StatusBanner.jsx, src/components/modals/DeleteTournamentModal.jsx, src/components/modals/DrawLotteryModal.jsx, src/components/modals/NodeDetailModal.jsx, src/components/modals/ResultEditorModal.jsx, src/components/modals/RoundRosterModal.jsx, src/components/pages/CourtsPage.jsx, src/components/pages/ExportPage.jsx, src/components/pages/GraphPage.jsx, src/components/pages/LabPage.jsx, src/components/pages/OperationsPage.jsx, src/components/pages/OverviewPage.jsx, src/components/pages/SetupPage.jsx, src/components/viewer/LiveViewer.jsx, src/engine/constants.js, src/engine/tournamentEngine.js, src/hooks/useLiveViewer.js, src/hooks/useTournamentStore.js, src/main.jsx, src/services/authService.js, src/services/liveSyncService.js, src/services/storageService.js, src/styles/app.css, src/utils/formatters.js, src/utils/svgConnectors.js, src/worker/crypto.js, src/worker/index.js, vite.config.js
- [ ] **RETEST · QA-17-02 · Nhận snapshot tại BTC**
  - Trang/route và điều kiện: /admin/sync · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: POST hợp lệ từ trang BTC → 202 và lưu snapshot
  - Kết quả thực tế: BTC POST snapshot mẫu nhận 202. Endpoint đọc của Viewer trả đúng snapshot từng byte.
  - Lần gần nhất: 2026-11-28T05:15:58.564Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: Python HTTP, SQLite
  - Tệp/SHA-256: main.py `4d08fb0c166f9a484a074e0a64a33a817ab7704c62bc80f921dbf21121cce6cd`, Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`
  - Bug: — · Bằng chứng: [QA-17-02-2026-11-28T05-15-58-564Z-552b2a29-758a-43fa-9eaf-1f40b103053d.log](logs/QA-17-02-2026-11-28T05-15-58-564Z-552b2a29-758a-43fa-9eaf-1f40b103053d.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html
- [ ] **BLOCKED · QA-17-03 · Đối chiếu migration trên Cloudflare production**
  - Trang/route và điều kiện: D1 production · Wrangler local D1 và Chrome hoặc Node/SQLite
  - Dữ liệu và kỳ vọng: Schema và migrations trên D1 production → Xác nhận migration và khả năng triển khai
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: migrations/0001_athlete_workflow.sql, src/worker/index.js
  - Tệp/SHA-256: migrations/0001_athlete_workflow.sql `—`, src/worker/index.js `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: Wrangler chưa đăng nhập Cloudflare.

## QA-18 · Database

- [ ] **RETEST · QA-18-01 · Lưu qua restart và tăng revision**
  - Trang/route và điều kiện: SQLite publisher · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Ghi hai snapshot vào DB tạm → Revision tăng và snapshot mới còn sau restart
  - Kết quả thực tế: Queued revisions 1 and 2. A separate Python process read revision 2, latest snapshot and pending state.
  - Lần gần nhất: 2026-11-28T04:10:53.600Z · Source: ca98bbdf9e17-2bbd7a1c9eb8 · Số lần: 1
  - Module/dependency: SQLite, Publisher
  - Tệp/SHA-256: main.py `4d08fb0c166f9a484a074e0a64a33a817ab7704c62bc80f921dbf21121cce6cd`
  - Bug: — · Bằng chứng: [QA-18-01-2026-11-28T04-10-53-600Z-60d620fa-3ac9-4fd5-815a-05734bfee1e5.log](logs/QA-18-01-2026-11-28T04-10-53-600Z-60d620fa-3ac9-4fd5-815a-05734bfee1e5.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: main.py · Phạm vi chưa rõ: db.sql, index.html, package-lock.json, package.json, schema.sql, src/App.jsx, src/components/auth/LoginPage.jsx, src/components/bracket/BracketHelpers.jsx, src/components/bracket/LayerTree.jsx, src/components/bracket/ReferenceBoard.jsx, src/components/bracket/WholeBracket.jsx, src/components/common/LatestResult.jsx, src/components/common/LiveTimer.jsx, src/components/common/MatchCard.jsx, src/components/common/Podium.jsx, src/components/common/RoundStandings.jsx, src/components/common/TeamBadge.jsx, src/components/layout/Header.jsx, src/components/layout/Navigation.jsx, src/components/layout/StatusBanner.jsx, src/components/modals/DeleteTournamentModal.jsx, src/components/modals/DrawLotteryModal.jsx, src/components/modals/NodeDetailModal.jsx, src/components/modals/ResultEditorModal.jsx, src/components/modals/RoundRosterModal.jsx, src/components/pages/CourtsPage.jsx, src/components/pages/ExportPage.jsx, src/components/pages/GraphPage.jsx, src/components/pages/LabPage.jsx, src/components/pages/OperationsPage.jsx, src/components/pages/OverviewPage.jsx, src/components/pages/SetupPage.jsx, src/components/viewer/LiveViewer.jsx, src/engine/constants.js, src/engine/tournamentEngine.js, src/hooks/useLiveViewer.js, src/hooks/useTournamentStore.js, src/main.jsx, src/services/authService.js, src/services/liveSyncService.js, src/services/storageService.js, src/styles/app.css, src/utils/formatters.js, src/utils/svgConnectors.js, src/worker/crypto.js, src/worker/index.js, vite.config.js
- [ ] **RETEST · QA-18-02 · Ghi và đọc snapshot**
  - Trang/route và điều kiện: R2 live.json · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Bucket giả lập với dữ liệu mẫu → PUT 204 và GET trả dữ liệu vừa lưu
  - Kết quả thực tế: Adapter R2 giả lập nhận ghi 204 và đọc lại snapshot giống từng byte.
  - Lần gần nhất: 2026-11-28T05:17:28.809Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: Worker, R2
  - Tệp/SHA-256: worker.mjs `f51bba0da61306d81763ae5a6775db24e6e0ee2105d2fd67b55319ca0a915b41`, .openai/hosting.json `444ae995f92483aa2be162bbc229f4590400270378a7590bea7969e89cb3ac9a`
  - Bug: — · Bằng chứng: [QA-18-02-2026-11-28T05-17-28-809Z-2ff36ac5-397e-4b02-bf3e-eafb3e825b62.log](logs/QA-18-02-2026-11-28T05-17-28-809Z-2ff36ac5-397e-4b02-bf3e-eafb3e825b62.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: worker.mjs · Phạm vi chưa rõ: db.sql, index.html, package-lock.json, package.json, schema.sql, src/App.jsx, src/components/auth/LoginPage.jsx, src/components/bracket/BracketHelpers.jsx, src/components/bracket/LayerTree.jsx, src/components/bracket/ReferenceBoard.jsx, src/components/bracket/WholeBracket.jsx, src/components/common/LatestResult.jsx, src/components/common/LiveTimer.jsx, src/components/common/MatchCard.jsx, src/components/common/Podium.jsx, src/components/common/RoundStandings.jsx, src/components/common/TeamBadge.jsx, src/components/layout/Header.jsx, src/components/layout/Navigation.jsx, src/components/layout/StatusBanner.jsx, src/components/modals/DeleteTournamentModal.jsx, src/components/modals/DrawLotteryModal.jsx, src/components/modals/NodeDetailModal.jsx, src/components/modals/ResultEditorModal.jsx, src/components/modals/RoundRosterModal.jsx, src/components/pages/CourtsPage.jsx, src/components/pages/ExportPage.jsx, src/components/pages/GraphPage.jsx, src/components/pages/LabPage.jsx, src/components/pages/OperationsPage.jsx, src/components/pages/OverviewPage.jsx, src/components/pages/SetupPage.jsx, src/components/viewer/LiveViewer.jsx, src/engine/constants.js, src/engine/tournamentEngine.js, src/hooks/useLiveViewer.js, src/hooks/useTournamentStore.js, src/main.jsx, src/services/authService.js, src/services/liveSyncService.js, src/services/storageService.js, src/styles/app.css, src/utils/formatters.js, src/utils/svgConnectors.js, src/worker/crypto.js, src/worker/index.js, vite.config.js

## QA-19 · Đồng bộ realtime

- [ ] **NOT TESTED · QA-19-01 · Viewer nhận và đổi nội dung**
  - Trang/route và điều kiện: /viewer · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Nam, nữ, hỗn hợp cùng snapshot → Viewer render đúng nội dung và thay đổi mới
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: refreshLive, selectLiveEvent
  - Tệp/SHA-256: worker.mjs `—`, .openai/hosting.json `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —
- [ ] **RETEST · QA-19-02 · Đồng bộ BTC đến viewer local**
  - Trang/route và điều kiện: /admin/sync → /viewer · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Hai tab QA, sửa kết quả → Viewer thấy thay đổi sau chu kỳ cập nhật
  - Kết quả thực tế: Viewer tự đổi 0/4 → 1/4 và cập nhật nhánh chung kết khi đổi đội thắng mà không reload. Chi tiết mở lại hiện 17-21 rồi 21-19 cùng đội thắng đúng. Popup đang mở là ca riêng QA-19-03.
  - Lần gần nhất: 2026-11-28T05:21:21.855Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: Python, SQLite, fetch
  - Tệp/SHA-256: main.py `4d08fb0c166f9a484a074e0a64a33a817ab7704c62bc80f921dbf21121cce6cd`, Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`
  - Bug: — · Bằng chứng: [ui-QA-19-02-2026-11-28T05-21-21-855Z.json](logs/ui-QA-19-02-2026-11-28T05-21-21-855Z.json) · Automation: —
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html
- [ ] **RETEST · QA-19-03 · Tự cập nhật popup chi tiết trận đang mở**
  - Trang/route và điều kiện: /viewer · Hai tab trên máy chủ QA; chi tiết bán kết Viewer đã mở trước khi sửa kết quả
  - Dữ liệu và kỳ vọng: Trận 1 từ 17-21, Đội 01 thắng, sang 21-19, Đội 04 thắng → Popup đang mở cập nhật tỷ số và nhãn thắng/thua sau khi sơ đồ nhận kết quả mới
  - Kết quả thực tế: Popup mở sẵn cập nhật cả tỷ số và đội thắng, khớp Viewer API sau sửa kết quả.
  - Lần gần nhất: 2026-11-28T06:43:09.635Z · Source: ca98bbdf9e17-619f2d868050 · Số lần: 2
  - Module/dependency: refreshLive, renderLive, BracketRenderer.showReferenceDetail
  - Tệp/SHA-256: main.py `4d08fb0c166f9a484a074e0a64a33a817ab7704c62bc80f921dbf21121cce6cd`, Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `e55b4864401f987dd84579bb67675ed3cb5cec8c53c157df37e863ad0f2389a5`
  - Bug: — · Bằng chứng: [full-e2e-full-1795847922106.jsonl](traces/full-e2e-full-1795847922106.jsonl), [viewer-before-edit.png](screenshots/full-e2e-full-1795847922106/viewer-before-edit.png), [viewer-after-edit.png](screenshots/full-e2e-full-1795847922106/viewer-after-edit.png) · Automation: —
  - Lý do kiểm thử lại: SHA-256: main.py · SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html · Phạm vi chưa rõ: db.sql, index.html, package-lock.json, package.json, schema.sql, src/App.jsx, src/components/auth/LoginPage.jsx, src/components/bracket/BracketHelpers.jsx, src/components/bracket/LayerTree.jsx, src/components/bracket/ReferenceBoard.jsx, src/components/bracket/WholeBracket.jsx, src/components/common/LatestResult.jsx, src/components/common/LiveTimer.jsx, src/components/common/MatchCard.jsx, src/components/common/Podium.jsx, src/components/common/RoundStandings.jsx, src/components/common/TeamBadge.jsx, src/components/layout/Header.jsx, src/components/layout/Navigation.jsx, src/components/layout/StatusBanner.jsx, src/components/modals/DeleteTournamentModal.jsx, src/components/modals/DrawLotteryModal.jsx, src/components/modals/NodeDetailModal.jsx, src/components/modals/ResultEditorModal.jsx, src/components/modals/RoundRosterModal.jsx, src/components/pages/CourtsPage.jsx, src/components/pages/ExportPage.jsx, src/components/pages/GraphPage.jsx, src/components/pages/LabPage.jsx, src/components/pages/OperationsPage.jsx, src/components/pages/OverviewPage.jsx, src/components/pages/SetupPage.jsx, src/components/viewer/LiveViewer.jsx, src/engine/constants.js, src/engine/tournamentEngine.js, src/hooks/useLiveViewer.js, src/hooks/useTournamentStore.js, src/main.jsx, src/services/authService.js, src/services/liveSyncService.js, src/services/storageService.js, src/styles/app.css, src/utils/formatters.js, src/utils/svgConnectors.js, src/worker/crypto.js, src/worker/index.js, vite.config.js

## QA-20 · Hiệu năng

- [ ] **NOT TESTED · QA-20-01 · Mô phỏng hàng loạt**
  - Trang/route và điều kiện: TEST LAB · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: 100 giải với seed liên tiếp → Báo số hoàn thành, lỗi, thời gian và dừng được
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: Engine, batch
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —
- [ ] **NOT TESTED · QA-20-02 · Render giải lớn**
  - Trang/route và điều kiện: Sơ đồ toàn giải · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Nhiều vòng, desktop và di động → Đo thời gian render và độ phản hồi
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: BracketRenderer, CSS
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —

## QA-21 · Bảo mật

- [ ] **RETEST · QA-21-01 · Kiểm tra quyền ghi thông thường**
  - Trang/route và điều kiện: /api/live · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Không có khóa và khóa QA đúng → Từ chối yêu cầu thiếu khóa, ghi hợp lệ với khóa QA
  - Kết quả thực tế: Worker trả 403 khi thiếu khóa và 204 với khóa mẫu đúng.
  - Lần gần nhất: 2026-11-28T05:17:28.837Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: Worker, Web Crypto, R2
  - Tệp/SHA-256: worker.mjs `f51bba0da61306d81763ae5a6775db24e6e0ee2105d2fd67b55319ca0a915b41`, .openai/hosting.json `444ae995f92483aa2be162bbc229f4590400270378a7590bea7969e89cb3ac9a`
  - Bug: — · Bằng chứng: [QA-21-01-2026-11-28T05-17-28-837Z-174a52c2-13e6-4acd-9f31-518f6657653a.log](logs/QA-21-01-2026-11-28T05-17-28-837Z-174a52c2-13e6-4acd-9f31-518f6657653a.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: worker.mjs · Phạm vi chưa rõ: db.sql, index.html, package-lock.json, package.json, schema.sql, src/App.jsx, src/components/auth/LoginPage.jsx, src/components/bracket/BracketHelpers.jsx, src/components/bracket/LayerTree.jsx, src/components/bracket/ReferenceBoard.jsx, src/components/bracket/WholeBracket.jsx, src/components/common/LatestResult.jsx, src/components/common/LiveTimer.jsx, src/components/common/MatchCard.jsx, src/components/common/Podium.jsx, src/components/common/RoundStandings.jsx, src/components/common/TeamBadge.jsx, src/components/layout/Header.jsx, src/components/layout/Navigation.jsx, src/components/layout/StatusBanner.jsx, src/components/modals/DeleteTournamentModal.jsx, src/components/modals/DrawLotteryModal.jsx, src/components/modals/NodeDetailModal.jsx, src/components/modals/ResultEditorModal.jsx, src/components/modals/RoundRosterModal.jsx, src/components/pages/CourtsPage.jsx, src/components/pages/ExportPage.jsx, src/components/pages/GraphPage.jsx, src/components/pages/LabPage.jsx, src/components/pages/OperationsPage.jsx, src/components/pages/OverviewPage.jsx, src/components/pages/SetupPage.jsx, src/components/viewer/LiveViewer.jsx, src/engine/constants.js, src/engine/tournamentEngine.js, src/hooks/useLiveViewer.js, src/hooks/useTournamentStore.js, src/main.jsx, src/services/authService.js, src/services/liveSyncService.js, src/services/storageService.js, src/styles/app.css, src/utils/formatters.js, src/utils/svgConnectors.js, src/worker/crypto.js, src/worker/index.js, vite.config.js
- [ ] **NOT TESTED · QA-21-02 · Viewer chỉ đọc**
  - Trang/route và điều kiện: /viewer · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Mở giao diện công khai → Không có nút sửa giải hoặc nhập khóa
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: viewer, renderLive
  - Tệp/SHA-256: worker.mjs `—`, .openai/hosting.json `—`, Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —

## QA-22 · Xử lý lỗi

- [ ] **NOT TESTED · QA-22-01 · JSON nhập không hợp lệ**
  - Trang/route và điều kiện: Dữ liệu · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: File JSON hỏng hoặc schema sai → Hiện lỗi và giữ dữ liệu hiện tại
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: import, Engine.verify
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —
- [ ] **RETEST · QA-22-02 · Từ chối snapshot sai schema**
  - Trang/route và điều kiện: /api/live · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: JSON mẫu thiếu trường bắt buộc → 400 và giữ snapshot
  - Kết quả thực tế: Worker trả 400 cho snapshot sai schema và giữ nguyên bản ghi trước đó.
  - Lần gần nhất: 2026-11-28T05:17:28.862Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: Worker, R2
  - Tệp/SHA-256: worker.mjs `f51bba0da61306d81763ae5a6775db24e6e0ee2105d2fd67b55319ca0a915b41`, .openai/hosting.json `444ae995f92483aa2be162bbc229f4590400270378a7590bea7969e89cb3ac9a`
  - Bug: — · Bằng chứng: [QA-22-02-2026-11-28T05-17-28-862Z-6f13fc6d-3886-4493-8842-f5bf4c3e80af.log](logs/QA-22-02-2026-11-28T05-17-28-862Z-6f13fc6d-3886-4493-8842-f5bf4c3e80af.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: worker.mjs · Phạm vi chưa rõ: db.sql, index.html, package-lock.json, package.json, schema.sql, src/App.jsx, src/components/auth/LoginPage.jsx, src/components/bracket/BracketHelpers.jsx, src/components/bracket/LayerTree.jsx, src/components/bracket/ReferenceBoard.jsx, src/components/bracket/WholeBracket.jsx, src/components/common/LatestResult.jsx, src/components/common/LiveTimer.jsx, src/components/common/MatchCard.jsx, src/components/common/Podium.jsx, src/components/common/RoundStandings.jsx, src/components/common/TeamBadge.jsx, src/components/layout/Header.jsx, src/components/layout/Navigation.jsx, src/components/layout/StatusBanner.jsx, src/components/modals/DeleteTournamentModal.jsx, src/components/modals/DrawLotteryModal.jsx, src/components/modals/NodeDetailModal.jsx, src/components/modals/ResultEditorModal.jsx, src/components/modals/RoundRosterModal.jsx, src/components/pages/CourtsPage.jsx, src/components/pages/ExportPage.jsx, src/components/pages/GraphPage.jsx, src/components/pages/LabPage.jsx, src/components/pages/OperationsPage.jsx, src/components/pages/OverviewPage.jsx, src/components/pages/SetupPage.jsx, src/components/viewer/LiveViewer.jsx, src/engine/constants.js, src/engine/tournamentEngine.js, src/hooks/useLiveViewer.js, src/hooks/useTournamentStore.js, src/main.jsx, src/services/authService.js, src/services/liveSyncService.js, src/services/storageService.js, src/styles/app.css, src/utils/formatters.js, src/utils/svgConnectors.js, src/worker/crypto.js, src/worker/index.js, vite.config.js

## QA-23 · Khả năng phục hồi

- [ ] **RETEST · QA-23-01 · Thử lại sau mất kết nối**
  - Trang/route và điều kiện: Publisher · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Endpoint QA trả lỗi rồi hoạt động → Snapshot pending được gửi lại
  - Kết quả thực tế: Observed pending after 503, then automatic retry succeeded with the original snapshot.
  - Lần gần nhất: 2026-11-28T04:12:14.796Z · Source: ca98bbdf9e17-2bbd7a1c9eb8 · Số lần: 3
  - Module/dependency: Publisher, urllib, SQLite
  - Tệp/SHA-256: main.py `4d08fb0c166f9a484a074e0a64a33a817ab7704c62bc80f921dbf21121cce6cd`
  - Bug: — · Bằng chứng: [QA-23-01-2026-11-28T04-12-14-796Z-de165317-668d-4fb8-b749-a6ec79d4e1e3.log](logs/QA-23-01-2026-11-28T04-12-14-796Z-de165317-668d-4fb8-b749-a6ec79d4e1e3.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: main.py · Phạm vi chưa rõ: db.sql, index.html, package-lock.json, package.json, schema.sql, src/App.jsx, src/components/auth/LoginPage.jsx, src/components/bracket/BracketHelpers.jsx, src/components/bracket/LayerTree.jsx, src/components/bracket/ReferenceBoard.jsx, src/components/bracket/WholeBracket.jsx, src/components/common/LatestResult.jsx, src/components/common/LiveTimer.jsx, src/components/common/MatchCard.jsx, src/components/common/Podium.jsx, src/components/common/RoundStandings.jsx, src/components/common/TeamBadge.jsx, src/components/layout/Header.jsx, src/components/layout/Navigation.jsx, src/components/layout/StatusBanner.jsx, src/components/modals/DeleteTournamentModal.jsx, src/components/modals/DrawLotteryModal.jsx, src/components/modals/NodeDetailModal.jsx, src/components/modals/ResultEditorModal.jsx, src/components/modals/RoundRosterModal.jsx, src/components/pages/CourtsPage.jsx, src/components/pages/ExportPage.jsx, src/components/pages/GraphPage.jsx, src/components/pages/LabPage.jsx, src/components/pages/OperationsPage.jsx, src/components/pages/OverviewPage.jsx, src/components/pages/SetupPage.jsx, src/components/viewer/LiveViewer.jsx, src/engine/constants.js, src/engine/tournamentEngine.js, src/hooks/useLiveViewer.js, src/hooks/useTournamentStore.js, src/main.jsx, src/services/authService.js, src/services/liveSyncService.js, src/services/storageService.js, src/styles/app.css, src/utils/formatters.js, src/utils/svgConnectors.js, src/worker/crypto.js, src/worker/index.js, vite.config.js
- [ ] **NOT TESTED · QA-23-02 · Phục hồi sau lỗi đọc**
  - Trang/route và điều kiện: /viewer · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Backend QA ngắt rồi trả snapshot → Viewer hiển thị lại snapshot mới
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: refreshLive, fetch
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —

## QA-24 · Kiểm thử End-to-End

- [ ] **RETEST · QA-24-01 · Luồng BTC đến công bố vô địch**
  - Trang/route và điều kiện: / → /viewer · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Giải mẫu ở chế độ QA → Tạo, đấu, lưu và công bố kết quả
  - Kết quả thực tế: Tạo và hoàn thành cả ba nội dung 16 đội bằng thao tác BTC. Cả ba xếp hạng Viewer khớp API. Luồng xen kẽ hoàn tất nhưng có lỗi lịch dùng chung ghi riêng QA-13-04.
  - Lần gần nhất: 2026-11-28T06:43:09.635Z · Source: ca98bbdf9e17-619f2d868050 · Số lần: 1
  - Module/dependency: UI, Engine, Python, SQLite
  - Tệp/SHA-256: main.py `4d08fb0c166f9a484a074e0a64a33a817ab7704c62bc80f921dbf21121cce6cd`, Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `e55b4864401f987dd84579bb67675ed3cb5cec8c53c157df37e863ad0f2389a5`
  - Bug: — · Bằng chứng: [full-e2e-acceptance.json](traces/full-e2e-acceptance.json), [full-e2e-full-1795847922106.jsonl](traces/full-e2e-full-1795847922106.jsonl), [full-e2e-interleaved-1795848046624.jsonl](traces/full-e2e-interleaved-1795848046624.jsonl), [full-e2e-verify-1795848139417.jsonl](traces/full-e2e-verify-1795848139417.jsonl) · Automation: —
  - Lý do kiểm thử lại: SHA-256: main.py · SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html · Phạm vi chưa rõ: db.sql, index.html, package-lock.json, package.json, schema.sql, src/App.jsx, src/components/auth/LoginPage.jsx, src/components/bracket/BracketHelpers.jsx, src/components/bracket/LayerTree.jsx, src/components/bracket/ReferenceBoard.jsx, src/components/bracket/WholeBracket.jsx, src/components/common/LatestResult.jsx, src/components/common/LiveTimer.jsx, src/components/common/MatchCard.jsx, src/components/common/Podium.jsx, src/components/common/RoundStandings.jsx, src/components/common/TeamBadge.jsx, src/components/layout/Header.jsx, src/components/layout/Navigation.jsx, src/components/layout/StatusBanner.jsx, src/components/modals/DeleteTournamentModal.jsx, src/components/modals/DrawLotteryModal.jsx, src/components/modals/NodeDetailModal.jsx, src/components/modals/ResultEditorModal.jsx, src/components/modals/RoundRosterModal.jsx, src/components/pages/CourtsPage.jsx, src/components/pages/ExportPage.jsx, src/components/pages/GraphPage.jsx, src/components/pages/LabPage.jsx, src/components/pages/OperationsPage.jsx, src/components/pages/OverviewPage.jsx, src/components/pages/SetupPage.jsx, src/components/viewer/LiveViewer.jsx, src/engine/constants.js, src/engine/tournamentEngine.js, src/hooks/useLiveViewer.js, src/hooks/useTournamentStore.js, src/main.jsx, src/services/authService.js, src/services/liveSyncService.js, src/services/storageService.js, src/styles/app.css, src/utils/formatters.js, src/utils/svgConnectors.js, src/worker/crypto.js, src/worker/index.js, vite.config.js

## QA-25 · Kiểm thử hồi quy

- [ ] **RETEST · QA-25-01 · Smoke Engine và API viewer**
  - Trang/route và điều kiện: / và /api/live · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Giải mặc định, public viewer và bucket giả lập → Giải kết thúc, route viewer và API đọc được
  - Kết quả thực tế: Engine hoàn tất 52 trận. Worker phục vụ HTML viewer và API đọc trả 200.
  - Lần gần nhất: 2026-11-28T05:15:58.620Z · Source: ca98bbdf9e17-f4365fe86ab2 · Số lần: 2
  - Module/dependency: Engine, Worker
  - Tệp/SHA-256: worker.mjs `f51bba0da61306d81763ae5a6775db24e6e0ee2105d2fd67b55319ca0a915b41`, .openai/hosting.json `444ae995f92483aa2be162bbc229f4590400270378a7590bea7969e89cb3ac9a`, Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `4cebce65b63d39a2d6faaae3d63c611f8631adc9ec47c2d42c998ac917d85b38`
  - Bug: — · Bằng chứng: [QA-25-01-2026-11-28T05-15-58-620Z-91e80ddd-2b37-4da7-8821-7a0fbab27890.log](logs/QA-25-01-2026-11-28T05-15-58-620Z-91e80ddd-2b37-4da7-8821-7a0fbab27890.log) · Automation: [run-smoke.mjs](run-smoke.mjs)
  - Lý do kiểm thử lại: SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html
- [ ] **RETEST · QA-25-02 · Migration, bảo toàn dữ liệu và đóng gói Worker**
  - Trang/route và điều kiện: Wrangler local, SQLite và build · Wrangler local D1 và Chrome hoặc Node/SQLite
  - Dữ liệu và kỳ vọng: Schema hiện tại, migration bổ sung, audit lỗi → Dữ liệu cũ giữ nguyên, lỗi audit rollback cùng thao tác
  - Kết quả thực tế: Wrangler local áp dụng migration và deploy dry-run. SQLite kiểm tra migration lặp và rollback nguyên tử.
  - Lần gần nhất: 2026-12-09T18:27:42.153Z · Source: 2ac44e25a664-f495d6a374f4 · Số lần: 1
  - Module/dependency: migrations/0001_athlete_workflow.sql, src/worker/athleteWorkflow.js, package.json
  - Tệp/SHA-256: migrations/0001_athlete_workflow.sql `f9f3820a68e483e1e0aebc24f4041e825578f72b125424d249a5bba185c719e9`, src/worker/athleteWorkflow.js `8ee341c79e7915a5a1d888f3e0a633a68a7dc09df748bad7fbab9eecd7da1065`, package.json `2d6c7c7336979e7098fec70153650f9e69b24d6403bdb96a1736e748c287fc5b`
  - Bug: — · Bằng chứng: [athlete-workflow-d1-qa.log](logs/athlete-workflow-d1-qa.log) · Automation: —
  - Lý do kiểm thử lại: SHA-256: src/worker/athleteWorkflow.js · SHA-256: package.json · Phạm vi chưa rõ: package-lock.json
- [x] **PASS · QA-25-03 · Smoke giao diện vận hành sau đổi luồng đăng ký**
  - Trang/route và điều kiện: Chrome, Worker, D1 và Viewer · Chrome và Wrangler D1 local
  - Dữ liệu và kỳ vọng: Giải QA đã đăng ký, điểm danh, chốt và bốc thăm → Các màn hình vận hành và xuất dữ liệu truy cập được; điểm số ghi đúng.
  - Kết quả thực tế: Đạt điểm danh, khóa bốc thăm, phân sân, điều hành, sơ đồ, cây, xuất JSON/CSV và đọc kết quả qua Viewer. Chạy 9 hồi quy Engine.
  - Lần gần nhất: 2026-12-10T03:11:21.935Z · Source: d14d3db02741-d54efcfb3fd4 · Số lần: 1
  - Module/dependency: src/App.jsx, src/components/pages/AthleteWorkflowPages.jsx, src/worker/athleteWorkflow.js, src/components/viewer/LiveViewer.jsx
  - Tệp/SHA-256: src/App.jsx `09249b47bd71c4fe217bee87e89c5df0e266e09309546a694a72acd35170da6a`, src/components/pages/AthleteWorkflowPages.jsx `1fddea4e503bf415a4d1a2b070c13257d413d7c5737be3007f32c483d40fb2c8`, src/worker/athleteWorkflow.js `7d396a79806ecf06b450bc63101cd39d024c5c9318e63bb475c8802901236794`, src/components/viewer/LiveViewer.jsx `2d19eec2a12cd9e3d0c77c5363d325291fda047827fe7fc5eac62bf2c1814dd7`
  - Bug: — · Bằng chứng: [pool-registration-ui-audit.log](logs/pool-registration-ui-audit.log) · Automation: —
  - Lý do kiểm thử lại: —

## QA-26 · Thiết lập giải

- [ ] **NOT TESTED · QA-26-01 · Dự toán thời gian thuê sân**
  - Trang/route và điều kiện: Thiết lập · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Ngân sách phút thấp → Hiện cảnh báo trước xác nhận
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: plan, TournamentGraph
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —

## QA-27 · TEST LAB

- [ ] **NOT TESTED · QA-27-01 · Cô lập giải TEST và giải thật**
  - Trang/route và điều kiện: TEST LAB · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Tạo hai giải mẫu rồi đổi chế độ → Dữ liệu và tác vụ publish tách riêng
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: mode, localStorage, queueLive
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —

## QA-28 · Khả năng tiếp cận

- [ ] **NOT TESTED · QA-28-01 · Nhãn trường và trạng thái hỗ trợ đọc**
  - Trang/route và điều kiện: / và /viewer · Dữ liệu mẫu trong môi trường QA cô lập
  - Dữ liệu và kỳ vọng: Điều hướng bằng bàn phím và trình đọc → Nhãn, thứ tự focus và thông báo có nghĩa
  - Kết quả thực tế: —
  - Lần gần nhất: — · Source: — · Số lần: 0
  - Module/dependency: HTML, ARIA, CSS
  - Tệp/SHA-256: Dieu_hanh_giai_cau_long_V11_So_do_theo_mau.html `—`
  - Bug: — · Bằng chứng: — · Automation: —
  - Lý do kiểm thử lại: —
- [ ] **RETEST · QA-28-02 · Giao diện điểm danh responsive**
  - Trang/route và điều kiện: Điểm danh VĐV · Wrangler local D1 và Chrome hoặc Node/SQLite
  - Dữ liệu và kỳ vọng: 1920/1440/1280/1024/768/390/360 px → Không tràn trang; nút chính tối thiểu 44px
  - Kết quả thực tế: Chrome xác nhận chiều rộng, nút chính và hai kiểu hiển thị.
  - Lần gần nhất: 2026-12-09T18:27:42.153Z · Source: 2ac44e25a664-f495d6a374f4 · Số lần: 1
  - Module/dependency: src/components/pages/AthleteWorkflowPages.jsx, src/styles/app.css, src/App.jsx
  - Tệp/SHA-256: src/components/pages/AthleteWorkflowPages.jsx `7c811faae75de48b69605049ad241f9945ece30a3b444ebc581e477ff51eaf30`, src/styles/app.css `7406612e897edbd643dc655727fcc8165daa1b94280f78d32b2330b637861e0b`, src/App.jsx `c1b326b0a119a8e7b5512868b3fddc1c613db4a712d7b1d89055393d11c61edb`
  - Bug: — · Bằng chứng: [athlete-workflow-d1-qa.log](logs/athlete-workflow-d1-qa.log), [attendance-mobile.png](screenshots/athlete-workflow/attendance-mobile.png) · Automation: —
  - Lý do kiểm thử lại: SHA-256: src/components/pages/AthleteWorkflowPages.jsx · SHA-256: src/App.jsx · Phạm vi chưa rõ: package-lock.json
