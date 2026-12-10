-- GỘP TRƯỜNG SÁP NHẬP: chuyển học viên NLS của các trường cũ sang 1 trường mới, ĐỒNG THỜI ở boiduongnls và
-- Cổng đơn vị (hopdongboiduong), trong 1 transaction — không bao giờ chỉ đổi 1 phía.
--
--   boiduongnls  : hoc_vien.don_vi_cong_tac_id cũ → mới (mọi hồ sơ của trường cũ) + lịch sử hồ sơ (vai trò quan_tri).
--   Cổng đơn vị  : dòng danh sách tham gia các đợt NLS của trường cũ → trường mới, GIỮ NGUYÊN ý kiến từng dòng,
--                  suất, giai đoạn, lớp, ghi chú (không "Lấy danh sách từ khóa" lại → không mất xác nhận).
--                  Hợp đồng trường mới (tạo nếu chưa có): Đã xác nhận khi MỌI trường nguồn có dòng đều Đã xác nhận
--                  và mọi dòng Đồng ý; có dòng Không đồng ý → Báo sai lệch; còn lại → Chờ xác nhận.
--                  Hợp đồng trường cũ GIỮ LẠI (0 người, về Chờ xác nhận) để số hợp đồng cũ không bị cấp lại
--                  (số cấp theo max+1). Trường mới chưa có số → cấp số mới ở lần tải mẫu / xuất KHTC kế tiếp.
--   Không đụng    : đợt HSG, tài khoản trường cũ, hồ sơ đơn vị, điểm học, ghi danh/phân lớp/điểm danh (không gắn trường).
--
-- CHẶN (ROLLBACK, không ghi gì) khi: thiếu/trùng mã trường; trường mới không phải trường đang hoạt động hoặc
-- ngoài phạm vi Sở của đợt; hợp đồng trường cũ/mới ĐÃ NỘP (Quản trị Mở lại trước); trường cũ còn đề nghị sửa
-- CHỜ xử lý (Áp dụng/Từ chối trước); tài khoản quan_tri không đúng; thiếu lý do.
--
-- Chạy thử (mặc định ROLLBACK, không đổi gì):
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -v cu=TR-AG-112,TR-AG-113,TR-AG-114 -v moi=TR-AG-992 \
--     -v quan_tri=<ten_dang_nhap_quan_tri> -v "ly_do=Sáp nhập 3 trường thành Trường Trung cấp An Giang" \
--     -f scripts/vps/gop-truong-sap-nhap.sql
-- Ghi thật: thêm -v xac_nhan=1
\pset pager off
\if :{?cu}
\else
  \echo 'Thiếu -v cu=<mã trường cũ, cách nhau dấu phẩy>'
  \quit
\endif
\if :{?moi}
\else
  \echo 'Thiếu -v moi=<mã trường mới>'
  \quit
\endif
\if :{?quan_tri}
\else
  \echo 'Thiếu -v quan_tri=<tên đăng nhập quan_tri thực hiện>'
  \quit
\endif
\if :{?ly_do}
\else
  \echo 'Thiếu -v ly_do=<lý do>'
  \quit
\endif
BEGIN;

CREATE TEMP TABLE tham_so ON COMMIT DROP AS
SELECT ARRAY(SELECT DISTINCT upper(btrim(x)) FROM unnest(string_to_array(:'cu', ',')) x WHERE btrim(x) <> '') AS ma_cu,
       upper(btrim(:'moi')) AS ma_moi, btrim(:'ly_do') AS ly_do;

CREATE TEMP TABLE truong_cu ON COMMIT DROP AS
SELECT d.id, d.ma_don_vi, d.ten_don_vi FROM don_vi_cong_tac d, tham_so t WHERE upper(d.ma_don_vi) = ANY (t.ma_cu);

CREATE TEMP TABLE truong_moi ON COMMIT DROP AS
SELECT d.id, d.ma_don_vi, d.ten_don_vi, d.loai_don_vi::text AS loai, d.trang_thai::text AS trang_thai
FROM don_vi_cong_tac d, tham_so t WHERE upper(d.ma_don_vi) = t.ma_moi;

CREATE TEMP TABLE qt ON COMMIT DROP AS
SELECT id FROM nguoi_dung WHERE ten_dang_nhap = :'quan_tri' AND vai_tro = 'quan_tri' AND trang_thai = 'active';

