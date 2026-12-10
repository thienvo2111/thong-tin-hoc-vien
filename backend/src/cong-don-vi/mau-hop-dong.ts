// Mẫu hợp đồng NLS/HSG (file Word của Phòng KHTC/ĐT): quy tắc thuần (không DB) để chọn mẫu và điền ô {{khoa}}
// trong backend/templates/hop-dong-<mau>.docx — Hợp đồng, Biên bản nghiệm thu – thanh lý, Mẫu 08a.
// Ô chưa có dữ liệu giữ chỗ trống ("…") để Trường ĐHSP điền tay khi ký.
import type { HoSoDonViDuLieu } from './ho-so-don-vi.quy-tac';
import { slugTenDot } from './sua-dong-danh-sach';
import { giaTriTamTinh } from './quy-tac-hop-dong';

/** 1 mẫu NLS, 1 mẫu HSG (+ biến thể "le" khi có người 0,5 suất) — mẫu KHTC 2026-12-08, không căn cứ QĐ chỉ định. */
export type MauHopDong = 'nls' | 'hsg' | 'hsg-le';

/** Số người 0,5 suất (HSG chỉ học 1 giai đoạn, 40 tiết) suy từ số người + tổng suất (suất 1 hoặc 0,5). */
export function soNguoiNuaSuat(soNguoi: number, tongSuat: number): number {
  return Math.round(2 * (soNguoi - tongSuat));
}

/** NLS → "nls"; HSG có người 0,5 suất → "hsg-le" (bảng kinh phí 2 dòng 80 tiết / 40 tiết), còn lại "hsg". */
export function chonMauHopDong(d: {
  chuong_trinh: 'nls' | 'hsg';
  so_nguoi: number;
  tong_suat: number;
}): MauHopDong {
  if (d.chuong_trinh === 'nls') return 'nls';
  return soNguoiNuaSuat(d.so_nguoi, d.tong_suat) > 0 ? 'hsg-le' : 'hsg';
}

/**
 * Số hợp đồng khóa cố định trong đợt: "<gốc>.<stt 2 chữ số>" (NLS 128.01, HSG 127.01), cột hop_dong.stt_hop_dong.
 * Hợp đồng chưa có số được cấp nối tiếp số lớn nhất của đợt, theo tên đơn vị tiếng Việt rồi id (cùng thứ tự danh
 * sách Quản trị) — lần cấp đầu đánh từ 1 theo danh sách; trường thêm sau nhận số cuối, không đẩy số trường khác.
 * Trả về số mới cho từng id hợp đồng chưa có số.
 */
export function capSttHopDong(
  ds: readonly { id: string; ten: string; stt: number | null }[],
): Map<string, number> {
  let tiep = Math.max(0, ...ds.map((x) => x.stt ?? 0)) + 1;
  const moi = new Map<string, number>();
  [...ds]
    .filter((x) => x.stt === null)
    .sort(
      (a, b) => a.ten.localeCompare(b.ten, 'vi') || a.id.localeCompare(b.id),
    )
    .forEach((x) => moi.set(x.id, tiep++));
  return moi;
}

/**
 * Số gốc + ngày ký + ngày nghiệm thu theo chương trình — PHẢI khớp chữ cố định trong mẫu Word (mau-hop-dong.spec.ts
 * đối chiếu): NLS 128.xx/HĐ-ĐHSP ngày 12/10/2026, nghiệm thu 128.xx/NT-ĐHSP ngày 07/12/2026; HSG 127, nghiệm thu 08/12.
 */
export const SO_HOP_DONG = {
  nls: { goc: 128, ngay_ky: '2026-10-12', ngay_nghiem_thu: '2026-12-07' },
  hsg: { goc: 127, ngay_ky: '2026-10-12', ngay_nghiem_thu: '2026-12-08' },
} as const;

/** stt → 2 chữ số ("01"); null → chỗ trống điền tay. */
export function sttHaiSo(stt: number | null): string {
  return stt === null ? '……' : String(stt).padStart(2, '0');
}

/** Số/ngày hợp đồng và nghiệm thu của 1 trường (ngày 'YYYY-MM-DD'); chưa có stt → số null. */
export function soHopDong(
  chuongTrinh: 'nls' | 'hsg',
  stt: number | null,
): {
  so_hop_dong: string | null;
  ngay_ky: string;
  so_nghiem_thu: string | null;
  ngay_nghiem_thu: string;
} {
  const c = SO_HOP_DONG[chuongTrinh];
  const so = stt === null ? null : `${c.goc}.${sttHaiSo(stt)}`;
  return {
    so_hop_dong: so && `${so}/HĐ-ĐHSP`,
    ngay_ky: c.ngay_ky,
    so_nghiem_thu: so && `${so}/NT-ĐHSP`,
    ngay_nghiem_thu: c.ngay_nghiem_thu,
  };
}

