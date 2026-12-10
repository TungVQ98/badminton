# Báo cáo QA

Source d14d3db02741-d54efcfb3fd4 · 2026-12-10T03:11:21.935Z

28 nhóm · 77 test case · 2.6% đạt

PASS 2 · FAIL 1 · RETEST 49 · NOT TESTED 22 · BLOCKED 3 · VERIFIED 0 · IN PROGRESS 0

## Kết luận · NO-GO

Chưa có quyết định nghiệm thu cho phiên bản này.

Nghiệp vụ thiết yếu chưa đạt: QA-05-01, QA-07-01, QA-07-03, QA-08-01, QA-10-01, QA-10-02, QA-11-01, QA-12-01, QA-13-01, QA-14-01, QA-15-01, QA-16-01, QA-17-02, QA-18-01, QA-19-02, QA-23-01, QA-24-01, QA-25-01, QA-08-03, QA-08-04, QA-12-03, QA-13-04

## Lần chạy trong phiên hiện tại

- QA-14-01 · PASS · Ba nội dung đều có nhất, nhì, ba và hạng tư trên Viewer, đối chiếu tên VĐV và dữ liệu giải. · [full-e2e-verify-1795848139417.jsonl](traces/full-e2e-verify-1795848139417.jsonl), [viewer-final-nam.png](screenshots/full-e2e-verify-1795848139417/viewer-final-nam.png), [viewer-final-mixed.png](screenshots/full-e2e-verify-1795848139417/viewer-final-mixed.png), [viewer-final-nữ.png](screenshots/full-e2e-verify-1795848139417/viewer-final-nu%CC%9B%CC%83.png)
- QA-24-01 · PASS · Tạo và hoàn thành cả ba nội dung 16 đội bằng thao tác BTC. Cả ba xếp hạng Viewer khớp API. Luồng xen kẽ hoàn tất nhưng có lỗi lịch dùng chung ghi riêng QA-13-04. · [full-e2e-acceptance.json](traces/full-e2e-acceptance.json), [full-e2e-full-1795847922106.jsonl](traces/full-e2e-full-1795847922106.jsonl), [full-e2e-interleaved-1795848046624.jsonl](traces/full-e2e-interleaved-1795848046624.jsonl), [full-e2e-verify-1795848139417.jsonl](traces/full-e2e-verify-1795848139417.jsonl)
- QA-19-03 · PASS · Popup mở sẵn cập nhật cả tỷ số và đội thắng, khớp Viewer API sau sửa kết quả. · [full-e2e-full-1795847922106.jsonl](traces/full-e2e-full-1795847922106.jsonl), [viewer-before-edit.png](screenshots/full-e2e-full-1795847922106/viewer-before-edit.png), [viewer-after-edit.png](screenshots/full-e2e-full-1795847922106/viewer-after-edit.png)
- QA-13-04 · FAIL · API của ba lịch mở màn có 24 cặp trùng sân và 1 cặp trùng VĐV. Engine lập lịch riêng theo từng state; không có bộ phân bổ sân hoặc hồ sơ VĐV dùng chung. · [full-e2e-interleaved-1795848046624.jsonl](traces/full-e2e-interleaved-1795848046624.jsonl), [shared-schedule.png](screenshots/full-e2e-interleaved-1795848046624/shared-schedule.png)
- QA-05-03 · PASS · Chrome tạo danh sách, bỏ dòng trống, lưu dấu khi tải lại, tách nội dung, bỏ dấu và kiểm tra Viewer. · [QA-05-03-attendance-chrome.log](logs/QA-05-03-attendance-chrome.log)
- QA-05-04 · PASS · API kiểm tra dữ liệu thiếu hoặc sai. Chrome xác nhận sắp xếp ổn định, lỗi lưu và tải lại. · [athlete-workflow-d1-qa.log](logs/athlete-workflow-d1-qa.log), [roster.png](screenshots/athlete-workflow/roster.png)
- QA-05-05 · PASS · Chrome xác nhận thao tác, tìm tên không dấu, dạng thẻ/danh sách, tải lại và lỗi ghi 503. · [athlete-workflow-d1-qa.log](logs/athlete-workflow-d1-qa.log), [attendance-desktop.png](screenshots/athlete-workflow/attendance-desktop.png)
- QA-05-06 · PASS · Phiên B đọc được cập nhật A. Yêu cầu cũ trả 409; cùng trạng thái không ghi thêm audit. Chrome nhận cập nhật ngoài phiên. · [athlete-workflow-d1-qa.log](logs/athlete-workflow-d1-qa.log)
- QA-05-07 · PASS · Chặn khi còn PENDING; xác nhận/hủy vắng hàng loạt; chốt, khóa, mở lại và chốt phiên bản mới. · [athlete-workflow-d1-qa.log](logs/athlete-workflow-d1-qa.log)
- QA-07-04 · PASS · Chặn yêu cầu sớm. Hai lần bốc đồng thời trả 200 và 409. Validator chặn số lẻ, giới tính sai, trình độ sai và cặp thiếu. · [athlete-workflow-d1-qa.log](logs/athlete-workflow-d1-qa.log), [draw-locked.png](screenshots/athlete-workflow/draw-locked.png), [draw-ready.png](screenshots/athlete-workflow/draw-ready.png)
- QA-28-02 · PASS · Chrome xác nhận chiều rộng, nút chính và hai kiểu hiển thị. · [athlete-workflow-d1-qa.log](logs/athlete-workflow-d1-qa.log), [attendance-mobile.png](screenshots/athlete-workflow/attendance-mobile.png)
- QA-08-06 · PASS · 9 mô phỏng Engine hoàn tất. Giải QA 14 đội ghi kết quả, qua các vòng và kết thúc qua API, podium khớp Viewer. · [athlete-workflow-d1-qa.log](logs/athlete-workflow-d1-qa.log)
- QA-25-02 · PASS · Wrangler local áp dụng migration và deploy dry-run. SQLite kiểm tra migration lặp và rollback nguyên tử. · [athlete-workflow-d1-qa.log](logs/athlete-workflow-d1-qa.log)
- QA-05-08 · PASS · Chrome nhập CSV, XLSX, PNG thành công. Worker lưu hồ sơ thiếu, chặn bốc thăm, rồi cho phép bốc thăm khi đã bổ sung. · [athlete-import-qa.log](logs/athlete-import-qa.log)
- QA-05-08 · PASS · Hai nút mở hộp chọn tệp thực. Ba cách nhập hoạt động, giữ bản ghi cũ, lưu 5 VĐV, bốc thăm đúng 4 VĐV có mặt. · [athlete-picker-regression-qa.log](logs/athlete-picker-regression-qa.log)
- QA-05-09 · PASS · Lưu 100 hồ sơ, sửa hồ sơ thiếu sau tải lại, chọn 50 nam và 50 nữ cho hai nội dung, chọn thủ công một VĐV cho đôi nam nữ với cùng ID. · [shared-athlete-pool-qa.log](logs/shared-athlete-pool-qa.log)
- QA-05-10 · PASS · Đúng An, Bình, Đạt, Yến ở A–Z và ngược lại ở Z–A; giữ bộ lọc và khôi phục thứ tự ban đầu. · [athlete-given-name-sort.log](logs/athlete-given-name-sort.log)
- QA-08-08 · PASS · Hai nội dung hoàn tất 50 trận mỗi nội dung. Viewer khớp podium D1. Vắng và dự bị không được bốc thăm. Kiểm tra dùng chung sân ghi riêng BUG-0007. · [nam-nu-reserves-e2e.json](logs/nam-nu-reserves-e2e.json), [viewer-nam.png](screenshots/nam-nu-reserves/viewer-nam.png), [viewer-nu.png](screenshots/nam-nu-reserves/viewer-nu.png)
- QA-13-05 · PASS · Đạt Chrome, API và lịch sau 100 trận. Không có trận nào trùng sân giữa hai nội dung. · [court-allocation-qa.json](logs/court-allocation-qa.json)
- QA-05-11 · PASS · Chrome xếp hạng, lọc và nhập; API chặn đăng ký sai, Chrome cho chọn sau khi cập nhật giới tính đúng. · [pool-registration-ui-audit.log](logs/pool-registration-ui-audit.log)
- QA-25-03 · PASS · Đạt điểm danh, khóa bốc thăm, phân sân, điều hành, sơ đồ, cây, xuất JSON/CSV và đọc kết quả qua Viewer. Chạy 9 hồi quy Engine. · [pool-registration-ui-audit.log](logs/pool-registration-ui-audit.log)

