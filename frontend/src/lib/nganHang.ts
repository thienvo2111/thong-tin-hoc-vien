// Danh sách tĩnh ngân hàng tại Việt Nam cho ô "Ngân hàng" của Hồ sơ đơn vị (không gọi API ngoài).
// Giá trị lưu vào cột text = đúng chuỗi tên đầy đủ trong danh sách. Chỉ gồm tên chắc chắn đúng;
// ngân hàng vắng mặt (vừa đổi tên, chi nhánh nước ngoài…) → chọn "Khác (nhập tay)".

export const KHO_BAC_NHA_NUOC = 'Kho bạc Nhà nước';

export const NGAN_HANG_VN: readonly string[] = [
  // Tài khoản ngân sách của trường công lập thường mở tại Kho bạc.
  KHO_BAC_NHA_NUOC,
  'Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam (Agribank)',
  'Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)',
  'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam (BIDV)',
  'Ngân hàng TMCP Công Thương Việt Nam (VietinBank)',
  'Ngân hàng Chính sách xã hội Việt Nam (VBSP)',
  'Ngân hàng Phát triển Việt Nam (VDB)',
  'Ngân hàng Hợp tác xã Việt Nam (Co-opBank)',
  'Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank)',
  'Ngân hàng TMCP Quân đội (MB)',
  'Ngân hàng TMCP Á Châu (ACB)',
  'Ngân hàng TMCP Việt Nam Thịnh Vượng (VPBank)',
  'Ngân hàng TMCP Sài Gòn Thương Tín (Sacombank)',
  'Ngân hàng TMCP Tiên Phong (TPBank)',
  'Ngân hàng TMCP Phát triển Thành phố Hồ Chí Minh (HDBank)',
  'Ngân hàng TMCP Quốc tế Việt Nam (VIB)',
  'Ngân hàng TMCP Sài Gòn – Hà Nội (SHB)',
  'Ngân hàng TMCP Đông Nam Á (SeABank)',
  'Ngân hàng TMCP Phương Đông (OCB)',
  'Ngân hàng TMCP Hàng Hải Việt Nam (MSB)',
  'Ngân hàng TMCP Xuất Nhập khẩu Việt Nam (Eximbank)',
  'Ngân hàng TMCP Lộc Phát Việt Nam (LPBank)',
  'Ngân hàng TMCP Nam Á (Nam A Bank)',
  'Ngân hàng TMCP Bắc Á (Bac A Bank)',
  'Ngân hàng TMCP Việt Á (VietABank)',
  'Ngân hàng TMCP An Bình (ABBANK)',
  'Ngân hàng TMCP Đại Chúng Việt Nam (PVcomBank)',
  'Ngân hàng TMCP Bảo Việt (BAOVIET Bank)',
  'Ngân hàng TMCP Kiên Long (Kienlongbank)',
  'Ngân hàng TMCP Sài Gòn (SCB)',
  'Ngân hàng TMCP Sài Gòn Công Thương (Saigonbank)',
  'Ngân hàng TMCP Thịnh vượng và Phát triển (PGBank)',
  'Ngân hàng TMCP Việt Nam Thương Tín (Vietbank)',
  'Ngân hàng TMCP Bản Việt (BVBank)',
  'Ngân hàng TMCP Quốc Dân (NCB)',
  'Ngân hàng TNHH MTV Shinhan Việt Nam (Shinhan Bank)',
  'Ngân hàng TNHH MTV Woori Việt Nam (Woori Bank)',
  'Ngân hàng TNHH MTV HSBC (Việt Nam) (HSBC)',
  'Ngân hàng TNHH MTV Standard Chartered (Việt Nam) (Standard Chartered)',
  'Ngân hàng TNHH MTV Public Việt Nam (Public Bank)',
  'Ngân hàng TNHH MTV United Overseas Bank (Việt Nam) (UOB)',
  'Ngân hàng TNHH MTV Hong Leong Việt Nam (Hong Leong Bank)',
  'Ngân hàng TNHH MTV CIMB Việt Nam (CIMB)',
  'Ngân hàng TNHH Indovina (IVB)',
  'Ngân hàng Liên doanh Việt – Nga (VRB)',
];

/** Giá trị đặc biệt của ô chọn: chuyển sang nhập tay. Không bao giờ được lưu. */
export const KHAC_NHAP_TAY = '__khac__';
export const NHAN_KHAC_NHAP_TAY = 'Khác (nhập tay)';

/** Ngăn cách "<ngân hàng> – <chi nhánh>" trong cột ht_ngan_hang / kt_ngan_hang. */
export const NGAN_CACH_CHI_NHANH = ' – ';

export function laNganHangTrongDanhSach(v: string | null | undefined): boolean {
  return !!v && NGAN_HANG_VN.includes(v);
}

/** Tách giá trị cũ của cột "ngân hàng – chi nhánh". Không bắt đầu bằng tên trong danh sách → null (chế độ "Khác"). */
export function tachNganHangChiNhanh(v: string | null | undefined): { nganHang: string; chiNhanh: string } | null {
  const s = (v ?? '').trim();
  if (!s) return null;
  // Tên dài nhất trước: tránh khớp nhầm tên là tiền tố của tên khác.
  const ten = [...NGAN_HANG_VN]
    .sort((a, b) => b.length - a.length)
    .find((n) => s === n || s.startsWith(n + NGAN_CACH_CHI_NHANH));
  if (!ten) return null;
  return { nganHang: ten, chiNhanh: s.slice(ten.length + NGAN_CACH_CHI_NHANH.length).trim() };
}

/** Ghép "<ngân hàng> – <chi nhánh>"; bỏ phần trống. */
export function ghepNganHangChiNhanh(nganHang: string, chiNhanh: string): string {
  return [nganHang.trim(), chiNhanh.trim()].filter(Boolean).join(NGAN_CACH_CHI_NHANH);
}