/** Chức vụ người đại diện Bên B: Trung tâm → Giám đốc, Trường → Hiệu trưởng (theo tên đơn vị trong câu). */
export function chucVuDaiDien(tenTrongCau: string): string {
  return /^trung tâm\s/i.test(tenTrongCau) ? 'Giám đốc' : 'Hiệu trưởng';
}

const SO = [
  'không',
  'một',
  'hai',
  'ba',
  'bốn',
  'năm',
  'sáu',
  'bảy',
  'tám',
  'chín',
];

/** Đọc 1 nhóm 3 chữ số; du = đọc đủ "không trăm"/"linh" khi nhóm đứng sau nhóm khác. */
function docNhom(n: number, du: boolean): string[] {
  const tram = Math.floor(n / 100);
  const chuc = Math.floor((n % 100) / 10);
  const dv = n % 10;
  const tu: string[] = [];
  if (du || tram > 0) tu.push(SO[tram], 'trăm');
  if (chuc === 0) {
    if (dv > 0 && tu.length) tu.push('linh');
  } else if (chuc === 1) {
    tu.push('mười');
  } else {
    tu.push(SO[chuc], 'mươi');
  }
  if (dv === 0) return tu;
  if (dv === 1) tu.push(chuc >= 2 ? 'mốt' : 'một');
  else if (dv === 4) tu.push(chuc >= 2 ? 'tư' : 'bốn');
  else if (dv === 5) tu.push(chuc >= 1 ? 'lăm' : 'năm');
  else tu.push(SO[dv]);
  return tu;
}

const DON_VI_NHOM = ['', 'nghìn', 'triệu'];

/** Số nguyên không âm → chữ thường ("mười bảy triệu"). Cứ 3 nhóm lặp "tỷ" (1.000.000.000.000 = "một nghìn tỷ"). */
export function docSo(n: number): string {
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new RangeError(`Không đọc được số: ${n}`);
  }
  if (n === 0) return 'không';
  const nhom: number[] = [];
  for (let x = n; x > 0; x = Math.floor(x / 1000)) nhom.push(x % 1000);
  const tu: string[] = [];
  for (let i = nhom.length - 1; i >= 0; i--) {
    if (nhom[i] === 0) {
      // Nhóm 0 ở vị trí "tỷ" vẫn phải đọc chữ "tỷ" nếu khối tỷ phía trên có số (vd 1.000.000.000.000 = một nghìn tỷ).
      if (i % 3 === 0 && i > 0 && tu.length && tu[tu.length - 1] !== 'tỷ') {
        tu.push('tỷ');
      }
      continue;
    }
    tu.push(...docNhom(nhom[i], tu.length > 0));
    const dv = DON_VI_NHOM[i % 3];
    if (dv) tu.push(dv);
    if (i % 3 === 0 && i > 0) tu.push('tỷ');
  }
  return tu.join(' ');
}

/** Số tiền bằng chữ theo cách ghi của mẫu: "Mười bảy triệu đồng chẵn". */
export function soTienBangChu(n: number): string {
  const chu = docSo(n);
  return `${chu.charAt(0).toLocaleUpperCase('vi-VN')}${chu.slice(1)} đồng chẵn`;
}

/** 17000000 → "17.000.000"; 16.5 → "16,5" (cách ghi số trong mẫu). */
export function soViet(n: number): string {
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(n);
}

/** Tên trường đặt trong câu: thêm "Trường " nếu hồ sơ chỉ ghi "THCS …"; "Trung tâm …" giữ nguyên. */
export function tenTruongTrongCau(ten: string): string {
  const t = ten.trim().replace(/\s+/g, ' ');
  return /^(trường|trung tâm)\s/i.test(t) ? t : `Trường ${t}`;
}

const co = (v: string | null | undefined): v is string => !!v?.trim();

/** Tài khoản của trường: "<STK> tại <Ngân hàng> - chi nhánh <Chi nhánh>". */
function taiKhoanTruong(hs: Partial<HoSoDonViDuLieu>): string {
  if (!co(hs.so_tai_khoan)) return '';
  const noi = co(hs.ngan_hang)
    ? hs.ngan_hang.trim()
    : (hs.kho_bac ?? '').trim();
  const cn = (hs.chi_nhanh ?? '').trim();
  const chiNhanh = !cn
    ? ''
    : /^(chi nhánh|cn)\b/i.test(cn)
      ? ` - ${cn}`
      : ` - chi nhánh ${cn}`;
  return noi
    ? `${hs.so_tai_khoan.trim()} tại ${noi}${chiNhanh}`
    : hs.so_tai_khoan.trim();
}

