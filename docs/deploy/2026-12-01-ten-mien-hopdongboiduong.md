# Runbook — Cổng đơn vị lên tên miền riêng `hopdongboiduong.hcmue.edu.vn` (ADR 0015 T7, issue #51)

> Lệnh để người vận hành **tự chạy trên VPS**. Trợ lý không SSH, không deploy.
> Nền: `2026-11-18-cong-don-vi-ten-mien.md` (chế độ hostname) và mục A+/A+8 của `2026-11-23-cong-don-vi-hsg.md` (`/cdv`).

**Cách chuyển êm:** frontend chọn cổng theo hostname **trước**, không khớp thì theo tiền tố `/cdv` (`viTriCong` trong
`frontend/src/lib/congHienTai.ts`). Đặt **cả hai** biến → `https://hopdongboiduong.hcmue.edu.vn` và
`https://boiduongnls.hcmue.edu.vn/cdv` cùng chạy Cổng đơn vị. Không trường nào bị gián đoạn; `/cdv` chỉ chuyển hướng
sang tên miền mới ở bước cuối, khi đã chạy ổn.

| Thay đổi | Ảnh hưởng dữ liệu |
|---|---|
| Nginx: thêm server block cho `hopdongboiduong.hcmue.edu.vn` | Không |
| `frontend/.env`: `VITE_CONG_DON_VI_HOSTNAME`, `VITE_API_BASE_URL` rỗng (API cùng origin) | **Không migration, không sửa dữ liệu, không đổi code** |

## Hiện trạng 2026-12-01

Cuối ngày: IT đã nối proxy — `https://hopdongboiduong.hcmue.edu.vn` vào được Cổng đơn vị. Trước đó trả **503 "No server is available to handle this request"** — đó là trang của
proxy HCMUE (HAProxy), không phải Nginx của VPS: tên miền + TLS đã ở proxy nhưng **chưa gắn máy chủ phía sau**.

## 0. Gửi IT HCMUE (đường găng)

> Nhờ anh/chị cấu hình tên miền **hopdongboiduong.hcmue.edu.vn** trên proxy chuyển tiếp về **cùng máy chủ đích với
> boiduongnls.hcmue.edu.vn** (cùng VPS, cùng cổng), với 2 yêu cầu:
> 1. **Giữ nguyên header `Host`** (`Host: hopdongboiduong.hcmue.edu.vn`) khi chuyển về VPS — máy chủ phân biệt 2
>    trang theo `Host`; nếu bị đổi thành boiduongnls thì trang mới không hiện được.
> 2. Gửi `X-Forwarded-Proto: https` và `X-Forwarded-For` như boiduongnls.
>
> Hiện trang đang báo 503 "No server is available to handle this request".

## 1. Chuẩn bị trên VPS (làm ngay được, vô hại khi IT chưa bật)

Ghép vào lần deploy main `3ea80c6` (giao diện + luật STK) — làm bước "đếm STK" + backup ở hướng dẫn deploy đó trước.

### 1a. Nginx — server block thứ hai (sudo)

```bash
F=/etc/nginx/sites-available/boiduongnls.hcmue.edu.vn
sudo cp "$F" "$F.bak-hdbd-$(date +%F-%H%M)"
grep -n 'listen\|server_name\|max-age=\|location ~ \^/(' "$F"
```

- Dòng `listen 80` của block NLS: đổi thành `listen 80 default_server;` và `listen [::]:80 default_server;`
  (nếu đã có `default_server` thì thôi) — Host lạ vẫn vào NLS như nay.
- Dán block dưới đây **cuối file** (ngoài block NLS). Thay `HSTS_MAX_AGE` bằng số `max-age=` đang dùng; dòng
  `location ~ ^/(...)` **copy nguyên** từ block NLS (dòng `grep` vừa in) để danh sách tiền tố API không lệch.

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name hopdongboiduong.hcmue.edu.vn;

    root /var/www/boiduongnls;
    index cong-don-vi.html;
    add_header Strict-Transport-Security "max-age=HSTS_MAX_AGE" always;

    location ~ ^/(...COPY TỪ BLOCK NLS...|cong-don-vi) {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $http_x_forwarded_proto;
    }

    # SPA: mọi route không khớp file tĩnh → entry Cổng đơn vị (không có $uri/ để / không rơi vào index.html của NLS).
    location / {
        try_files $uri /cong-don-vi.html;
    }

    location = /cong-don-vi.html {
        add_header Cache-Control "no-cache" always;
        add_header Strict-Transport-Security "max-age=HSTS_MAX_AGE" always;
    }

    location ~* \.(js|css|svg|png|jpg|jpeg|gif|ico|woff2?)$ {
        expires 30d;
        add_header Cache-Control "public, immutable";
        add_header Strict-Transport-Security "max-age=HSTS_MAX_AGE" always;
    }
}
```

```bash
sudo nginx -t && sudo systemctl reload nginx
```

### 1b. `frontend/.env` (VPS)

```bash
cd ~/apps/boi-duong-nls/frontend && cp .env .env.bak-hdbd-$(date +%F) && nano .env
```

```dotenv
VITE_API_BASE_URL=
VITE_SITE_URL=https://boiduongnls.hcmue.edu.vn
VITE_CONG_DON_VI_HOSTNAME=hopdongboiduong.hcmue.edu.vn
VITE_CONG_DON_VI_DUONG_DAN=/cdv
VITE_CONG_DON_VI_URL=https://boiduongnls.hcmue.edu.vn/cdv
```

- `VITE_API_BASE_URL` **rỗng**: mỗi trang gọi API ở chính tên miền của nó (không cần CORS chéo). Trang NLS và `/cdv`
  vẫn cùng origin như cũ.
- `VITE_CONG_DON_VI_URL` **giữ `/cdv`** tới khi tên miền mới chạy thật (bước 3).

Tùy chọn, vô hại: `backend/.env` thêm `https://hopdongboiduong.hcmue.edu.vn` vào `CORS_ORIGIN` (cách dấu phẩy),
rồi `pm2 reload` backend. **Không** đổi `FRONTEND_URL`.

