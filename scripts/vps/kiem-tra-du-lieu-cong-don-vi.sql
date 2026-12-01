-- KIỂM TRA (CHỈ ĐỌC) dữ liệu Cổng đơn vị trên production trước khi triển khai chính thức.
-- Chạy: psql "$DB_URL" -f scripts/vps/kiem-tra-du-lieu-cong-don-vi.sql
-- Không in tên/STK/SĐT/CCCD cá nhân — chỉ số đếm, tên trường, tên tài khoản.
BEGIN READ ONLY;
\pset pager off

\echo '== 1. Đợt triển khai: số dòng danh sách, hợp đồng, đã xác nhận, đã nộp, đề nghị'
SELECT d.chuong_trinh, d.ten, to_char(d.created_at, 'YYYY-MM-DD') AS tao_ngay,
       (SELECT count(*) FROM danh_sach_tham_gia l WHERE l.dot_trien_khai_id = d.id) AS so_dong_ds,
       (SELECT count(*) FROM hop_dong_boi_duong h WHERE h.dot_trien_khai_id = d.id) AS so_hop_dong,
       (SELECT count(*) FROM hop_dong_boi_duong h WHERE h.dot_trien_khai_id = d.id AND h.trang_thai_danh_sach <> 'cho_xac_nhan') AS ds_da_xu_ly,
       (SELECT count(*) FROM hop_dong_boi_duong h WHERE h.dot_trien_khai_id = d.id AND h.trang_thai_hop_dong = 'da_nop') AS hd_da_nop,
       (SELECT count(*) FROM de_nghi_sua_danh_sach n WHERE n.dot_trien_khai_id = d.id) AS so_de_nghi,
       (SELECT count(*) FROM khoa_boi_duong k WHERE k.dot_trien_khai_id = d.id) AS so_khoa_gan
FROM dot_trien_khai d ORDER BY d.created_at;

\echo '== 2. Hợp đồng đã có người nhập (Phần 3, điểm học trực tiếp, Phần 4, đã nộp) theo trường'
SELECT d.chuong_trinh, dv.ten_don_vi, h.trang_thai_danh_sach, h.trang_thai_hop_dong,
       (h.nguoi_nhan IS NOT NULL OR h.sdt_nguoi_nhan IS NOT NULL OR h.dia_chi_nhan IS NOT NULL OR h.ghi_chu IS NOT NULL) AS co_phan_3,
       h.diem_hoc_truc_tiep, (h.so_qd IS NOT NULL OR h.ngay_qd IS NOT NULL) AS co_phan_4,
       to_char(h.nop_luc, 'YYYY-MM-DD HH24:MI') AS nop_luc, h.han_rieng IS NOT NULL AS co_han_rieng,
       u.ten_dang_nhap AS thao_tac_cuoi
FROM hop_dong_boi_duong h
JOIN dot_trien_khai d ON d.id = h.dot_trien_khai_id
JOIN don_vi_cong_tac dv ON dv.id = h.don_vi_id
LEFT JOIN nguoi_dung u ON u.id = h.thao_tac_cuoi_boi
WHERE h.trang_thai_danh_sach <> 'cho_xac_nhan' OR h.trang_thai_hop_dong <> 'chua_nop'
   OR h.nguoi_nhan IS NOT NULL OR h.sdt_nguoi_nhan IS NOT NULL OR h.dia_chi_nhan IS NOT NULL OR h.ghi_chu IS NOT NULL
   OR h.so_qd IS NOT NULL OR h.ngay_qd IS NOT NULL OR h.diem_hoc_truc_tiep OR h.han_rieng IS NOT NULL
ORDER BY 1, 2;

\echo '== 3. Hồ sơ đơn vị đã khai (ai cập nhật cuối)'
SELECT dv.ten_don_vi, to_char(hs.updated_at, 'YYYY-MM-DD HH24:MI') AS cap_nhat, u.ten_dang_nhap AS cap_nhat_boi
FROM ho_so_don_vi hs JOIN don_vi_cong_tac dv ON dv.id = hs.don_vi_id
LEFT JOIN nguoi_dung u ON u.id = hs.cap_nhat_boi ORDER BY hs.updated_at;