-- Đợt NLS có dòng danh sách hoặc hợp đồng của trường cũ.
CREATE TEMP TABLE dot_nls ON COMMIT DROP AS
SELECT dt.id, dt.ten, dt.so_gddt_id FROM dot_trien_khai dt
WHERE dt.chuong_trinh = 'nls'
  AND (EXISTS (SELECT 1 FROM danh_sach_tham_gia s WHERE s.dot_trien_khai_id = dt.id AND s.don_vi_id IN (SELECT id FROM truong_cu))
    OR EXISTS (SELECT 1 FROM hop_dong_boi_duong h WHERE h.dot_trien_khai_id = dt.id AND h.don_vi_id IN (SELECT id FROM truong_cu)));

\echo '== Khóa hợp đồng trường cũ + mới trong các đợt NLS (chặn trường thao tác đồng thời)'
SELECT count(*) AS so_hop_dong_da_khoa FROM (
  SELECT 1 FROM hop_dong_boi_duong
  WHERE dot_trien_khai_id IN (SELECT id FROM dot_nls)
    AND don_vi_id IN (SELECT id FROM truong_cu UNION SELECT id FROM truong_moi)
  ORDER BY don_vi_id FOR UPDATE) x;

CREATE TEMP TABLE hd_truoc ON COMMIT DROP AS
SELECT h.dot_trien_khai_id AS dot_id, h.don_vi_id, h.trang_thai_danh_sach::text AS tt_ds,
       h.trang_thai_hop_dong::text AS tt_hd, h.stt_hop_dong, h.han_rieng,
       (SELECT count(*) FROM danh_sach_tham_gia s
        WHERE s.dot_trien_khai_id = h.dot_trien_khai_id AND s.don_vi_id = h.don_vi_id) AS so_dong
FROM hop_dong_boi_duong h
WHERE h.dot_trien_khai_id IN (SELECT id FROM dot_nls)
  AND h.don_vi_id IN (SELECT id FROM truong_cu UNION SELECT id FROM truong_moi);

\echo '== Trường cũ / mới'
SELECT CASE WHEN m.id IS NULL THEN 'cũ' ELSE 'MỚI' END AS vai, d.ma_don_vi, d.ten_don_vi, d.loai_don_vi,
       d.trang_thai, cha.ma_don_vi AS don_vi_cha,
       (SELECT count(*) FROM hoc_vien h WHERE h.don_vi_cong_tac_id = d.id) AS so_hoc_vien,
       (SELECT count(*) FROM nguoi_dung n WHERE n.don_vi_id = d.id) AS so_tai_khoan,
       EXISTS (SELECT 1 FROM ho_so_don_vi s WHERE s.don_vi_id = d.id) AS co_ho_so_don_vi
FROM don_vi_cong_tac d
LEFT JOIN truong_moi m ON m.id = d.id
LEFT JOIN don_vi_cong_tac cha ON cha.id = d.don_vi_cha_id
WHERE d.id IN (SELECT id FROM truong_cu UNION SELECT id FROM truong_moi)
ORDER BY vai DESC, d.ma_don_vi;

\echo '== Cổng đơn vị — TRƯỚC khi chuyển (đợt NLS × trường)'
SELECT dn.ten AS dot, d.ma_don_vi, t.so_dong,
       (SELECT coalesce(sum(s.ty_le_suat), 0) FROM danh_sach_tham_gia s
        WHERE s.dot_trien_khai_id = t.dot_id AND s.don_vi_id = t.don_vi_id) AS tong_suat,
       (SELECT count(*) FROM danh_sach_tham_gia s
        WHERE s.dot_trien_khai_id = t.dot_id AND s.don_vi_id = t.don_vi_id AND s.y_kien_truong = 'dong_y') AS dong_y,
       (SELECT count(*) FROM danh_sach_tham_gia s
        WHERE s.dot_trien_khai_id = t.dot_id AND s.don_vi_id = t.don_vi_id AND s.y_kien_truong = 'khong_dong_y') AS khong_dong_y,
       t.tt_ds AS trang_thai_ds, t.tt_hd AS trang_thai_hd, t.stt_hop_dong,
       to_char(t.han_rieng + interval '7 hour', 'DD/MM/YYYY') AS han_rieng_vn,
       (SELECT count(*) FROM de_nghi_sua_danh_sach g
        WHERE g.dot_trien_khai_id = t.dot_id AND g.don_vi_id = t.don_vi_id AND g.trang_thai = 'cho') AS de_nghi_cho
