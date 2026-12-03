-- KHÔI PHỤC 1 dòng danh sách tham gia đã bị xóa do Quản trị "Áp dụng" nhầm đề nghị BỚT người (Cổng đơn vị).
-- Dòng được dựng lại từ bản chụp trong nhật ký (hanh_dong ap_dung_de_nghi_sua_danh_sach, loai bot):
-- đúng id cũ, đợt, trường, họ tên, ngày sinh, giới tính, mã gốc, lớp, giai đoạn, suất, ghi chú, LIÊN KẾT hồ sơ học viên.
-- Ý kiến trường để trống. Đề nghị cũ giữ nguyên "Đã áp dụng" (lịch sử); thêm 1 dòng nhật ký hoàn tác.
-- Sau khi khôi phục: Quản trị Sửa dòng trên Cổng đơn vị (đổi Trường + tick "Cập nhật luôn hồ sơ học viên NLS")
-- → hệ thống tính lại trạng thái cả 2 trường và đồng bộ hồ sơ sang boiduongnls.
--
-- Chặn (không khôi phục) khi: dòng id đó đã có lại; học viên đã có dòng khác trong cùng đợt; hợp đồng trường cũ đã nộp.
--
-- Chạy thử (mặc định ROLLBACK, không đổi gì):
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -v so_ddcn=089187009370 -f scripts/vps/khoi-phuc-dong-bot-nham.sql
-- Ghi thật:
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -v so_ddcn=089187009370 -v xac_nhan=1 -f scripts/vps/khoi-phuc-dong-bot-nham.sql
\pset pager off
\if :{?so_ddcn}
\else
  \echo 'Thiếu -v so_ddcn=<số định danh cá nhân 12 số của học viên>'
  \quit
\endif
BEGIN;

-- Lần áp dụng bớt gần nhất trên dòng gắn hồ sơ học viên có số định danh này.
CREATE TEMP TABLE ban_goc ON COMMIT DROP AS
SELECT n.id AS nhat_ky_id, n.thoi_gian, n.nguoi_dung_id,
       (n.chi_tiet->>'dong_id')::uuid AS dong_id,
       (n.chi_tiet->>'dot_trien_khai_id')::uuid AS dot_id,
       n.chi_tiet->>'de_nghi_id' AS de_nghi_id,
       n.chi_tiet->'truoc' AS truoc,
       hv.id AS hoc_vien_id
FROM nhat_ky_hoat_dong n
JOIN hoc_vien hv ON hv.id::text = n.chi_tiet->'truoc'->>'hoc_vien_id'
WHERE n.hanh_dong = 'ap_dung_de_nghi_sua_danh_sach'
  AND n.chi_tiet->>'loai' = 'bot'
  AND hv.so_dinh_danh_ca_nhan = :'so_ddcn'
ORDER BY n.thoi_gian DESC
LIMIT 1;

\echo '== Dòng sẽ khôi phục (từ nhật ký áp dụng bớt)'
SELECT to_char(b.thoi_gian + interval '7 hour', 'DD/MM/YYYY HH24:MI') AS bot_luc_vn,
       u.ten_dang_nhap AS bot_boi, dv.ten_don_vi AS truong_cu,
       b.truoc->>'ho_ten' AS ho_ten, b.truoc->>'ngay_sinh' AS ngay_sinh, b.truoc->>'lop' AS lop,
       b.truoc->>'giai_doan' AS giai_doan, b.truoc->>'ty_le_suat' AS suat
FROM ban_goc b
LEFT JOIN nguoi_dung u ON u.id = b.nguoi_dung_id
LEFT JOIN don_vi_cong_tac dv ON dv.id::text = b.truoc->>'don_vi_id';

