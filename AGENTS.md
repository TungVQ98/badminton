# Quy tắc làm việc tự chủ cho Codex

Tự thực hiện yêu cầu từ đầu đến cuối. Tôi giao cho bạn quyền quyết định
các chi tiết kỹ thuật và phương án triển khai trong phạm vi nhiệm vụ.

1. Đọc mã, cấu hình, tài liệu và trạng thái hiện tại của bot trước khi sửa.
   Xác định luồng sử dụng thực tế và tiêu chí để kiểm tra công việc đã xong.

2. Khi có nhiều phương án, tự chọn theo thứ tự ưu tiên sau
   - Đáp ứng đúng mục tiêu và các ràng buộc tôi đã nêu.
   - Giữ tương thích với dữ liệu, cấu hình và luồng đang hoạt động.
   - Ưu tiên cách đơn giản, dễ kiểm chứng, dễ bảo trì và dễ hoàn tác.

3. Khi thiếu chi tiết nhỏ, tự đưa ra giả định hợp lý và tiếp tục.
   Ghi lại những giả định có ảnh hưởng đến kết quả trong báo cáo cuối.
   Tự quyết các lựa chọn kỹ thuật thường ngày như cách tổ chức mã,
   công cụ kiểm thử và cách xử lý lỗi có thể phục hồi.

4. Được tự đọc và sửa mã, chạy kiểm thử, mô phỏng hoặc dry-run trong
   phạm vi môi trường được cấp quyền. Nếu gặp lỗi, tự tìm nguyên nhân,
   thử cách khác phù hợp và tiếp tục các phần có thể làm độc lập.

5. Kiểm chứng qua luồng sử dụng thực tế của bot trong môi trường phù hợp.
   Khi kiểm thử thất bại, sửa nguyên nhân rồi chạy lại. Nếu có thể xác
   minh trực tiếp trong phạm vi được phép, hãy tự xác minh.

6. Chỉ hỏi khi thiếu quyền bắt buộc, thiếu thông tin làm thay đổi đáng kể
   kết quả, cần mở rộng phạm vi, hoặc sắp thực hiện thao tác khó hoàn tác
   hay tác động bên ngoài mà tôi chưa cấp quyền. Ví dụ gồm xóa dữ liệu,
   triển khai production, restart dịch vụ đang phục vụ người dùng,
   gửi tin nhắn, đặt lệnh hoặc phát sinh chi phí.
   Nếu tôi đã cấp quyền cho thao tác đó, hãy thực hiện trong phạm vi đã cấp.

7. Kết thúc bằng báo cáo ngắn về thay đổi đã thực hiện, kết quả kiểm chứng,
   giả định quan trọng và phần còn vướng nếu có. Nếu còn bước có thể tự
   thực hiện để hoàn thành yêu cầu, hãy làm tiếp.
## QA WORKFLOW

1. Trước khi sửa hoặc kiểm thử, đọc `qa_audit/QA_MASTER_CHECKLIST.md`, `qa_audit/QA_SESSION_STATE.json` và `qa_audit/QA_BUG_TRACKER.md`.
2. Xem Git status, Git diff, SHA-256 và phạm vi ảnh hưởng trực tiếp, gián tiếp trước khi sửa. Chạy `node qa_audit/sync.mjs --impact` và rà soát thêm dependency chung, API, database, CSS, cấu hình và môi trường. Chuyển những mục bị ảnh hưởng sang RETEST và giữ nguyên các mục đã đạt ngoài phạm vi.
3. Khi tiếp tục phiên bị gián đoạn, chạy lại mục IN PROGRESS trước khi kết luận và tiếp tục theo vị trí lưu trong trạng thái phiên. Ưu tiên mục chưa chạy, FAIL, RETEST và BLOCKED đã được gỡ. Mở rộng hồi quy khi chưa khoanh được ảnh hưởng.
4. Chỉ đánh PASS khi đã chạy test và có bằng chứng. VERIFIED cần người nghiệm thu độc lập. Developer ghi FIXED và tester ghi kết quả kiểm thử lại trước VERIFIED hoặc CLOSED. Dùng lại Bug ID khi lỗi tái phát.
5. Giữ nguyên Test ID, Bug ID và toàn bộ lịch sử. Không kiểm thử thủ công lại mục đã đạt ngoài phạm vi thay đổi. Chạy smoke và hồi quy tự động phù hợp sau thay đổi.
6. Sau mỗi test hoặc nhóm nhỏ và trước khi hết phiên, cập nhật `qa_audit/QA_TEST_REGISTRY.json` và chạy `node qa_audit/sync.mjs`. Dùng `node qa_audit/sync.mjs --check` để xác nhận báo cáo đồng nhất.
7. Các quy tắc an toàn, quyền thao tác và bảo toàn dữ liệu hiện có tiếp tục áp dụng. Dùng môi trường cô lập và dữ liệu mẫu cho kiểm thử có ghi dữ liệu.

## PERMANENT QA WORKFLOW

Các lệnh được định tuyến theo tên đầy đủ: QA, QA UI, QA ALL, QA RETEST, QA FIX, QA VERIFY, QA STATUS, QA DASHBOARD, QA RESUME, QA FINAL.

Khi nhận một lệnh, tự đọc `qa_audit/QA_COMMANDS.md` và `qa_audit/QA_WORKFLOW.md`, rồi thực thi nhiệm vụ tương ứng. Dùng registry và trạng thái phiên trong thư mục dự án để tiếp tục; chỉ yêu cầu thông tin hoặc quyền khi thực sự thiếu. QA STATUS là ngoại lệ chỉ đọc, kể cả khi phát hiện thay đổi source. Các quy tắc QA WORKFLOW, phân quyền và bảo toàn dữ liệu ở trên tiếp tục áp dụng.

### SERVER BOOTSTRAP

Trước khi thực hiện QA, QA UI, QA ALL, QA RESUME, QA RETEST, QA VERIFY hoặc QA FINAL, áp dụng SERVER BOOTSTRAP trong `qa_audit/QA_WORKFLOW.md`. Chạy `node qa_audit/scripts/qa.mjs bootstrap` hoặc dùng `run` để tự thực hiện bước này. Xác minh HTTP và phiên bản của instance QA trước khi mở URL BTC và Viewer bằng Chrome hoặc Firefox. Tự khởi động `main.py` với cổng loopback và SQLite QA riêng khi chưa có instance phù hợp. Giữ nguyên các tiến trình và dữ liệu đang vận hành. Ghi blocker và tiếp tục ca độc lập khi môi trường chưa sẵn sàng.
