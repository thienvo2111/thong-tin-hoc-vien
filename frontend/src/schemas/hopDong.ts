import { z } from 'zod';
import { chuanHoaNhapHopDong, kiemTraNhapHopDong, type NhapHopDong } from '@/lib/hopDong';
import { ngaySangChuoi } from '@/lib/ngayLich';

// Issue #64: form Phần 4 hợp đồng (Phần 3 + điểm học khai ở Hồ sơ đơn vị). Chỉ chặn lỗi ĐỊNH DẠNG / độ dài (cùng quy tắc với backend);
// ô bắt buộc để trống vẫn lưu nháp được (ADR 0015 X4) — điều kiện Nộp do backend trả ly_do_chan.
export const hopDongSchema = z
  .object({
    so_qd: z.string(),
    ngay_qd: z.date().nullable(),
  })
  .superRefine((v, ctx) => {
    const { loi } = kiemTraNhapHopDong(formSangNhap(v));
    for (const [field, message] of Object.entries(loi)) {
      ctx.addIssue({ code: 'custom', path: [field], message });
    }
  });

export type HopDongForm = z.infer<typeof hopDongSchema>;

/** Form → thân PUT (ô trống = null, ngày 'YYYY-MM-DD'). */
export function formSangNhap(v: HopDongForm): NhapHopDong {
  return chuanHoaNhapHopDong({ ...v, ngay_qd: v.ngay_qd ? ngaySangChuoi(v.ngay_qd) : null });
}
