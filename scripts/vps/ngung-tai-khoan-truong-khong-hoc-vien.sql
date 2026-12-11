-- NGƯNG tài khoản trường (vai trò truong) của các trường KHÔNG CÒN học viên: 0 hồ sơ học viên NLS và 0 người trong
-- danh sách tham gia của mọi đợt (NLS + HSG), không có hợp đồng đã nộp — vd. trường đã sáp nhập sang trường khác.
-- Ngưng = trang_thai 'ngung': không đăng nhập được, phiên đang mở bị chặn ngay ở request kế tiếp (JwtAuthGuard).
-- Mở lại được: Quản trị → Đơn vị & tài khoản → bật lại tài khoản. Không xóa gì.
--
-- Chạy thử (mặc định ROLLBACK) — in danh sách tài khoản sẽ ngưng để duyệt:
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -v quan_tri=<ten_dang_nhap_quan_tri> -f scripts/vps/ngung-tai-khoan-truong-khong-hoc-vien.sql
-- Chỉ xét một số trường (khuyên dùng): thêm -v ma=TR-AG-112,TR-AG-113,TR-AG-114
-- Ghi thật: thêm -v xac_nhan=1
\pset pager off
\if :{?quan_tri}
\else
  \echo 'Thiếu -v quan_tri=<tên đăng nhập quan_tri thực hiện>'
  \quit
\endif
\if :{?ma}
\else
  \set ma ''
\endif
BEGIN;

CREATE TEMP TABLE tham_so ON COMMIT DROP AS
SELECT ARRAY(SELECT DISTINCT upper(btrim(x)) FROM unnest(string_to_array(:'ma', ',')) x WHERE btrim(x) <> '') AS ma;

CREATE TEMP TABLE qt ON COMMIT DROP AS
SELECT id FROM nguoi_dung WHERE ten_dang_nhap = :'quan_tri' AND vai_tro = 'quan_tri' AND trang_thai = 'active';

CREATE TEMP TABLE ngung ON COMMIT DROP AS
SELECT n.id, n.ten_dang_nhap, d.id AS don_vi_id, d.ma_don_vi, d.ten_don_vi, n.dang_nhap_lan_cuoi
FROM nguoi_dung n
JOIN don_vi_cong_tac d ON d.id = n.don_vi_id
WHERE n.vai_tro = 'truong' AND n.trang_thai = 'active'
  AND ((SELECT cardinality(ma) FROM tham_so) = 0 OR upper(d.ma_don_vi) IN (SELECT unnest(ma) FROM tham_so))
  AND NOT EXISTS (SELECT 1 FROM hoc_vien h WHERE h.don_vi_cong_tac_id = d.id)
  AND NOT EXISTS (SELECT 1 FROM danh_sach_tham_gia s WHERE s.don_vi_id = d.id)
  AND NOT EXISTS (SELECT 1 FROM hop_dong_boi_duong h WHERE h.don_vi_id = d.id AND h.trang_thai_hop_dong = 'da_nop');

\echo '== Mã trường đã nêu nhưng KHÔNG ngưng (không có tài khoản truong đang hoạt động, hoặc trường còn học viên)'
SELECT m AS ma_khong_ngung FROM unnest((SELECT ma FROM tham_so)) m
WHERE m NOT IN (SELECT upper(ma_don_vi) FROM ngung WHERE ma_don_vi IS NOT NULL);

\echo '== Tài khoản sẽ NGƯNG'
SELECT ten_dang_nhap, ma_don_vi, ten_don_vi,
       to_char(dang_nhap_lan_cuoi + interval '7 hour', 'DD/MM/YYYY HH24:MI') AS dang_nhap_cuoi_vn
FROM ngung ORDER BY ma_don_vi;

\echo '== Kiểm tra chặn (phải = f)'
SELECT (SELECT count(*) FROM qt) <> 1 AS sai_tai_khoan_quan_tri;
DO $$
BEGIN
  IF (SELECT count(*) FROM qt) <> 1 THEN
    RAISE EXCEPTION 'DỪNG: sai tài khoản quan_tri — không ghi gì (ROLLBACK).';
  END IF;
END $$;

UPDATE nguoi_dung n SET trang_thai = 'ngung', updated_at = now() FROM ngung g WHERE n.id = g.id;

INSERT INTO nhat_ky_hoat_dong (hanh_dong, nguoi_dung_id, vai_tro, chi_tiet)
SELECT 'ngung_tk_truong_khong_hoc_vien', (SELECT id FROM qt), 'quan_tri', jsonb_build_object(
  'ghi_chu', 'SQL tay: scripts/vps/ngung-tai-khoan-truong-khong-hoc-vien.sql',
  'tai_khoan', jsonb_agg(jsonb_build_object('nguoi_dung_id', id, 'ten_dang_nhap', ten_dang_nhap,
                                            'don_vi_id', don_vi_id, 'ma_don_vi', ma_don_vi)))
FROM ngung HAVING count(*) > 0;

SELECT count(*) AS so_tai_khoan_ngung FROM ngung;

\if :{?xac_nhan}
  COMMIT;
  \echo '== ĐÃ GHI (COMMIT). Mở lại: Quản trị → Đơn vị & tài khoản → bật tài khoản.'
\else
  ROLLBACK;
  \echo '== CHẠY THỬ — đã ROLLBACK, không đổi gì. Thêm -v xac_nhan=1 để ghi thật.'
\endif