\echo '== Kiểm tra chặn (mọi cột phải = f)'
SELECT EXISTS (SELECT 1 FROM danh_sach_tham_gia l, ban_goc b WHERE l.id = b.dong_id) AS dong_da_co_lai,
       EXISTS (SELECT 1 FROM danh_sach_tham_gia l, ban_goc b
               WHERE l.dot_trien_khai_id = b.dot_id AND l.hoc_vien_id = b.hoc_vien_id) AS hv_da_co_dong_khac,
       EXISTS (SELECT 1 FROM hop_dong_boi_duong h, ban_goc b
               WHERE h.dot_trien_khai_id = b.dot_id AND h.don_vi_id::text = b.truoc->>'don_vi_id'
                 AND h.trang_thai_hop_dong = 'da_nop') AS truong_cu_da_nop;

-- Chỉ ghi nhật ký hoàn tác khi thật sự chèn được dòng (CTE RETURNING).
WITH chen AS (
  INSERT INTO danh_sach_tham_gia (id, dot_trien_khai_id, don_vi_id, ho_ten, ngay_sinh, gioi_tinh, ma_goc, lop,
                                  giai_doan, ty_le_suat, ghi_chu, y_kien_truong, hoc_vien_id, created_by,
                                  created_at, updated_at)
  SELECT b.dong_id, b.dot_id, (b.truoc->>'don_vi_id')::uuid, b.truoc->>'ho_ten', (b.truoc->>'ngay_sinh')::date,
         b.truoc->>'gioi_tinh', b.truoc->>'ma_goc', b.truoc->>'lop',
         (b.truoc->>'giai_doan')::giai_doan_tham_gia, (b.truoc->>'ty_le_suat')::numeric, b.truoc->>'ghi_chu',
         NULL, b.hoc_vien_id, b.nguoi_dung_id, now(), now()
  FROM ban_goc b
  WHERE NOT EXISTS (SELECT 1 FROM danh_sach_tham_gia l WHERE l.id = b.dong_id)
    AND NOT EXISTS (SELECT 1 FROM danh_sach_tham_gia l
                    WHERE l.dot_trien_khai_id = b.dot_id AND l.hoc_vien_id = b.hoc_vien_id)
    AND NOT EXISTS (SELECT 1 FROM hop_dong_boi_duong h
                    WHERE h.dot_trien_khai_id = b.dot_id AND h.don_vi_id::text = b.truoc->>'don_vi_id'
                      AND h.trang_thai_hop_dong = 'da_nop')
  RETURNING id
)
INSERT INTO nhat_ky_hoat_dong (hanh_dong, vai_tro, hoc_vien_id, chi_tiet)
SELECT 'hoan_tac_bot_dong_danh_sach', 'quan_tri', b.hoc_vien_id,
       jsonb_build_object('dong_id', b.dong_id, 'dot_trien_khai_id', b.dot_id, 'de_nghi_id', b.de_nghi_id,
                          'nhat_ky_ap_dung_id', b.nhat_ky_id, 'ghi_chu', 'SQL tay: khoi phuc dong bi bot nham')
FROM ban_goc b JOIN chen ON chen.id = b.dong_id;

\echo '== Sau khi khôi phục (INSERT 0 1 ở trên = đã khôi phục; phải có đúng 1 dòng, gan_ho_so = t)'
SELECT l.id, l.ho_ten, dv.ten_don_vi, l.hoc_vien_id IS NOT NULL AS gan_ho_so
FROM danh_sach_tham_gia l JOIN ban_goc b ON b.dong_id = l.id JOIN don_vi_cong_tac dv ON dv.id = l.don_vi_id;

\if :{?xac_nhan}
  COMMIT;
  \echo '== ĐÃ GHI (COMMIT). Tiếp theo: Cổng đơn vị → Danh sách tham gia → Sửa dòng này → đổi Trường + tick đồng bộ hồ sơ.'
\else
  ROLLBACK;
  \echo '== CHẠY THỬ — đã ROLLBACK, không đổi gì. Thêm -v xac_nhan=1 để ghi thật.'
\endif
