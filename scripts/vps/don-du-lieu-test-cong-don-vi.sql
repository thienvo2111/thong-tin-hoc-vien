-- DỌN dữ liệu do đội test tạo trên Cổng đơn vị, trước khi triển khai chính thức (2026-12-01).
-- Phạm vi: CHỈ các trường có tài khoản trong danh sách test bên dưới (7 tài khoản đội test: tr-ag-012, 013, 017, 025, 026, 032, 052).
-- Làm gì với các trường đó (mọi đợt):
--   - xóa đề nghị sửa danh sách;
--   - xóa ý kiến của trường trên từng dòng danh sách (giữ nguyên dòng);
--   - đưa hợp đồng về "Chờ xác nhận" + "Chưa nộp", xóa Phần 3–4, điểm học trực tiếp, bản chụp/số liệu lúc nộp, hạn riêng;
--   - xóa Hồ sơ đơn vị.
-- KHÔNG đụng: dòng danh sách (họ tên, suất…), đợt, khóa, tài khoản, hồ sơ học viên, nhật ký (chỉ thêm 1 dòng ghi việc dọn).
--
-- Chạy thử (mặc định ROLLBACK, không đổi gì):
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -f scripts/vps/don-du-lieu-test-cong-don-vi.sql
-- Ghi thật (sau khi đã sao lưu và xem số liệu chạy thử):
--   psql "$DB_URL" -v ON_ERROR_STOP=1 -v xac_nhan=1 -f scripts/vps/don-du-lieu-test-cong-don-vi.sql
\pset pager off
BEGIN;

CREATE TEMP TABLE truong_test ON COMMIT DROP AS
SELECT u.don_vi_id, u.ten_dang_nhap, dv.ten_don_vi
FROM nguoi_dung u JOIN don_vi_cong_tac dv ON dv.id = u.don_vi_id
WHERE u.vai_tro = 'truong' AND u.ten_dang_nhap IN ('tr-ag-012', 'tr-ag-013', 'tr-ag-017', 'tr-ag-025', 'tr-ag-026', 'tr-ag-032', 'tr-ag-052');

\echo '== Trường sẽ dọn'
SELECT ten_dang_nhap, ten_don_vi FROM truong_test ORDER BY 1;

\echo '== Quản trị đã sửa/thêm/xóa dòng danh sách hoặc áp dụng đề nghị? (nếu có: nạp lại Excel HSG chính thức sau khi dọn)'
SELECT n.hanh_dong, count(*) FROM nhat_ky_hoat_dong n
WHERE n.vai_tro = 'quan_tri'
  AND n.hanh_dong IN ('sua_dong_danh_sach', 'them_dong_danh_sach', 'xoa_dong_danh_sach', 'ap_dung_de_nghi_sua_danh_sach')
GROUP BY 1;

\echo '== Trước khi dọn'
SELECT (SELECT count(*) FROM de_nghi_sua_danh_sach WHERE don_vi_id IN (SELECT don_vi_id FROM truong_test)) AS de_nghi,
       (SELECT count(*) FROM danh_sach_tham_gia WHERE don_vi_id IN (SELECT don_vi_id FROM truong_test) AND y_kien_truong IS NOT NULL) AS dong_co_y_kien,
       (SELECT count(*) FROM hop_dong_boi_duong WHERE don_vi_id IN (SELECT don_vi_id FROM truong_test)
          AND (trang_thai_danh_sach <> 'cho_xac_nhan' OR trang_thai_hop_dong <> 'chua_nop')) AS hop_dong_da_thao_tac,
       (SELECT count(*) FROM ho_so_don_vi WHERE don_vi_id IN (SELECT don_vi_id FROM truong_test)) AS ho_so_don_vi,
       (SELECT count(*) FROM danh_sach_tham_gia) AS tong_dong_ds;

DELETE FROM de_nghi_sua_danh_sach WHERE don_vi_id IN (SELECT don_vi_id FROM truong_test);

UPDATE danh_sach_tham_gia SET y_kien_truong = NULL, updated_at = now()
WHERE don_vi_id IN (SELECT don_vi_id FROM truong_test) AND y_kien_truong IS NOT NULL;

UPDATE hop_dong_boi_duong SET
  trang_thai_danh_sach = 'cho_xac_nhan', trang_thai_hop_dong = 'chua_nop',
  thao_tac_cuoi_boi = NULL, thao_tac_cuoi_luc = NULL,
  nguoi_nhan = NULL, sdt_nguoi_nhan = NULL, dia_chi_nhan = NULL, ghi_chu = NULL, so_qd = NULL, ngay_qd = NULL,
  diem_hoc_truc_tiep = false, nop_luc = NULL, nop_boi = NULL, ban_chup_ho_so = NULL,
  so_nguoi_luc_nop = NULL, tong_suat_luc_nop = NULL, don_gia_luc_nop = NULL, gia_tri_luc_nop = NULL,
  han_rieng = NULL, updated_at = now()
WHERE don_vi_id IN (SELECT don_vi_id FROM truong_test);

DELETE FROM ho_so_don_vi WHERE don_vi_id IN (SELECT don_vi_id FROM truong_test);

INSERT INTO nhat_ky_hoat_dong (hanh_dong, vai_tro, chi_tiet)
SELECT 'don_du_lieu_test_cong_don_vi', 'quan_tri',
       jsonb_build_object('tai_khoan', jsonb_agg(ten_dang_nhap ORDER BY ten_dang_nhap),
                          'ghi_chu', 'SQL tay truoc trien khai chinh thuc')
FROM truong_test;

\echo '== Sau khi dọn (mọi cột phải = 0, tổng dòng danh sách không đổi)'
SELECT (SELECT count(*) FROM de_nghi_sua_danh_sach WHERE don_vi_id IN (SELECT don_vi_id FROM truong_test)) AS de_nghi,
       (SELECT count(*) FROM danh_sach_tham_gia WHERE don_vi_id IN (SELECT don_vi_id FROM truong_test) AND y_kien_truong IS NOT NULL) AS dong_co_y_kien,
       (SELECT count(*) FROM hop_dong_boi_duong WHERE don_vi_id IN (SELECT don_vi_id FROM truong_test)
          AND (trang_thai_danh_sach <> 'cho_xac_nhan' OR trang_thai_hop_dong <> 'chua_nop')) AS hop_dong_da_thao_tac,
       (SELECT count(*) FROM ho_so_don_vi WHERE don_vi_id IN (SELECT don_vi_id FROM truong_test)) AS ho_so_don_vi,
       (SELECT count(*) FROM danh_sach_tham_gia) AS tong_dong_ds;

\if :{?xac_nhan}
  COMMIT;
  \echo '== ĐÃ GHI (COMMIT)'
\else
  ROLLBACK;
  \echo '== CHẠY THỬ — đã ROLLBACK, không đổi gì. Thêm -v xac_nhan=1 để ghi thật.'
\endif
