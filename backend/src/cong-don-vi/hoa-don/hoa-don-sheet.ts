// Hóa đơn từ Google Sheet của Phòng KHTC (tab "VNPT" — mỗi dòng 1 hóa đơn, cột theo mẫu nhập VNPT Invoice):
// quy tắc thuần (không DB, không mạng) để đọc bảng theo TÊN cột và khớp từng dòng về đúng trường.
// Khớp theo SỐ HỢP ĐỒNG ở cột Extra1 ("128.78/HĐ-ĐHSP-HCMUE1005773" → "128.78/HĐ-ĐHSP"; mẫu KHTC từ 11/12/2026),
// kiểm tra chéo mã QHNS. 1 hợp đồng có thể nhiều dòng (hóa đơn bổ sung đợt 2…) → mỗi dòng là 1 hóa đơn, không gộp,
// không bỏ dòng trùng số. Sheet KHTC là chuẩn — đổi dạng Extra1 thì sửa ở đây.

/** Tên cột (dòng tiêu đề) cần có trong tab hóa đơn. */
export const COT_HOA_DON = {
  ngay: 'NgayHoaDon',
  ten_khach_hang: 'TenKhachHang',
  qhns: 'MaDVQHNSach',
  san_pham: 'SanPham',
  so_luong: 'SoLuong',
  don_gia: 'DonGia',
  tong_cong: 'TongCong',
  fkey: 'Fkey',
  extra1: 'Extra1',
  link_nhap: 'Link hóa đơn NHÁP',
  link_that: 'Hóa đơn thật',
} as const;
type KhoaCot = keyof typeof COT_HOA_DON;

/** 1 dòng hóa đơn đã đọc (chưa khớp trường). dong = số dòng trên sheet (tiêu đề là dòng 1). */
export interface DongHoaDon {
  dong: number;
  ten_khach_hang: string;
  /** Số hợp đồng trong Extra1 (phần trước "-HCMUE") — null nếu Extra1 không đúng dạng. */
  so_hop_dong: string | null;
  qhns: string | null;
  /** QHNS trong Extra1 (sau "HCMUE") — null nếu Extra1 không đúng dạng. */
  qhns_extra1: string | null;
  fkey: string | null;
  /** 'YYYY-MM-DD'; null nếu ô trống / sai dạng dd/mm/yyyy. */
  ngay: string | null;
  san_pham: string;
  so_luong: number | null;
  don_gia: number | null;
  tong_cong: number | null;
  /** Chỉ link https://drive.google.com/… — link khác bỏ (không đưa link lạ cho trường). */
  link_nhap: string | null;
  /** Hóa đơn chính thức: chỉ link https://<đơn vị>.vnpt-invoice.com.vn/… */
  link_that: string | null;
}

export interface BangHoaDon {
  dong: DongHoaDon[];
  /** Tên cột bắt buộc không thấy trong dòng tiêu đề. */
  cot_thieu: string[];
}

/** Cột thiếu thì cả bảng không dùng được (không đoán cột theo vị trí). 2 cột link: có ít nhất 1 (KHTC bỏ dần bản nháp). */
const COT_BAT_BUOC: KhoaCot[] = ['extra1', 'qhns', 'tong_cong'];

const o = (v: unknown): string => (v == null ? '' : String(v).trim());

/** "38000000" / "38.000.000" / "38,000,000" → 38000000; không có chữ số → null. */
export function soNguyen(v: unknown): number | null {
  const chu = o(v).replace(/[.,\s]/g, '');
  return /^\d+$/.test(chu) ? Number(chu) : null;
}

/** Số lượng có thể lẻ nửa suất: "8,5" / "8.5" → 8.5; "1.000" vẫn là 1000. */
export function soLuong(v: unknown): number | null {
  const m = /^(\d+)[.,](\d{1,2})$/.exec(o(v));
  return m ? Number(`${m[1]}.${m[2]}`) : soNguyen(v);
}