## Lỗi tồn đọng và tái phát

- BUG-0001 · P3 · FIXED · Smoke thất bại · Mô phỏng 22 đội
- BUG-0002 · P3 · FIXED · Smoke thất bại · Mô phỏng 32 đội
- BUG-0003 · P3 · FIXED · Smoke thất bại · Thử lại sau mất kết nối
- BUG-0004 · P3 · FIXED · Viewer hiển thị undefined cạnh tên VĐV khi snapshot thiếu trình độ
- BUG-0005 · P2 · FIXED · Viewer giữ tỷ số và đội thắng cũ trong popup đang mở
- BUG-0006 · P0 · FIXED · Chốt thể lệ giải thật chặn đảo cặp sau lượt 2
- BUG-0007 · P1 · OPEN · Lịch từng nội dung chiếm cùng sân và xếp trùng giờ VĐV đăng ký chéo
- BUG-0008 · P2 · FIXED · Khóa nhầm nhập VĐV và chọn tệp khi API chưa kết nối

## Trở ngại xác định

- BUG-0007 P1: lịch dùng chung trùng sân và VĐV; BUG-0005/BUG-0006 còn chờ nghiệm thu độc lập và các phạm vi chưa phủ.
- QA-01-01 · Ứng dụng kết nối trình duyệt báo host không khả dụng. Yêu cầu truy cập Firefox hết thời gian.
- QA-04-01 · Ứng dụng kết nối trình duyệt báo host không khả dụng. Yêu cầu truy cập Firefox hết thời gian.
- QA-17-03 · Wrangler chưa đăng nhập Cloudflare.

## Việc tiếp theo

QA-13-04 · Lịch dùng chung ba nội dung, VĐV đăng ký chéo

Các mục còn lại có trong [trạng thái phiên](QA_SESSION_STATE.json). Bằng chứng theo từng ca có trong [checklist](QA_MASTER_CHECKLIST.md).
