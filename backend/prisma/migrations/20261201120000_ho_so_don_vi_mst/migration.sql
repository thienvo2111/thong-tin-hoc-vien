-- ADR 0015 M4: MST cá nhân (= số CCCD, 12 chữ số) của Hiệu trưởng và Kế toán trong Hồ sơ đơn vị.
-- Chỉ thêm 2 cột NULL được, không default — không sửa/xóa dữ liệu cũ (hồ sơ cũ: NULL = chưa khai).
ALTER TABLE "ho_so_don_vi" ADD COLUMN "ht_mst" VARCHAR(12);
ALTER TABLE "ho_so_don_vi" ADD COLUMN "kt_mst" VARCHAR(12);
