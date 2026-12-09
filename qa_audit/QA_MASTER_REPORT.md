# Báo cáo QA

Source 23730ff55d91-27d103e381cd · 2026-12-09T17:52:33.268Z

28 nhóm · 60 test case · 1.7% đạt

PASS 1 · FAIL 1 · RETEST 35 · NOT TESTED 21 · BLOCKED 2 · VERIFIED 0 · IN PROGRESS 0

## Kết luận · NO-GO

Chưa có quyết định nghiệm thu cho phiên bản này.

Nghiệp vụ thiết yếu chưa đạt: QA-05-01, QA-07-01, QA-07-03, QA-08-01, QA-10-01, QA-10-02, QA-11-01, QA-12-01, QA-13-01, QA-14-01, QA-15-01, QA-16-01, QA-17-02, QA-18-01, QA-19-02, QA-23-01, QA-24-01, QA-25-01, QA-08-03, QA-08-04, QA-12-03, QA-13-04

## Lần chạy trong phiên hiện tại

- QA-14-01 · PASS · Ba nội dung đều có nhất, nhì, ba và hạng tư trên Viewer, đối chiếu tên VĐV và dữ liệu giải. · [full-e2e-verify-1795848139417.jsonl](traces/full-e2e-verify-1795848139417.jsonl), [viewer-final-nam.png](screenshots/full-e2e-verify-1795848139417/viewer-final-nam.png), [viewer-final-mixed.png](screenshots/full-e2e-verify-1795848139417/viewer-final-mixed.png), [viewer-final-nữ.png](screenshots/full-e2e-verify-1795848139417/viewer-final-nu%CC%9B%CC%83.png)
- QA-24-01 · PASS · Tạo và hoàn thành cả ba nội dung 16 đội bằng thao tác BTC. Cả ba xếp hạng Viewer khớp API. Luồng xen kẽ hoàn tất nhưng có lỗi lịch dùng chung ghi riêng QA-13-04. · [full-e2e-acceptance.json](traces/full-e2e-acceptance.json), [full-e2e-full-1795847922106.jsonl](traces/full-e2e-full-1795847922106.jsonl), [full-e2e-interleaved-1795848046624.jsonl](traces/full-e2e-interleaved-1795848046624.jsonl), [full-e2e-verify-1795848139417.jsonl](traces/full-e2e-verify-1795848139417.jsonl)
- QA-19-03 · PASS · Popup mở sẵn cập nhật cả tỷ số và đội thắng, khớp Viewer API sau sửa kết quả. · [full-e2e-full-1795847922106.jsonl](traces/full-e2e-full-1795847922106.jsonl), [viewer-before-edit.png](screenshots/full-e2e-full-1795847922106/viewer-before-edit.png), [viewer-after-edit.png](screenshots/full-e2e-full-1795847922106/viewer-after-edit.png)
- QA-13-04 · FAIL · API của ba lịch mở màn có 24 cặp trùng sân và 1 cặp trùng VĐV. Engine lập lịch riêng theo từng state; không có bộ phân bổ sân hoặc hồ sơ VĐV dùng chung. · [full-e2e-interleaved-1795848046624.jsonl](traces/full-e2e-interleaved-1795848046624.jsonl), [shared-schedule.png](screenshots/full-e2e-interleaved-1795848046624/shared-schedule.png)
- QA-05-03 · PASS · Chrome tạo danh sách, bỏ dòng trống, lưu dấu khi tải lại, tách nội dung, bỏ dấu và kiểm tra Viewer. · [QA-05-03-attendance-chrome.log](logs/QA-05-03-attendance-chrome.log)

## Lỗi tồn đọng và tái phát

- BUG-0001 · P3 · FIXED · Smoke thất bại · Mô phỏng 22 đội
- BUG-0002 · P3 · FIXED · Smoke thất bại · Mô phỏng 32 đội
- BUG-0003 · P3 · FIXED · Smoke thất bại · Thử lại sau mất kết nối
- BUG-0004 · P3 · FIXED · Viewer hiển thị undefined cạnh tên VĐV khi snapshot thiếu trình độ
- BUG-0005 · P2 · FIXED · Viewer giữ tỷ số và đội thắng cũ trong popup đang mở
- BUG-0006 · P0 · FIXED · Chốt thể lệ giải thật chặn đảo cặp sau lượt 2
- BUG-0007 · P1 · OPEN · Lịch từng nội dung chiếm cùng sân và xếp trùng giờ VĐV đăng ký chéo

## Trở ngại xác định

- BUG-0007 P1: lịch dùng chung trùng sân và VĐV; BUG-0005/BUG-0006 còn chờ nghiệm thu độc lập và các phạm vi chưa phủ.
- QA-01-01 · Ứng dụng kết nối trình duyệt báo host không khả dụng. Yêu cầu truy cập Firefox hết thời gian.
- QA-04-01 · Ứng dụng kết nối trình duyệt báo host không khả dụng. Yêu cầu truy cập Firefox hết thời gian.

## Việc tiếp theo

QA-13-04 · Lịch dùng chung ba nội dung, VĐV đăng ký chéo

Các mục còn lại có trong [trạng thái phiên](QA_SESSION_STATE.json). Bằng chứng theo từng ca có trong [checklist](QA_MASTER_CHECKLIST.md).
