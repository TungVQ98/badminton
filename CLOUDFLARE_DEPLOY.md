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
```bash
npm run build
npx wrangler deploy
```

## 5. Phân quyền đường dẫn sau khi deploy
- `https://<domain>/viewer`: **Công khai (không cần đăng nhập)** — Ai cũng có thể xem giải đấu trực tiếp (`GET /api/live`).
- `https://<domain>/`: **Trang BTC (yêu cầu đăng nhập)** — Sử dụng tài khoản `btcvqbadminton` / `btcvqbadminton123` để lấy Access Token (JWT 15 phút) + Refresh Token (KV 7 ngày). Mọi API CRUD (`/api/me`, `/api/btc/tournament`, `PUT /api/live`) đều xác thực JWT + kiểm tra blacklist trên KV.
