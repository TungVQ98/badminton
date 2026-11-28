# Lệnh điều khiển QA

Gửi một lệnh dưới đây cho Agent trong thư mục dự án. Agent đọc hồ sơ và thực thi theo QA_WORKFLOW.md.

| Lệnh | Hành động |
| --- | --- |
| QA | Khôi phục tiến độ, phân tích source và môi trường, chạy hàng đợi còn lại, bổ sung khoảng trống, cập nhật báo cáo. |
| QA UI | Kiểm thử bố cục, màu, font, responsive, menu, nút, form, popup, dashboard, sơ đồ, zoom/pan và tương tác thực. Mở trình duyệt và chụp bằng chứng. |
| QA ALL | Chạy lại toàn bộ test khả dụng theo nhóm, gồm UI, nghiệp vụ, API, backend, DB, hiệu năng, bảo mật và E2E. |
| QA RETEST | Chạy RETEST, FAIL cần xác minh, ca của lỗi FIXED/RETEST và ca bị ảnh hưởng. |
| QA FIX | Vai trò Developer. Ưu tiên P0 đến P3, xác minh và sửa nguyên nhân, giữ thể lệ, thêm regression, ghi tệp thay đổi, chuyển lỗi FIXED và ca bị ảnh hưởng RETEST. |
| QA VERIFY | Vai trò Tester độc lập. Đối chiếu diff, thử lại bước tái hiện, kiểm tra tác động phụ và regression. Ghi VERIFIED/CLOSED hoặc REOPENED theo kết quả thực tế và bằng chứng. |
| QA STATUS | Chỉ đọc. Báo tổng theo trạng thái, phần trăm, lỗi tồn đọng, việc tiếp theo, source và kết luận. |
| QA DASHBOARD | Đồng bộ, kiểm tra nhất quán và mở dashboard nếu có trình duyệt phù hợp. |
| QA RESUME | Ưu tiên ca IN PROGRESS và điểm tiếp tục đã lưu. Chỉ làm phần còn dở hoặc bị ảnh hưởng. |
| QA FINAL | Đánh giá bao phủ, chạy smoke và regression, xác minh nghiệp vụ, lỗi mở, khả năng phục hồi và bằng chứng. Kết luận GO, CONDITIONAL GO hoặc NO-GO. |

## PowerShell

- `node qa_audit/scripts/qa.mjs run` chạy automation đang chờ theo hàng đợi QA RESUME.
- `node qa_audit/scripts/qa.mjs run "QA ALL"` chạy tất cả automation đã có.
- `node qa_audit/scripts/qa.mjs plan "QA RETEST"` xem hàng đợi, bao gồm các ca cần browser hoặc thao tác thủ công.
- `node qa_audit/scripts/qa.mjs status` báo cáo chỉ đọc. `node qa_audit/scripts/qa.mjs check` kiểm tra hồ sơ.
- `node qa_audit/scripts/qa.mjs dashboard` tái tạo và kiểm tra báo cáo. `node qa_audit/scripts/qa.mjs env` chẩn đoán runtime.
- `node qa_audit/scripts/qa.mjs impact --indirect QA-xx-yy --reason "Lý do"` ghi phụ thuộc gián tiếp khi Agent đã đối chiếu source.

Script chạy các assertion đã đăng ký và in danh sách còn cần Agent thực hiện. Vai trò Developer, nghiệm thu độc lập, thao tác trong trình duyệt và quyết định phát hành cần Agent thực hiện theo từng lệnh.

`node qa_audit/scripts/qa.mjs bootstrap` khởi động hoặc tái sử dụng main.py QA, xác minh HTTP và in URL BTC/Viewer. Các lệnh chạy kiểm thử tự gọi bước này. Với UI/E2E, Agent mở hai URL QA trong Chrome hoặc Firefox sau khi đạt READY.
