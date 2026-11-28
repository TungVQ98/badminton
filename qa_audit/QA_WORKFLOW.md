# Quy trình QA xuyên suốt dự án

Registry là hồ sơ chính thức. ID và các phần tử lịch sử đã cấp được giữ nguyên. Dùng checklist, bug tracker, trạng thái phiên, lịch sử JSONL, dashboard, CSV, báo cáo và phân tích ảnh hưởng do script kết xuất. Các tệp kết xuất có thể tạo lại từ registry. Mỗi tệp được ghi qua đổi tên nguyên tử. Nếu phiên dừng giữa hai lần ghi, chạy đồng bộ lại từ registry trước khi tiếp tục. Chỉ một tác vụ QA ghi registry tại một thời điểm.

## Trình tự thực hiện

1. **INITIALIZE** Đọc AGENTS.md, tài liệu này, QA_COMMANDS.md, registry, checklist, trạng thái phiên và bug tracker. Khôi phục mục IN PROGRESS trước và giữ kết quả đã đạt còn hợp lệ.
2. **SOURCE CHECK** Xem Git status, staged và unstaged diff, Git commit và SHA-256 trên working tree. Kiểm tra dependency, schema/migrations, hợp đồng API, cấu hình, runtime và tệp nguồn chưa được Git theo dõi. Dùng `node qa_audit/scripts/qa.mjs impact` để lưu phân tích.
3. **IMPACT ANALYSIS** Xem QA_CHANGE_IMPACT.json. Dùng ánh xạ files/dependencies của từng ca và rà soát lan truyền qua module dùng chung, schema, API, CSS, cấu hình, dependency và môi trường. Có thể ghi thêm các ca gián tiếp bằng `impact --indirect QA-xx-yy --reason "Lý do"`. Mục PASS/VERIFIED bị ảnh hưởng chuyển RETEST. Source mới chưa ánh xạ kích hoạt hồi quy rộng. Giữ trạng thái ca ngoài phạm vi.
4. **ENVIRONMENT CHECK** Kiểm tra Python, virtualenv, Node, dependency, trình duyệt, Playwright, Browser MCP, cổng và backend/frontend QA. Tự tìm phương án thay thế và tiếp tục các nhóm chạy được. Dùng loopback và fixture, SQLite QA mới hoặc bộ nhớ giả lập. Không dùng dữ liệu, khóa hay tiến trình thật. Tuân thủ phê duyệt khi cần quyền.
5. **SERVER BOOTSTRAP** Thực hiện bước bắt buộc bên dưới trước các ca kiểm thử.
6. **TEST QUEUE** Khôi phục IN PROGRESS và mục đang dở. Sau đó ưu tiên P0, P1, nghiệp vụ thiết yếu, FAIL, RETEST, BLOCKED đã gỡ, NOT TESTED, chức năng mới và cải thiện. Bổ sung ID khi có khoảng trống thực sự. Dùng `plan "QA RESUME"` hoặc tên lệnh tương ứng để xem hàng đợi.
7. **EXECUTE** Kiểm thử qua điểm vào thông thường. Bắt đầu bằng IN PROGRESS. Với UI/E2E mở trình duyệt, thao tác và lưu ảnh/trace. Đối chiếu expected với observed. Phân biệt Engine, API giả lập, trình duyệt và môi trường hoàn chỉnh trong kết quả.
8. **SAVE** Sau từng ca, thêm bản ghi vào registry (ID, tên, expected, actual, status, phiên bản, SHA-256, dependency, môi trường, thời điểm, bằng chứng, Bug ID, số lần) và cập nhật session. Ghi snapshot metadata tại thời điểm chạy. Chạy đồng bộ để phát hành checklist, bug tracker, session, history, dashboard, CSV và báo cáo. Thêm sự kiện cho thay đổi trạng thái ngoài lần chạy vào `changes` hoặc lịch sử của Bug ID tương ứng.
9. **CONTINUE** Tự xử lý trở ngại có thể phục hồi. Nếu phải tạm dừng, ghi lý do, điều kiện gỡ và vị trí tiếp tục. Không lặp kiểm thử thủ công PASS/VERIFIED ngoài phạm vi trừ QA ALL hoặc mục nghiệm thu được chỉ định.
10. **REGRESSION** Chạy smoke và hồi quy theo vùng ảnh hưởng. Khi lỗi tái phát, dùng lại Bug ID và ghi REOPENED. Developer lưu nguyên nhân, cách sửa, tệp thay đổi, test hồi quy và phiên sửa trước khi ghi FIXED.
11. **REPORT** Cập nhật QA_MASTER_REPORT.md từ registry. Kết luận đi kèm phiên bản, bằng chứng, độ bao phủ nghiệp vụ thiết yếu, các cổng nghiệm thu và việc còn lại. Kiểm tra `node qa_audit/scripts/qa.mjs check`.

