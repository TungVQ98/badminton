# Hướng dẫn Deploy Full-Stack lên Cloudflare (Workers + Static Assets + D1 + KV)

## 1. Đăng nhập Wrangler & tạo D1 + KV
```bash
npx wrangler login
npx wrangler d1 create vq-badminton-db
npx wrangler kv namespace create AUTH_KV
```
Sau khi chạy 2 lệnh trên, copy `database_id` (D1) và `id` (KV) dán vào file `wrangler.jsonc`.

## 2. Chạy Migration & tạo sẵn tài khoản BTC (`btcvqbadminton`)
```bash
npx wrangler d1 execute vq-badminton-db --remote --file=./schema.sql
```
*(Tài khoản mặc định đã seed sẵn: `btcvqbadminton` / `btcvqbadminton123`, mật khẩu được hash PBKDF2-SHA256 50.000 vòng).*

## 3. Tạo Secret ký JWT trên Cloudflare
```bash
npx wrangler secret put JWT_SECRET
# Nhập một chuỗi ngẫu nhiên dài >= 32 ký tự, ví dụ output của: openssl rand -hex 32
```
*(Không lưu `JWT_SECRET` vào Git hay `wrangler.jsonc`).*

## 4. Build Frontend & Deploy

### Nâng cấp quản lý VĐV

Migration `migrations/0001_athlete_workflow.sql` bổ sung bảng quy trình, bảng audit và trigger ghi kết quả bốc thăm trong cùng giao dịch. Bảng `users` và `tournaments` tiếp tục dùng schema hiện tại.

Thử migration và Worker trên D1 mô phỏng, dùng thư mục trạng thái QA riêng:

```bash
npm ci
npm run build
npx wrangler d1 execute vq-badminton-db --local --persist-to qa_audit/runtime/d1-fixture --file schema.sql
npx wrangler d1 migrations apply vq-badminton-db --local --persist-to qa_audit/runtime/d1-fixture
npx wrangler dev --local --ip 127.0.0.1 --port 19176 --persist-to qa_audit/runtime/d1-fixture --var JWT_SECRET:synthetic-qa-only
```

Để chạy hai bộ kiểm thử, cài Playwright cho phiên QA, đặt `ATHLETE_QA_USER`, `ATHLETE_QA_PASSWORD` bằng thông tin tài khoản fixture cục bộ và chạy các lệnh bên dưới. `ATHLETE_QA_ORIGIN` mặc định là `http://127.0.0.1:19176`. Có thể đặt `ATHLETE_QA_CHROME` tới Chrome đã cài hoặc cài Chromium cho Playwright.

```bash
npm install --no-save --package-lock=false playwright
node qa_audit/tests/athlete-workflow.mjs
node qa_audit/tests/athlete-roster-ui.mjs
```

Trước khi phát hành, người có quyền Cloudflare cần đối chiếu migrations từ xa, xuất bản sao D1 và lưu phiên bản Worker đang chạy. Áp dụng migration trước khi đưa Worker mới lên. Sau khi triển khai, xác minh D1 và Viewer theo từng nội dung. API công bố của Worker này dùng tài khoản BTC và đọc kết quả từ D1.

Khi cần quay lui, lưu bản sao D1 mới nhất rồi khôi phục phiên bản Worker và tài sản tĩnh trước đó. Giữ các bảng quy trình và audit để bảo toàn dữ liệu. Nếu đã có giải được tạo từ điểm danh, đối chiếu dữ liệu đó trước khi cho phiên bản cũ ghi tiếp. Chỉ khôi phục bản sao D1 khi đã đánh giá các cập nhật sau thời điểm sao lưu.

```bash
npm run build
npx wrangler deploy
```

## 5. Phân quyền đường dẫn sau khi deploy
- `https://<domain>/viewer`: **Công khai (không cần đăng nhập)** — Ai cũng có thể xem giải đấu trực tiếp (`GET /api/live`).
- `https://<domain>/`: **Trang BTC (yêu cầu đăng nhập)** — Sử dụng tài khoản `btcvqbadminton` / `btcvqbadminton123` để lấy Access Token (JWT 15 phút) + Refresh Token (KV 7 ngày). Mọi API CRUD (`/api/me`, `/api/btc/tournament`, `PUT /api/live`) đều xác thực JWT + kiểm tra blacklist trên KV.

## 6. Triển khai tự động từ GitHub

Worker `badmintont` theo dõi nhánh `main` của `TungVQ98/badminton` qua Cloudflare Workers Builds. Thư mục build là `/`, lệnh build là `npm run build` và lệnh triển khai là `npx wrangler deploy`.

Workers Builds giữ bí mật runtime trong cấu hình Worker. Tài khoản BTC production dùng mật khẩu đã tạo riêng. Nếu bản phát hành có migration D1, kiểm tra và áp dụng migration trước khi đẩy mã yêu cầu schema mới lên `main`.