FROM hd_truoc t JOIN dot_nls dn ON dn.id = t.dot_id JOIN don_vi_cong_tac d ON d.id = t.don_vi_id
ORDER BY dn.ten, d.ma_don_vi;

\echo '== Chỉ để biết (KHÔNG chuyển): dòng HSG, tài khoản, điểm học, khóa đặt hàng của trường cũ'
SELECT d.ma_don_vi,
       (SELECT count(*) FROM danh_sach_tham_gia s JOIN dot_trien_khai dt ON dt.id = s.dot_trien_khai_id
        WHERE s.don_vi_id = d.id AND dt.chuong_trinh = 'hsg') AS dong_hsg,
       (SELECT string_agg(n.ten_dang_nhap || ' (' || n.vai_tro || ')', ', ') FROM nguoi_dung n
        WHERE n.don_vi_id = d.id AND n.vai_tro <> 'hoc_vien') AS tai_khoan_don_vi,
       (SELECT count(*) FROM diem_hoc x WHERE x.don_vi_id = d.id) AS diem_hoc,
       (SELECT count(*) FROM khoa_boi_duong k WHERE k.don_vi_dat_hang_id = d.id) AS khoa_dat_hang
FROM truong_cu d ORDER BY d.ma_don_vi;

\echo '== Kiểm tra chặn (mọi cột phải = f)'
CREATE TEMP TABLE chan ON COMMIT DROP AS
WITH RECURSIVE to_tien AS (
  SELECT d.id, d.don_vi_cha_id FROM don_vi_cong_tac d WHERE d.id = (SELECT id FROM truong_moi LIMIT 1)
  UNION ALL
  SELECT d.id, d.don_vi_cha_id FROM don_vi_cong_tac d JOIN to_tien t ON d.id = t.don_vi_cha_id
)
SELECT
  (SELECT count(*) FROM truong_cu) <> (SELECT cardinality(ma_cu) FROM tham_so)
    OR (SELECT cardinality(ma_cu) FROM tham_so) = 0 AS thieu_ma_truong_cu,
  (SELECT count(*) FROM truong_moi) <> 1
    OR EXISTS (SELECT 1 FROM truong_moi WHERE loai <> 'truong' OR trang_thai <> 'active') AS truong_moi_khong_hop_le,
  EXISTS (SELECT 1 FROM truong_cu c JOIN truong_moi m ON m.id = c.id) AS truong_moi_nam_trong_ds_cu,
  EXISTS (SELECT 1 FROM dot_nls dn WHERE NOT EXISTS (SELECT 1 FROM to_tien t WHERE t.id = dn.so_gddt_id))
    AS truong_moi_ngoai_pham_vi_so,
  EXISTS (SELECT 1 FROM hd_truoc WHERE tt_hd = 'da_nop') AS co_hop_dong_da_nop,
  EXISTS (SELECT 1 FROM de_nghi_sua_danh_sach g
          WHERE g.dot_trien_khai_id IN (SELECT id FROM dot_nls)
            AND g.don_vi_id IN (SELECT id FROM truong_cu) AND g.trang_thai = 'cho') AS truong_cu_con_de_nghi_cho,
  (SELECT count(*) FROM qt) <> 1 AS sai_tai_khoan_quan_tri,
  (SELECT ly_do FROM tham_so) = '' AS thieu_ly_do;
SELECT * FROM chan;

DO $$
DECLARE c chan%ROWTYPE;
BEGIN
  SELECT * INTO c FROM chan;
  IF c.thieu_ma_truong_cu OR c.truong_moi_khong_hop_le OR c.truong_moi_nam_trong_ds_cu
     OR c.truong_moi_ngoai_pham_vi_so OR c.co_hop_dong_da_nop OR c.truong_cu_con_de_nghi_cho
     OR c.sai_tai_khoan_quan_tri OR c.thieu_ly_do THEN
    RAISE EXCEPTION 'DỪNG: có điều kiện chặn = t ở bảng trên — không ghi gì (ROLLBACK).';
  END IF;
