// Mẫu hợp đồng NLS (file Word của Phòng KHTC/ĐT): quy tắc thuần (không DB) để điền ô {{khoa}} trong
// backend/templates/hop-dong-nls.docx — gồm Hợp đồng, Biên bản nghiệm thu – thanh lý, Mẫu 08a.
// Ô chưa có dữ liệu giữ đúng chỗ trống như file gốc ("…") để Trường ĐHSP điền tay khi ký.
import {
  NGAN_HANG_TIEP_NHAN,
  type HoSoDonViDuLieu,
} from './ho-so-don-vi.quy-tac';
import { slugTenDot } from './sua-dong-danh-sach';

/**
 * Tài khoản Bên A khi trường chưa có mã QHNS hợp lệ: chừa chỗ điền tay STK HCMUE+QHNS tại PVcomBank
 * (user chốt 2026-12-04 — không dùng STK Agribank in sẵn trong file mẫu).
 */
export const TAI_KHOAN_BEN_A_CHUA_CO_QHNS = `HCMUE……… tại ${NGAN_HANG_TIEP_NHAN}`;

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

/** Tên trường đặt trong câu: thêm "Trường " nếu hồ sơ chỉ ghi "THCS …". */
export function tenTruongTrongCau(ten: string): string {
  const t = ten.trim().replace(/\s+/g, ' ');
  return /^trường\s/i.test(t) ? t : `Trường ${t}`;
}

/** 'YYYY-MM-DD' → 'DD/MM/YYYY'. */
function ngayViet(ngay: string): string {
  const [y, m, d] = ngay.split('-');
  return `${d}/${m}/${y}`;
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
  so_qd: string | null;
  /** 'YYYY-MM-DD' */
  ngay_qd: string | null;
  tong_suat: number;
  don_gia: number | null;
  gia_tri: number | null;
  /** STK chuyển khoản cho HCMUE (suy từ mã QHNS) + ngân hàng tiếp nhận; null = chưa suy ra được. */
  chuyen_khoan: { stk: string; ngan_hang: string } | null;
}

export type KhoaMau =
  | 'ten_truong'
  | 'TEN_TRUONG'
  | 'nguoi_dai_dien'
  | 'nguoi_ky'
  | 'sdt_dai_dien'
  | 'dia_chi'
  | 'tai_khoan'
  | 'ma_qhns'
  | 'ma_so_thue'
  | 'ma_nguon'
  | 'so_qd'
  | 'ngay_qd'
  | 'tai_khoan_ben_a'
  | 'so_luong'
  | 'don_gia'
  | 'gia_tri'
  | 'bang_chu';

/** Giá trị cho từng ô của mẫu. Thiếu dữ liệu → giữ chỗ trống như file gốc. */
export function giaTriMauHopDong(d: DuLieuMauHopDong): Record<KhoaMau, string> {
  const hs = d.ho_so ?? {};
  const ten = tenTruongTrongCau(
    co(hs.ten_truong) ? hs.ten_truong : d.ten_don_vi,
  );
  const daiDien = co(hs.nguoi_dai_dien) ? hs.nguoi_dai_dien.trim() : '…';
  const coTien = d.gia_tri !== null;
  return {
    ten_truong: ten,
    TEN_TRUONG: ten.toLocaleUpperCase('vi-VN'),
    nguoi_dai_dien: daiDien,
    nguoi_ky: daiDien,
    sdt_dai_dien: (hs.sdt_dai_dien ?? '').trim(),
    dia_chi: (hs.dia_chi ?? '').trim(),
    tai_khoan: taiKhoanTruong(hs),
    ma_qhns: (hs.ma_qhns ?? '').trim() || '…',
    ma_so_thue: (hs.ma_so_thue ?? '').trim(),
    ma_nguon: (hs.ma_nguon ?? '').trim() || '12',
    so_qd: co(d.so_qd) ? d.so_qd.trim() : '…/QĐ-…',
    ngay_qd: d.ngay_qd ? ngayViet(d.ngay_qd) : '…',
    tai_khoan_ben_a: d.chuyen_khoan
      ? `${d.chuyen_khoan.stk} tại ${d.chuyen_khoan.ngan_hang}`
      : TAI_KHOAN_BEN_A_CHUA_CO_QHNS,
    so_luong: soViet(d.tong_suat),
    don_gia: d.don_gia === null ? '…' : soViet(d.don_gia),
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