export interface DuLieuMauHopDong {
  ten_don_vi: string;
  /** Chưa nộp: hồ sơ hiện tại (null = chưa khai); đã nộp: bản chụp lúc nộp. */
  ho_so: Partial<HoSoDonViDuLieu> | null;
  so_nguoi: number;
  tong_suat: number;
  don_gia: number | null;
  gia_tri: number | null;
  /** Số thứ tự hợp đồng trong đợt (khóa cố định, capSttHopDong); null → chừa chỗ điền tay. */
  stt: number | null;
  /** STK chuyển khoản cho HCMUE (suy từ mã QHNS); null = chưa suy ra được → chừa chỗ điền tay. */
  stk_chuyen_khoan: string | null;
}

export type KhoaMau =
  | 'ten_truong'
  | 'TEN_TRUONG'
  | 'nguoi_ky'
  | 'chuc_vu'
  | 'CHUC_VU'
  | 'sdt_dai_dien'
  | 'dia_chi'
  | 'tai_khoan'
  | 'ma_qhns'
  | 'ma_so_thue'
  | 'ma_nguon'
  | 'stk_ben_a'
  | 'stt_hop_dong'
  | 'so_luong'
  | 'don_gia'
  | 'thanh_tien'
  | 'so_luong_le'
  | 'don_gia_le'
  | 'thanh_tien_le'
  | 'gia_tri'
  | 'bang_chu';

/**
 * Giá trị cho từng ô của mẫu. Thiếu dữ liệu → giữ chỗ trống như file gốc. Bảng kinh phí: dòng 1 = người 1 suất
 * (cả 2 giai đoạn), dòng "_le" = người 0,5 suất với nửa đơn giá — chỉ mẫu "le" dùng; mẫu khác dòng 1 = tổng suất.
 */
export function giaTriMauHopDong(
  d: DuLieuMauHopDong,
  le = false,
): Record<KhoaMau, string> {
  const hs = d.ho_so ?? {};
  const ten = tenTruongTrongCau(
    co(hs.ten_truong) ? hs.ten_truong : d.ten_don_vi,
  );
  const daiDien = co(hs.nguoi_dai_dien) ? hs.nguoi_dai_dien.trim() : '…';
  const chucVu = chucVuDaiDien(ten);
  const coTien = d.gia_tri !== null;
  const nua = le ? soNguoiNuaSuat(d.so_nguoi, d.tong_suat) : 0;
  const sl = le ? d.so_nguoi - nua : d.tong_suat;
  const tien = (suat: number) => {
    const v = giaTriTamTinh(suat, d.don_gia);
    return v === null ? '…' : soViet(v);
  };
  return {
    ten_truong: ten,
    TEN_TRUONG: ten.toLocaleUpperCase('vi-VN'),
    nguoi_ky: daiDien,
    chuc_vu: chucVu,
    CHUC_VU: chucVu.toLocaleUpperCase('vi-VN'),
    sdt_dai_dien: (hs.sdt_dai_dien ?? '').trim(),
    dia_chi: (hs.dia_chi ?? '').trim(),
    tai_khoan: taiKhoanTruong(hs),
    ma_qhns: (hs.ma_qhns ?? '').trim() || '…',
    ma_so_thue: (hs.ma_so_thue ?? '').trim(),
    ma_nguon: (hs.ma_nguon ?? '').trim() || '12',
    // Bên A: STK chuyển khoản HCMUE+QHNS; chữ "tại Ngân hàng TMCP Đại Chúng Việt Nam" nằm sẵn trong mẫu.
    stk_ben_a: d.stk_chuyen_khoan ?? 'HCMUE………',
    stt_hop_dong: sttHaiSo(d.stt),
    so_luong: soViet(sl),
    don_gia: d.don_gia === null ? '…' : soViet(d.don_gia),
    thanh_tien: tien(sl),
    so_luong_le: soViet(nua),
    don_gia_le: d.don_gia === null ? '…' : soViet(d.don_gia / 2),
    thanh_tien_le: tien(nua / 2),
    gia_tri: coTien ? soViet(d.gia_tri as number) : '…',
    bang_chu: coTien ? soTienBangChu(d.gia_tri as number) : '…',
  };
}

function thoatXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Thay mọi {{khoa}} trong XML; khóa lạ (không có giá trị) → lỗi để không lọt chữ "{{…}}" ra file. */
export function dienXml(xml: string, giaTri: Record<string, string>): string {
  return xml.replace(/\{\{([A-Za-z_]+)\}\}/g, (_, khoa: string) => {
    if (!(khoa in giaTri)) throw new Error(`Mẫu hợp đồng có ô lạ: ${khoa}`);
    return thoatXml(giaTri[khoa]);
  });
}

/** hop-dong-<slug tên trường>.docx (ASCII để header Content-Disposition an toàn). */
export function tenFileMauHopDong(tenTruong: string): string {
  return `hop-dong-${slugTenDot(tenTruong) || 'truong'}.docx`;
}