END $$;

-- Ghi lại id trước khi đổi (để nhật ký đủ dữ liệu hoàn tác).
CREATE TEMP TABLE hv_chuyen ON COMMIT DROP AS
SELECT h.id, h.don_vi_cong_tac_id AS tu FROM hoc_vien h WHERE h.don_vi_cong_tac_id IN (SELECT id FROM truong_cu);

CREATE TEMP TABLE dong_chuyen ON COMMIT DROP AS
SELECT s.id, s.dot_trien_khai_id AS dot_id, s.don_vi_id AS tu FROM danh_sach_tham_gia s
WHERE s.dot_trien_khai_id IN (SELECT id FROM dot_nls) AND s.don_vi_id IN (SELECT id FROM truong_cu);

-- 1) Hợp đồng trường mới cho mỗi đợt NLS có dòng chuyển sang (M5: (đợt, trường) có danh sách thì có hợp đồng).
INSERT INTO hop_dong_boi_duong (dot_trien_khai_id, don_vi_id)
SELECT DISTINCT d.dot_id, (SELECT id FROM truong_moi) FROM dong_chuyen d
ON CONFLICT (dot_trien_khai_id, don_vi_id) DO NOTHING;

-- 2) Cổng đơn vị: chuyển dòng, giữ nguyên ý kiến của trường.
UPDATE danh_sach_tham_gia s SET don_vi_id = (SELECT id FROM truong_moi), updated_at = now()
FROM dong_chuyen d WHERE s.id = d.id;

-- 3) boiduongnls: chuyển hồ sơ + lịch sử như Quản trị sửa trường công tác.
UPDATE hoc_vien h SET don_vi_cong_tac_id = (SELECT id FROM truong_moi), updated_at = now()
FROM hv_chuyen c WHERE h.id = c.id;

INSERT INTO lich_su_thay_doi_ho_so (hoc_vien_id, truong, gia_tri_cu, gia_tri_moi, la_truong_goc_moet,
                                    nguoi_sua_id, vai_tro_nguoi_sua, ly_do)
SELECT c.id, 'don_vi_cong_tac_id', c.tu::text, (SELECT id FROM truong_moi)::text, true,
       (SELECT id FROM qt), 'quan_tri', (SELECT ly_do FROM tham_so)
FROM hv_chuyen c;

-- 4) Trạng thái danh sách trường mới (X1/X2), tính trên dòng SAU khi chuyển.
UPDATE hop_dong_boi_duong h
SET trang_thai_danh_sach = k.tt::trang_thai_danh_sach_truong,
    thao_tac_cuoi_boi = (SELECT id FROM qt), thao_tac_cuoi_luc = now(), updated_at = now()
FROM (
  SELECT dn.id AS dot_id,
    CASE
      WHEN bool_or(s.y_kien_truong = 'khong_dong_y')
        OR EXISTS (SELECT 1 FROM de_nghi_sua_danh_sach g WHERE g.dot_trien_khai_id = dn.id
                   AND g.don_vi_id = (SELECT id FROM truong_moi) AND g.trang_thai = 'cho') THEN 'bao_sai_lech'
      WHEN count(s.id) > 0
        AND bool_and(coalesce(s.y_kien_truong, '') = 'dong_y')
        AND NOT EXISTS (SELECT 1 FROM hd_truoc t WHERE t.dot_id = dn.id AND t.so_dong > 0 AND t.tt_ds <> 'da_xac_nhan')
        THEN 'da_xac_nhan'
      ELSE 'cho_xac_nhan'
    END AS tt
  FROM dot_nls dn
  LEFT JOIN danh_sach_tham_gia s ON s.dot_trien_khai_id = dn.id AND s.don_vi_id = (SELECT id FROM truong_moi)
  GROUP BY dn.id
) k
WHERE h.dot_trien_khai_id = k.dot_id AND h.don_vi_id = (SELECT id FROM truong_moi);

-- 5) Hợp đồng trường cũ: giữ dòng (giữ số hợp đồng), danh sách rỗng → Chờ xác nhận (không nộp được, X4).
UPDATE hop_dong_boi_duong h
SET trang_thai_danh_sach = 'cho_xac_nhan', thao_tac_cuoi_boi = (SELECT id FROM qt), thao_tac_cuoi_luc = now(),
    updated_at = now()
