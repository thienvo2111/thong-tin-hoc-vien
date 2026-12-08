-- Số hợp đồng khóa cố định: "<gốc>.<stt>" (NLS 128, HSG 127). Ứng dụng cấp stt lần đầu khi tải mẫu hợp đồng của
-- đợt (trường chưa có số → nối tiếp theo tên), sau đó không đổi. Chỉ THÊM cột (NULL = chưa cấp) + UNIQUE theo đợt
-- (NULL không đụng nhau). Không sửa dữ liệu có sẵn.

ALTER TABLE "hop_dong_boi_duong" ADD COLUMN "stt_hop_dong" INTEGER;
ALTER TABLE "hop_dong_boi_duong" ADD CONSTRAINT "chk_hop_dong_stt_duong" CHECK ("stt_hop_dong" IS NULL OR "stt_hop_dong" > 0);
CREATE UNIQUE INDEX "uq_hop_dong_dot_stt" ON "hop_dong_boi_duong"("dot_trien_khai_id", "stt_hop_dong");