## SERVER BOOTSTRAP

Bắt buộc cho `QA`, `QA UI`, `QA ALL`, `QA RESUME`, `QA RETEST`, `QA VERIFY` và `QA FINAL`. Sau khi đọc hồ sơ và trước khi thử website, chạy `node qa_audit/scripts/qa.mjs bootstrap`. Lệnh `run` tự chạy bước này. Với QA VERIFY, Agent dùng kết quả bootstrap để kiểm thử độc lập và tự ghi quyết định.

1. Đọc `main.py` để xác nhận phiên bản, dependency, chế độ QA, frontend và hợp đồng route. Hiện tại server dùng thư viện chuẩn Python, SQLite và loopback. Dò virtualenv, Python/Python Launcher trong PATH và runtime cài tại máy. Nếu cần đặt đường dẫn Python cụ thể bằng `QA_PYTHON`. Kiểm tra runtime thực sự import được SQLite và HTTP server.
2. Kiểm tra bản ghi instance do QA khởi động. Chỉ tái sử dụng khi SHA-256 của entrypoint và frontend trùng, URL loopback đúng, HTTP xác nhận đúng nội dung trang và chế độ QA. Nếu không có instance phù hợp, chạy bản sao đúng source của `main.py --qa-local --no-browser --port <cổng-tự-chọn>` trong `qa_audit/runtime/`, với SQLite QA riêng. Giữ nguyên tiến trình, cổng, khóa và dữ liệu vận hành.
3. Kiểm tra HTTP BTC `/`, Viewer `/viewer`, `/api/live` và `/admin/sync`. Đọc hai URL và kết quả bootstrap từ `QA_SESSION_STATE.json`. Dùng Chrome hoặc Firefox qua công cụ trình duyệt khả dụng để mở hai URL trên, thao tác tạo giải mẫu, kiểm tra cập nhật Viewer sau khi BTC ghi kết quả, và kiểm thử các ca UI/E2E còn chờ. Ghi ảnh hoặc trace và đối chiếu API/SQLite khi phù hợp.
4. Tách bằng chứng HTTP và bằng chứng UI. Khi trình duyệt hoặc runtime lỗi, ghi nguyên nhân, thử phương án an toàn sẵn có, và tiếp tục các ca không phụ thuộc blocker. Dùng trạng thái và hàng đợi mới nhất từ registry. Giữ PASS ngoài vùng ảnh hưởng. Cập nhật báo cáo sau từng ca.
5. Log bootstrap có trong `logs/`. Instance và SQLite QA nằm trong `runtime/` và được Git bỏ qua. Nếu startup thất bại, chỉ có thể dừng tiến trình con vừa khởi động bởi chính bước này.

## Trạng thái và nghiệm thu

- PASS cần lần chạy thực, bằng chứng có thể mở và source. VERIFIED cần người/phiên độc lập, thông tin nhận diện và bằng chứng kiểm thử lại. Phiên Developer không tự nghiệm thu việc mình sửa.
- Khi nghiệm thu lỗi, đối chiếu diff, phiên Developer, bước tái hiện ban đầu và tác động phụ. Ghi VERIFIED/CLOSED khi kiểm thử lại đạt hoặc REOPENED nếu còn lỗi. Kết quả tự động không tự xác nhận độc lập.
- Chỉ thêm phiên bản vào `acceptedVersions` khi đã ghi quyết định QA FINAL kèm chứng cứ cho smoke, regression, luồng thiết yếu, độ chính xác thuật toán/điểm/kết quả, bảo toàn dữ liệu, khôi phục và các lỗi còn mở. NO-GO nếu thiếu chứng cứ thiết yếu, có P0 hoặc P1 ảnh hưởng vận hành. CONDITIONAL GO cần giới hạn ngoài nghiệp vụ thiết yếu và điều kiện ghi rõ. GO cần đầy đủ bằng chứng, mọi cổng bắt buộc đạt và không còn trở ngại thiết yếu. Tỷ lệ PASS chỉ là số liệu tiến độ.
- Giữ phạm vi toàn bộ website theo các nhóm trong registry. Ưu tiên mẫu 16 đội, kiểm tra riêng 22 và 32 đội, và các quy mô hợp lệ trong 2–64 theo từng thể thức đã triển khai. Không suy diễn thể lệ cho quy mô không hỗ trợ.
- Dùng screenshots/, logs/, traces/, fixtures/, tests/, scripts/ và archive/ cho ảnh, log, trace, dữ liệu mẫu, test, điều phối và hồ sơ cũ. Giữ nguyên evidence/ và các liên kết lịch sử.