WHERE h.dot_trien_khai_id IN (SELECT id FROM dot_nls) AND h.don_vi_id IN (SELECT id FROM truong_cu);

-- 6) Nhật ký (không PII): đủ id để hoàn tác + trạng thái hợp đồng trước khi chuyển.
INSERT INTO nhat_ky_hoat_dong (hanh_dong, nguoi_dung_id, vai_tro, chi_tiet)
SELECT 'gop_truong_sap_nhap', (SELECT id FROM qt), 'quan_tri', jsonb_build_object(
  'ly_do', (SELECT ly_do FROM tham_so),
  'ghi_chu', 'SQL tay: scripts/vps/gop-truong-sap-nhap.sql',
  'truong_moi', (SELECT jsonb_build_object('id', id, 'ma', ma_don_vi) FROM truong_moi),
  'truong_cu', (SELECT jsonb_agg(jsonb_build_object(
      'id', c.id, 'ma', c.ma_don_vi,
      'hoc_vien_ids', coalesce((SELECT jsonb_agg(h.id) FROM hv_chuyen h WHERE h.tu = c.id), '[]'::jsonb),
      'dong_ids', coalesce((SELECT jsonb_agg(d.id) FROM dong_chuyen d WHERE d.tu = c.id), '[]'::jsonb)))
    FROM truong_cu c),
  'hop_dong_truoc', coalesce((SELECT jsonb_agg(to_jsonb(t)) FROM hd_truoc t), '[]'::jsonb));

\echo '== Cổng đơn vị — SAU khi chuyển (trường cũ phải 0 dòng; trường mới = tổng các trường cũ)'
SELECT dn.ten AS dot, d.ma_don_vi,
       (SELECT count(*) FROM danh_sach_tham_gia s WHERE s.dot_trien_khai_id = h.dot_trien_khai_id AND s.don_vi_id = h.don_vi_id) AS so_dong,
       (SELECT coalesce(sum(s.ty_le_suat), 0) FROM danh_sach_tham_gia s
        WHERE s.dot_trien_khai_id = h.dot_trien_khai_id AND s.don_vi_id = h.don_vi_id) AS tong_suat,
       h.trang_thai_danh_sach, h.trang_thai_hop_dong, h.stt_hop_dong
FROM hop_dong_boi_duong h JOIN dot_nls dn ON dn.id = h.dot_trien_khai_id JOIN don_vi_cong_tac d ON d.id = h.don_vi_id
WHERE h.don_vi_id IN (SELECT id FROM truong_cu UNION SELECT id FROM truong_moi)
ORDER BY dn.ten, d.ma_don_vi;

\echo '== Cảnh báo: 1 học viên có > 1 dòng trong cùng đợt ở trường mới (nên = 0 dòng)'
SELECT dn.ten AS dot, s.hoc_vien_id, count(*) AS so_dong
FROM danh_sach_tham_gia s JOIN dot_nls dn ON dn.id = s.dot_trien_khai_id
WHERE s.don_vi_id = (SELECT id FROM truong_moi) AND s.hoc_vien_id IS NOT NULL
GROUP BY dn.ten, s.hoc_vien_id HAVING count(*) > 1;

\echo '== boiduongnls — SAU khi chuyển (trường cũ phải 0 học viên)'
SELECT d.ma_don_vi, (SELECT count(*) FROM hoc_vien h WHERE h.don_vi_cong_tac_id = d.id) AS so_hoc_vien
FROM don_vi_cong_tac d WHERE d.id IN (SELECT id FROM truong_cu UNION SELECT id FROM truong_moi) ORDER BY d.ma_don_vi;
SELECT (SELECT count(*) FROM hv_chuyen) AS hoc_vien_da_chuyen, (SELECT count(*) FROM dong_chuyen) AS dong_da_chuyen;

\if :{?xac_nhan}
  COMMIT;
  \echo '== ĐÃ GHI (COMMIT). Tiếp theo: cấp tài khoản cho trường mới trên Cổng đơn vị, trường mới khai Hồ sơ đơn vị.'
\else
  ROLLBACK;
  \echo '== CHẠY THỬ — đã ROLLBACK, không đổi gì. Thêm -v xac_nhan=1 để ghi thật.'
\endif
