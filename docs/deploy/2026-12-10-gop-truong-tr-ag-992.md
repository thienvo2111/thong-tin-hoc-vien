# Gộp trường sáp nhập TR-AG-112, 113, 114 → TR-AG-992 (boiduongnls + Cổng đơn vị)

- Ngày soạn: 2026-12-10
- Script: `scripts/vps/gop-truong-sap-nhap.sql` (psql, 1 transaction, mặc định chạy thử + ROLLBACK)
- **Không deploy code, không migration, không restart backend.** Chỉ sửa dữ liệu → **bắt buộc backup**.

## Vì sao không làm bằng giao diện

Danh sách trên Cổng đơn vị là **bản chụp** từ NLS (ADR 0015 M3). Nếu chỉ sửa trường công tác ở boiduongnls rồi
"Lấy danh sách từ khóa" lại, trường bị chụp lại sẽ **mất ý kiến Đồng ý và trạng thái Đã xác nhận** (X1), còn trường đã
nộp hợp đồng thì bị giữ nguyên (X5) → hai trang lệch nhau. Sửa từng dòng ở Cổng đơn vị (tick "Cập nhật luôn hồ sơ học
viên NLS") cũng đặt danh sách về Chờ xác nhận và phải làm ~200 lần.

Script đổi **cả hai phía trong cùng 1 transaction**: hoặc cả hai đổi, hoặc không đổi gì.

## Script làm gì

| Phía | Thay đổi |
|---|---|
| boiduongnls | Mọi hồ sơ `hoc_vien` của 112/113/114 → 992. Mỗi hồ sơ 1 dòng lịch sử (`don_vi_cong_tac_id`, vai trò quan_tri, kèm lý do). Ghi danh, phân lớp, điểm danh, kết quả không gắn trường → không đổi. |
| Cổng đơn vị | Dòng danh sách tham gia **các đợt NLS** của 3 trường → 992, **giữ nguyên** ý kiến Đồng ý từng dòng, suất, giai đoạn, lớp, ghi chú. |
| Hợp đồng 992 | Tạo nếu chưa có. **Đã xác nhận** khi mọi trường cũ có dòng đều Đã xác nhận và mọi dòng Đồng ý; có dòng Không đồng ý → Báo sai lệch; còn lại → Chờ xác nhận. Chưa có số hợp đồng → cấp số mới (max+1) ở lần tải mẫu / xuất KHTC kế tiếp. |
| Hợp đồng 112/113/114 | **Giữ lại** (0 người, về Chờ xác nhận, không nộp được) để số hợp đồng cũ không bị cấp lại cho trường khác. |
| Nhật ký | 1 dòng `nhat_ky_hoat_dong` `gop_truong_sap_nhap`: id học viên + id dòng theo từng trường cũ, trạng thái hợp đồng trước khi chuyển (đủ để hoàn tác). |
| Không đụng | Đợt HSG, tài khoản trường cũ, Hồ sơ đơn vị, điểm học, danh mục trường. |

**Tự chặn (không ghi gì)** khi: thiếu mã trường; 992 không phải trường đang hoạt động hoặc nằm ngoài Sở của đợt;
hợp đồng trường cũ/992 **đã nộp**; trường cũ còn **đề nghị sửa chờ**; tài khoản quan_tri sai; thiếu lý do.

Đã kiểm thử trên bản sao DB dev (15 tình huống: chạy thử không đổi gì, ghi thật, chạy lại lần 2, 3 kiểu trạng thái
hỗn hợp, 8 điều kiện chặn).

## 0. Chuẩn bị trên Cổng đơn vị (Quản trị)

1. Tiến độ đợt NLS → xem 3 trường 112/113/114:
   - Trường nào **Đã nộp hợp đồng** → **Mở lại hợp đồng** (ghi lý do "Sáp nhập vào TR-AG-992").
   - Trường nào còn **đề nghị sửa chờ** → Áp dụng / Từ chối hết.
2. Kiểm tra TR-AG-992 đã có trong Danh mục trường, thuộc Sở GD&ĐT An Giang (script tự kiểm lại).

## 1. Đưa script lên VPS (PowerShell máy cá nhân, tại thư mục repo)

Không cần `git pull` trên VPS (tránh kéo code chưa deploy):

```powershell
scp -P 2463 scripts\vps\gop-truong-sap-nhap.sql thienvpt@<IP-gateway>:~/
```

Trên VPS, bỏ ký tự xuống dòng Windows (nếu có) — `\if`/`\endif` của psql hỏng khi còn `\r`:

```bash
sed -i 's/\r$//' ~/gop-truong-sap-nhap.sql
```

## 2. Backup (trên VPS)

```bash
cd ~/apps/boi-duong-nls
export DB_URL="$(grep '^DATABASE_URL=' backend/.env | cut -d= -f2- | tr -d '"' | sed 's/?.*//')"
mkdir -p ~/backups/postgres
F=~/backups/postgres/truoc-gop-truong-992-$(date +%F-%H%M).dump
(umask 077; pg_dump "$DB_URL" -Fc -f "$F") && ls -lh "$F"
test -s "$F" || echo "Dump rỗng — DỪNG, không chạy bước 3"
```

## 3. Chạy thử (không ghi gì) — đọc kỹ kết quả

Thay `<qt>` bằng tên đăng nhập quan_tri của bạn:

```bash
psql "$DB_URL" -v ON_ERROR_STOP=1 -v cu=TR-AG-112,TR-AG-113,TR-AG-114 -v moi=TR-AG-992 \
  -v quan_tri=<qt> -v "ly_do=Sáp nhập TR-AG-112, 113, 114 thành Trường Trung cấp An Giang (TR-AG-992)" \
  -f ~/gop-truong-sap-nhap.sql | tee ~/gop-truong-992-chay-thu.txt
```

Kiểm tra:

- Bảng **Kiểm tra chặn**: mọi cột = `f`. Có `t` → script dừng, xử lý theo tên cột rồi chạy lại.
- **TRƯỚC khi chuyển**: số dòng, tổng suất, trạng thái từng trường khớp Tiến độ đợt trên cổng.
- **Chỉ để biết**: `dong_hsg` > 0 → trường có dòng HSG, **không** được chuyển (báo lại nếu cần chuyển cả HSG).
- **SAU khi chuyển**: 112/113/114 = 0 dòng, 0 học viên; 992 = tổng các trường cũ; trạng thái 992 đúng như mong đợi.
- Cảnh báo trùng học viên: 0 dòng.
- Dòng cuối: `CHẠY THỬ — đã ROLLBACK`.

## 4. Ghi thật

Cùng lệnh, thêm `-v xac_nhan=1`:

```bash
psql "$DB_URL" -v ON_ERROR_STOP=1 -v cu=TR-AG-112,TR-AG-113,TR-AG-114 -v moi=TR-AG-992 \
  -v quan_tri=<qt> -v "ly_do=Sáp nhập TR-AG-112, 113, 114 thành Trường Trung cấp An Giang (TR-AG-992)" \
  -v xac_nhan=1 -f ~/gop-truong-sap-nhap.sql | tee ~/gop-truong-992-ghi-that.txt
unset DB_URL
```

Dòng cuối phải là `ĐÃ GHI (COMMIT)`.

## 5. Sau khi ghi (giao diện)

1. **boiduongnls**: Danh sách học viên lọc TR-AG-992 → đủ số; 112/113/114 → 0.
2. **Cổng đơn vị** → Tiến độ đợt NLS: 992 có số người/suất = tổng 3 trường, trạng thái như bước 3.
3. **Cấp tài khoản** cho 992 (Tài khoản trường theo đợt) và gửi riêng cho trường.
4. 992 khai **Hồ sơ đơn vị** (MST, QHNS, người đại diện… của pháp nhân mới) → nộp hợp đồng. Hồ sơ 3 trường cũ không
   chép sang (pháp nhân khác, QHNS khác → STK chuyển khoản khác).
5. Báo KHTC: số hợp đồng của 112/113/114 (cột `stt_hop_dong` ở bảng TRƯỚC) bỏ không dùng; 992 nhận số mới. Hóa đơn
   trong sheet KHTC khớp theo mã trường + QHNS → hóa đơn mới phải ghi mã TR-AG-992.
6. Tuỳ chọn: chuyển 112/113/114 sang trạng thái ngừng trong Danh mục trường để học viên mới không chọn nhầm.

## Hoàn tác

Ưu tiên khôi phục backup bước 2 nếu chưa có thao tác mới sau khi gộp. Nếu đã có thao tác mới: nhật ký
`gop_truong_sap_nhap` chứa `hoc_vien_ids` và `dong_ids` theo từng trường cũ + `hop_dong_truoc` → viết SQL chuyển ngược
theo đúng các id đó (không dùng điều kiện theo trường mới, vì 992 có thể đã có học viên khác).

## 6. Trường 0 người: ẩn khỏi cổng + ngưng tài khoản (bổ sung 2026-12-10)

**Ẩn (code, cần deploy, không migration):** trường có dòng hợp đồng nhưng danh sách 0 người và chưa nộp không còn hiện
ở Tiến độ đợt (Quản trị, Sở/Phòng, Excel), danh sách Hợp đồng của Quản trị, Tài khoản trường theo đợt (không được cấp
tài khoản). Quy tắc chung: `hienTrongDot` trong `backend/src/cong-don-vi/quy-tac-hop-dong.ts`. Số hợp đồng đã cấp giữ nguyên.

**Ngưng tài khoản (dữ liệu, không cần deploy):** `scripts/vps/ngung-tai-khoan-truong-khong-hoc-vien.sql` — ngưng tài
khoản `truong` của trường 0 học viên NLS + 0 người trong mọi danh sách + không có hợp đồng đã nộp. Phiên đang mở bị chặn
ngay. Mở lại ở Quản trị → Đơn vị & tài khoản.

```bash
cd ~/apps/boi-duong-nls
export DB_URL="$(grep '^DATABASE_URL=' backend/.env | cut -d= -f2- | tr -d '"' | sed 's/?.*//')"
# chạy thử — xem danh sách "Tài khoản sẽ NGƯNG"
psql "$DB_URL" -v ON_ERROR_STOP=1 -v quan_tri=<qt> -v ma=TR-AG-112,TR-AG-113,TR-AG-114 -f ~/ngung-tai-khoan-truong-khong-hoc-vien.sql
# ghi thật: thêm -v xac_nhan=1
unset DB_URL
```
