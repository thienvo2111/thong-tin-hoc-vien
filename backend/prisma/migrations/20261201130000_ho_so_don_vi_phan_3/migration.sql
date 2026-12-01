-- ADR 0015 M4: "Trường là điểm học trực tiếp" + người nhận bản giấy hợp đồng (Phần 3) chuyển từ hợp đồng
-- sang Hồ sơ đơn vị (khai 1 lần, dùng chung mọi chương trình). Chỉ THÊM cột vào ho_so_don_vi + chép dữ liệu;
-- KHÔNG xóa/đổi cột của hop_dong_boi_duong (lúc Nộp, ứng dụng vẫn chép giá trị hồ sơ vào hop_dong).

ALTER TABLE "ho_so_don_vi" ADD COLUMN "diem_hoc_truc_tiep" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ho_so_don_vi" ADD COLUMN "nguoi_nhan" TEXT;
ALTER TABLE "ho_so_don_vi" ADD COLUMN "sdt_nguoi_nhan" TEXT;
ALTER TABLE "ho_so_don_vi" ADD COLUMN "dia_chi_nhan" TEXT;
ALTER TABLE "ho_so_don_vi" ADD COLUMN "ghi_chu_nhan" TEXT;

-- Chép vào hồ sơ ĐÃ CÓ từ hợp đồng cập nhật gần nhất của trường có khai ít nhất 1 giá trị
-- (trường chưa có hồ sơ: không tạo dòng mới). Không đổi updated_at của hồ sơ.
UPDATE "ho_so_don_vi" AS hs
SET "diem_hoc_truc_tiep" = src."diem_hoc_truc_tiep",
    "nguoi_nhan" = src."nguoi_nhan",
    "sdt_nguoi_nhan" = src."sdt_nguoi_nhan",
    "dia_chi_nhan" = src."dia_chi_nhan",
    "ghi_chu_nhan" = src."ghi_chu"
FROM (
    SELECT DISTINCT ON ("don_vi_id")
        "don_vi_id", "diem_hoc_truc_tiep", "nguoi_nhan", "sdt_nguoi_nhan", "dia_chi_nhan", "ghi_chu"
    FROM "hop_dong_boi_duong"
    WHERE "diem_hoc_truc_tiep" = true
       OR "nguoi_nhan" IS NOT NULL
       OR "sdt_nguoi_nhan" IS NOT NULL
       OR "dia_chi_nhan" IS NOT NULL
       OR "ghi_chu" IS NOT NULL
    ORDER BY "don_vi_id", "updated_at" DESC, "id"
) AS src
WHERE hs."don_vi_id" = src."don_vi_id";
