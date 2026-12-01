// Issue #64 / ADR 0015 S5, X4: quy tắc Phần 4 hợp đồng — bản sao của
// backend/src/cong-don-vi/quy-tac-hop-dong.ts (NGUONG_PHAN_4, canPhan4, kiemTraNhapHopDong: cùng giới hạn, cùng thông điệp).
// Phần 3 (người nhận bản giấy) + điểm học trực tiếp khai ở Hồ sơ đơn vị; lúc Nộp backend chép sang hợp đồng.
// Điều kiện Nộp (lyDoChanNop) chỉ tính ở backend — giao diện hiện ly_do_chan từ API.
// Sửa ở đây thì sửa cả bên backend.
import { chuanHoaChuoi, loiDoDai } from './hoSoDonVi';

/** S5: giá trị từ 50.000.000 đ (không cộng thuế GTGT) bắt buộc Phần 4. */
export const NGUONG_PHAN_4 = 50_000_000;

export function canPhan4(giaTri: number | null): boolean {
  return giaTri !== null && giaTri >= NGUONG_PHAN_4;
}

/** Phần 4 (QĐ chỉ định thầu) — khóa duy nhất của thân PUT hợp đồng. */
export const TRUONG_NHAP_HOP_DONG = ['so_qd', 'ngay_qd'] as const;
export type TruongNhapHopDong = (typeof TRUONG_NHAP_HOP_DONG)[number];

/** Thân PUT: ô trống = null, ngày 'YYYY-MM-DD'. */
export type NhapHopDong = Record<TruongNhapHopDong, string | null>;
export type NhapHopDongDauVao = Partial<Record<TruongNhapHopDong, string | null | undefined>>;

export const NHAN_TRUONG_HOP_DONG: Record<TruongNhapHopDong, string> = {
  so_qd: 'Số QĐ chỉ định thầu',
  ngay_qd: 'Ngày QĐ',
};

/** Phần 3 trong phản hồi hợp đồng (chưa nộp: theo Hồ sơ đơn vị; đã nộp: giá trị lúc nộp). */
export type Phan3HopDong = {
  nguoi_nhan: string | null;
  sdt_nguoi_nhan: string | null;
  dia_chi_nhan: string | null;
  ghi_chu: string | null;
};

/** Nhãn Phần 3 khi chỉ xem. */
export const NHAN_PHAN_3: Record<keyof Phan3HopDong, string> = {
  nguoi_nhan: 'Người nhận bản giấy hợp đồng',
  sdt_nguoi_nhan: 'SĐT người nhận',
  dia_chi_nhan: 'Địa chỉ nhận (số, đường, ấp, xã/phường, tỉnh)',
  ghi_chu: 'Ghi chú cho Trường Đại học Sư phạm Thành phố Hồ Chí Minh',
};

const TOI_DA_NHAP: Record<TruongNhapHopDong, number> = { so_qd: 100, ngay_qd: 10 };

export const LOI_NGAY_QD = 'Ngày QĐ phải là ngày dạng YYYY-MM-DD';

/** 'YYYY-MM-DD' là ngày có thật. */
function laNgay(v: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/** trim (+ NFC), '' → null; khóa vắng → null. */
export function chuanHoaNhapHopDong(input: NhapHopDongDauVao): NhapHopDong {
  const kq = {} as NhapHopDong;
  for (const k of TRUONG_NHAP_HOP_DONG) kq[k] = chuanHoaChuoi(input[k]);
  return kq;
}

/** X4: lỗi ĐỊNH DẠNG (lưu nháp) — chỉ xét ô có giá trị; thiếu ô bắt buộc không chặn lưu. */
export function kiemTraNhapHopDong(input: NhapHopDongDauVao): { loi: Partial<Record<TruongNhapHopDong, string>> } {
  const loi: Partial<Record<TruongNhapHopDong, string>> = {};
  for (const k of TRUONG_NHAP_HOP_DONG) {
    const v = input[k];
    if (v === null || v === undefined || v === '') continue;
    if (k === 'ngay_qd') {
      if (!laNgay(v)) loi[k] = LOI_NGAY_QD;
    } else if (v.length > TOI_DA_NHAP[k]) {
      loi[k] = loiDoDai(TOI_DA_NHAP[k]);
    }
  }
  return { loi };
}
