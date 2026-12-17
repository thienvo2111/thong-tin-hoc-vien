# Hóa đơn từ Google Sheet KHTC trên Cổng đơn vị (2026-12-10)

Trường mở trang Hợp đồng → thẻ **Hóa đơn**: ngày, nội dung, số lượng × đơn giá, tổng cộng, nút
**Xem hóa đơn nháp** (link Google Drive). Quản trị mở trang Hợp đồng → thẻ **Hóa đơn từ Google Sheet (KHTC)**:
số dòng khớp, dòng nào chưa hiện cho trường (kèm số dòng trên sheet + lý do), nút **Đọc lại sheet**.

- **Không migration**, không đổi dữ liệu. Chưa cấu hình → tính năng tắt, mọi thứ như cũ.
- Máy chủ đọc sheet bằng **tài khoản dịch vụ Google** (quyền `spreadsheets.readonly`), đệm 5 phút.
- Trường **không bao giờ** nhận link sheet: tab "Hợp đồng" chứa STK/CCCD cá nhân.

## Quy tắc khớp dòng ↔ trường

| Cột sheet (tab VNPT) | Dùng để |
|---|---|
| `Extra1` = `<số hợp đồng>-HCMUE<QHNS>` (vd `128.78/HĐ-ĐHSP-HCMUE1005773`; mẫu KHTC từ 11/12/2026) | số hợp đồng trên cổng (cùng số ở nhiều đợt → phân định bằng QHNS) |
| `MaDVQHNSach` | phải trùng QHNS trong Extra1, và trùng QHNS ở Hồ sơ đơn vị (nếu trường đã khai) |
| `NgayHoaDon`, `SanPham`, `SoLuong`, `DonGia`, `TongCong`, `Fkey` | hiển thị |
| `Hóa đơn thật` (từ 17/12/2026) | nút **Xem hóa đơn**; chỉ chấp nhận `https://….vnpt-invoice.com.vn/…` |
| `Link hóa đơn NHÁP` | nút **Xem hóa đơn nháp**, chỉ hiện khi dòng chưa có `Hóa đơn thật`; chỉ chấp nhận `https://drive.google.com/…` |

**Một hợp đồng nhiều hóa đơn** (vd bổ sung người, đợt 2): mỗi dòng là 1 hóa đơn, cùng `Extra1`. Trường thấy đủ, gom theo
số hợp đồng, có số thứ tự và tổng. Quản trị thấy danh sách "Hợp đồng có nhiều hóa đơn" để đối chiếu nhập trùng.

Sheet KHTC là chuẩn: Excel KHTC xuất từ cổng giữ đúng bố cục cột tab "Hợp đồng" (Số HĐ…Ngày NT ở AI–AL, Mã trường AM, STK AT) — không tự đổi thứ tự cột.
Dòng lệch **không hiện** cho trường nào (không đoán) — Quản trị xem lý do ở thẻ kiểm tra, báo KHTC sửa sheet.
Đổi tên cột bắt buộc (`Extra1`, `MaDVQHNSach`, `TongCong`), hoặc mất cả 2 cột link → không dòng nào hiện.
File PDF nháp phải để "Bất kỳ ai có đường liên kết – Người xem" thì trường mới mở được.

## 1. Tạo tài khoản dịch vụ (người có quyền Google Cloud của trường làm, một lần)

1. https://console.cloud.google.com → tạo project (vd `cong-hop-dong`).
2. **APIs & Services → Library** → bật **Google Sheets API**.
3. **IAM & Admin → Service Accounts → Create** (vd `doc-hoa-don`), **không** cấp role nào.
4. Vào tài khoản vừa tạo → **Keys → Add key → JSON** → tải file về (chỉ tải 1 lần, giữ kín).
5. Ghi lại email dạng `doc-hoa-don@<project>.iam.gserviceaccount.com`.

Nếu tổ chức chặn tạo khóa (policy `iam.disableServiceAccountKeyCreation`) → nhờ quản trị Google Workspace mở cho project này.

## 2. Chia sẻ sheet cho tài khoản dịch vụ

Khuyến nghị: tạo **sheet riêng** chỉ chứa dữ liệu hóa đơn, không chia sẻ thẳng file gốc có tab "Hợp đồng":

1. Tạo Google Sheet mới (vd `hoa-don-cong-don-vi`), ô A1 của tab `VNPT`:
   `=IMPORTRANGE("<link file khtc-hop-dong>"; "VNPT!A:AZ")` → bấm **Cho phép truy cập**.
2. **Chia sẻ** sheet mới cho email tài khoản dịch vụ, quyền **Người xem**.
3. Lấy ID sheet: phần giữa `/d/` và `/edit` trên URL.

(Chia sẻ thẳng file gốc cũng chạy được, nhưng tài khoản dịch vụ khi đó đọc được cả tab "Hợp đồng".)

## 3. Cấu hình VPS

File khóa để **ngoài** thư mục repo (`~/apps/boi-duong-nls` là bản git checkout). Trên VPS:

```bash
mkdir -p ~/secrets && chmod 700 ~/secrets
```

Chép file khóa lên (từ máy của mình, PowerShell):

```powershell
scp .\khoa-doc-hoa-don.json <user>@<vps>:~/secrets/google-sa.json
```

Trên VPS:

```bash
chmod 600 ~/secrets/google-sa.json
nano ~/apps/boi-duong-nls/backend/.env
```

Thêm:

```
HOA_DON_SHEET_ID=<id sheet ở bước 2>
GOOGLE_SA_KEY_FILE=/home/<user>/secrets/google-sa.json
HOA_DON_SHEET_RANGE=VNPT
```

## 4. Deploy

```bash
cd ~/apps/boi-duong-nls/scripts/vps && bash 06-deploy.sh && sudo systemctl reload nginx
```

## 5. Kiểm tra

1. Quản trị → Hợp đồng → thẻ **Hóa đơn từ Google Sheet (KHTC)** → **Đọc lại sheet**.
   - `403 … does not have permission` → chưa chia sẻ sheet cho email tài khoản dịch vụ.
   - `404` → sai `HOA_DON_SHEET_ID`. `Unable to parse range` → sai `HOA_DON_SHEET_RANGE`.
   - `ENOENT` → sai đường dẫn `GOOGLE_SA_KEY_FILE`. `invalid_grant` → khóa đã bị xóa/thu hồi, hoặc đồng hồ VPS lệch (kiểm tra NTP).
2. Xem danh sách "Chưa hiện cho trường" → báo KHTC sửa `Extra1`/`MaDVQHNSach` ở các dòng đó.
3. Đăng nhập 1 tài khoản trường có hóa đơn → trang Hợp đồng → thấy thẻ **Hóa đơn**, bấm **Xem hóa đơn nháp** mở được PDF.

Tắt khẩn: xóa `HOA_DON_SHEET_ID` trong `.env` rồi chạy lại `06-deploy.sh` (pm2 reload --update-env). Thu hồi: xóa khóa ở Google Cloud.