### 1c. Deploy + kiểm chứng trên VPS (không cần IT)

```bash
cd ~/apps/boi-duong-nls/scripts/vps && bash 06-deploy.sh
sudo systemctl reload nginx
curl -s -H 'Host: hopdongboiduong.hcmue.edu.vn' http://127.0.0.1/ | grep -o '<title>[^<]*'          # Cổng đơn vị
curl -s -H 'Host: hopdongboiduong.hcmue.edu.vn' http://127.0.0.1/ho-so-don-vi | grep -o '<title>[^<]*' # Cổng đơn vị
curl -s -o /dev/null -w '%{http_code}\n' -H 'Host: hopdongboiduong.hcmue.edu.vn' http://127.0.0.1/auth/toi  # 401
curl -s http://127.0.0.1/ | grep -o '<title>[^<]*'                                                    # NLS như cũ
curl -s http://127.0.0.1/cdv/ | grep -o '<title>[^<]*'                                                # /cdv vẫn chạy
```

Mở `https://boiduongnls.hcmue.edu.vn` (NLS) và `/cdv` (đăng nhập trường) — phải như trước.

## 2. Sau khi IT bật

- Mở `https://hopdongboiduong.hcmue.edu.vn` → tab ghi "Cổng đơn vị…", đăng nhập trường được.
- Vẫn 503 → IT chưa gắn máy chủ. Ra **trang NLS** → proxy **không giữ `Host`**: xem
  `sudo tail -f /var/log/nginx/access.log` khi mở trang, báo IT.

## 3. Chuyển hẳn sang tên miền mới (khi bước 2 ổn)

1. `frontend/.env`: `VITE_CONG_DON_VI_URL=https://hopdongboiduong.hcmue.edu.vn` → `bash 06-deploy.sh` (link "Mở Cổng
   đơn vị" và ảnh chia sẻ Zalo trỏ tên miền mới).
2. Báo các trường dùng link mới. Sau một thời gian, trong block NLS thay 2 `location` `/cdv` bằng chuyển hướng (giữ
   `location = /cong-don-vi.html`), rồi `sudo nginx -t && sudo systemctl reload nginx`:

   ```nginx
   location = /cdv { return 301 https://hopdongboiduong.hcmue.edu.vn/; }
   location /cdv/ { rewrite ^/cdv/(.*)$ https://hopdongboiduong.hcmue.edu.vn/$1 permanent; }
   ```

   Phiên đăng nhập không đi theo (khác origin) — đơn vị đăng nhập lại 1 lần. Có thể để trống
   `VITE_CONG_DON_VI_DUONG_DAN` ở lần build sau.

## Quay lui

Không có dữ liệu để khôi phục. Khôi phục `frontend/.env.bak-hdbd-*` + `bash 06-deploy.sh`; khôi phục
`$F.bak-hdbd-*` + `sudo nginx -t && sudo systemctl reload nginx`.

## Ghi chú

- Từ main sau 8637942: `05-install-nginx.sh` **tự sinh** block này từ `DOMAIN_CONG_DON_VI` trong `00-config.sh`
  (NLS là `default_server`), sao lưu file cũ `*.bak-05-*`, `nginx -t` lỗi thì tự khôi phục; nếu file đang có 2 block
  mà `DOMAIN_CONG_DON_VI` trống thì script dừng, không xóa block. Chạy lại an toàn — đừng sửa tay file site nữa.
- `06-deploy.sh` cảnh báo khi Nginx thiếu block tên miền Cổng đơn vị hoặc `frontend/.env` thiếu
  `VITE_CONG_DON_VI_HOSTNAME` khớp tên miền.
- Từ main sau 8637942: tên cổng là "Cổng đơn vị – Bồi dưỡng giáo viên Trường Đại học Sư phạm Thành phố Hồ Chí Minh"
  (bỏ "HCMUE"); tiền tố email `[HCMUE-BDNLS]` và cột Excel KHTC giữ nguyên.