\echo '== 4. Đề nghị sửa danh sách theo trạng thái'
SELECT n.loai, n.trang_thai, count(*) FROM de_nghi_sua_danh_sach n GROUP BY 1, 2 ORDER BY 1, 2;

\echo '== 5. Dòng danh sách trường đã cho ý kiến / Quản trị đã sửa tay'
SELECT d.chuong_trinh, count(*) FILTER (WHERE l.y_kien_truong IS NOT NULL) AS co_y_kien,
       count(*) FILTER (WHERE l.updated_at > l.created_at + interval '1 second') AS da_sua
FROM danh_sach_tham_gia l JOIN dot_trien_khai d ON d.id = l.dot_trien_khai_id GROUP BY 1;

\echo '== 6. Hồ sơ HỌC VIÊN THẬT bị đổi từ Cổng đơn vị (đồng bộ ngược) — cần hoàn lại nếu là thao tác test'
SELECT count(*) AS so_thay_doi, count(DISTINCT hoc_vien_id) AS so_hoc_vien
FROM lich_su_thay_doi_ho_so WHERE ly_do LIKE 'Cổng đơn vị:%';

\echo '== 7. Tài khoản trường: đã đăng nhập / đã đổi mật khẩu (tài khoản đội test đã dùng)'
SELECT count(*) AS tong, count(*) FILTER (WHERE dang_nhap_lan_cuoi IS NOT NULL) AS da_dang_nhap,
       count(*) FILTER (WHERE NOT phai_doi_mat_khau) AS da_doi_mat_khau
FROM nguoi_dung WHERE vai_tro = 'truong';
SELECT u.ten_dang_nhap, dv.ten_don_vi, to_char(u.dang_nhap_lan_cuoi, 'YYYY-MM-DD HH24:MI') AS dang_nhap_cuoi,
       u.phai_doi_mat_khau, u.trang_thai
FROM nguoi_dung u LEFT JOIN don_vi_cong_tac dv ON dv.id = u.don_vi_id
WHERE u.vai_tro = 'truong' AND (u.dang_nhap_lan_cuoi IS NOT NULL OR NOT u.phai_doi_mat_khau)
ORDER BY u.dang_nhap_lan_cuoi DESC NULLS LAST;

\echo '== 8. Nhật ký thao tác Cổng đơn vị theo tài khoản (ai đã thử)'
SELECT u.ten_dang_nhap, n.vai_tro, count(*) AS so_thao_tac,
       to_char(min(n.thoi_gian), 'YYYY-MM-DD') AS tu, to_char(max(n.thoi_gian), 'YYYY-MM-DD') AS den
FROM nhat_ky_hoat_dong n LEFT JOIN nguoi_dung u ON u.id = n.nguoi_dung_id
WHERE n.hanh_dong IN ('ap_dung_de_nghi_sua_danh_sach','cap_nhat_ho_so_don_vi','cap_tai_khoan_truong_theo_dot',
  'dong_y_tat_ca_danh_sach','gan_khoa_dot_trien_khai','gia_han_rieng_hop_dong','gui_de_nghi_sua_danh_sach',
  'lay_danh_sach_tu_khoa','luu_nhap_hop_dong','mo_lai_hop_dong','nap_danh_sach_tham_gia','nop_hop_dong',
  'sua_dong_danh_sach','sua_dot_trien_khai','tao_dot_trien_khai','them_dong_danh_sach',
  'tu_choi_de_nghi_sua_danh_sach','xac_nhan_danh_sach','xoa_dong_danh_sach','y_kien_dong_danh_sach')
GROUP BY 1, 2 ORDER BY so_thao_tac DESC;

ROLLBACK;