/** "09/12/2026" (dd/mm/yyyy) → "2026-12-09"; ngày không có thật / sai dạng → null. */
export function ngayIso(v: unknown): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(o(v));
  if (!m) return null;
  const [d, t, n] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const lich = new Date(Date.UTC(n, t - 1, d));
  if (lich.getUTCMonth() !== t - 1 || lich.getUTCDate() !== d) return null;
  return `${n}-${String(t).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Số hợp đồng so khớp: NFC, bỏ khoảng trắng, chữ hoa ("128.78 / hđ-đhsp" ≡ "128.78/HĐ-ĐHSP"). */
export function chuanSoHopDong(v: unknown): string {
  return o(v).normalize('NFC').replace(/\s+/g, '').toUpperCase();
}

/** "128.78/HĐ-ĐHSP-HCMUE1005773" → { so_hop_dong: "128.78/HĐ-ĐHSP", qhns: "1005773" }; sai dạng → null. */
export function tachExtra1(
  v: unknown,
): { so_hop_dong: string; qhns: string } | null {
  const m = /^(.+\/HĐ-ĐHSP)-HCMUE(\d+)$/i.exec(chuanSoHopDong(v));
  return m ? { so_hop_dong: m[1], qhns: m[2] } : null;
}

export function linkDrive(v: unknown): string | null {
  const s = o(v);
  return /^https:\/\/drive\.google\.com\/[^\s"'<>]+$/.test(s) ? s : null;
}

/** Link xem hóa đơn VNPT (có token riêng từng hóa đơn). Miền khác → bỏ. */
export function linkVnpt(v: unknown): string | null {
  const s = o(v);
  return /^https:\/\/[a-z0-9-]+\.vnpt-invoice\.com\.vn\/[^\s"'<>]+$/.test(s)
    ? s
    : null;
}

/** Bảng giá trị từ Sheets API (dòng đầu là tiêu đề) → các dòng hóa đơn; bỏ dòng trống hẳn. */
export function docBangHoaDon(
  values: readonly (readonly unknown[])[],
): BangHoaDon {
  const [tieuDe = [], ...than] = values;
  const viTri = new Map(tieuDe.map((t, i) => [o(t).normalize('NFC'), i]));
  const coCot = (k: KhoaCot) => viTri.has(COT_HOA_DON[k]);
  const thieu = COT_BAT_BUOC.filter((k) => !coCot(k));
  if (!coCot('link_that') && !coCot('link_nhap')) thieu.push('link_that');
  const cot_thieu = thieu.map((k) => COT_HOA_DON[k]);
  if (cot_thieu.length) return { dong: [], cot_thieu };
  const lay = (hang: readonly unknown[], k: KhoaCot) => {
    const i = viTri.get(COT_HOA_DON[k]);
    return i === undefined ? '' : o(hang[i]);
  };
  const dong: DongHoaDon[] = [];
  than.forEach((hang, i) => {
    if (!hang.some((x) => o(x) !== '')) return;
    const e1 = tachExtra1(lay(hang, 'extra1'));
    dong.push({
      dong: i + 2,
      ten_khach_hang: lay(hang, 'ten_khach_hang'),
      so_hop_dong: e1?.so_hop_dong ?? null,
      qhns: lay(hang, 'qhns') || null,
      qhns_extra1: e1?.qhns ?? null,
      fkey: lay(hang, 'fkey') || null,
      ngay: ngayIso(lay(hang, 'ngay')),
      san_pham: lay(hang, 'san_pham'),
      so_luong: soLuong(lay(hang, 'so_luong')),
      don_gia: soNguyen(lay(hang, 'don_gia')),
      tong_cong: soNguyen(lay(hang, 'tong_cong')),
      link_nhap: linkDrive(lay(hang, 'link_nhap')),
      link_that: linkVnpt(lay(hang, 'link_that')),
    });
  });
  return { dong, cot_thieu };
}

/** Trường có hợp đồng mang số đó (mọi đợt cùng chương trình): id, tên, mã, QHNS hồ sơ hiện tại. */
export interface TruongDeKhop {
  id: string;
  ten: string;
  ma: string;
  qhns: string | null;
}

export type KetQuaKhop =
  { khop: true; don_vi_id: string } | { khop: false; ly_do: string };

/**
 * Dòng hiện cho trường khi: Extra1 đúng dạng, số hợp đồng có trên cổng, QHNS của dòng = QHNS trong Extra1, và
 * (hồ sơ chưa có QHNS hoặc QHNS hồ sơ = QHNS của dòng). Cùng số ở nhiều đợt → phân định bằng QHNS hồ sơ.
 * Lệch → không hiện, báo Quản trị kèm lý do. theoSo: khóa = chuanSoHopDong(số hợp đồng).
 */
export function khopTruong(
  d: DongHoaDon,
  theoSo: ReadonlyMap<string, readonly TruongDeKhop[]>,
): KetQuaKhop {
  if (!d.so_hop_dong || !d.qhns_extra1) {
    return {
      khop: false,
      ly_do: 'Cột Extra1 không đúng dạng "<số hợp đồng>-HCMUE<QHNS>"',
    };
  }
  const ds = theoSo.get(chuanSoHopDong(d.so_hop_dong)) ?? [];
  if (!ds.length) {
    return {
      khop: false,
      ly_do: `Không có hợp đồng số ${d.so_hop_dong} trên cổng`,
    };
  }
  if (d.qhns !== d.qhns_extra1) {
    return {
      khop: false,
      ly_do: `QHNS cột MaDVQHNSach (${d.qhns ?? 'trống'}) khác QHNS trong Extra1 (${d.qhns_extra1})`,
    };
  }
  let t = ds[0];
  if (ds.length > 1) {
    const cungQhns = ds.filter((x) => x.qhns === d.qhns);
    if (cungQhns.length !== 1) {
      return {
        khop: false,
        ly_do: `Số ${d.so_hop_dong} có ở ${ds.length} trường (nhiều đợt), không phân định được bằng QHNS ${d.qhns}`,
      };
    }
    t = cungQhns[0];
  }
  if (t.qhns && t.qhns !== d.qhns) {
    return {
      khop: false,
      ly_do: `QHNS ${d.qhns} khác hồ sơ đơn vị của ${t.ten} (${t.qhns})`,
    };
  }
  return { khop: true, don_vi_id: t.id };
}
