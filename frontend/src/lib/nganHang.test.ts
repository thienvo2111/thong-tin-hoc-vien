import { describe, expect, it } from 'vitest';
import {
  KHO_BAC_NHA_NUOC,
  NGAN_HANG_VN,
  ghepNganHangChiNhanh,
  laNganHangTrongDanhSach,
  tachNganHangChiNhanh,
} from './nganHang';
import { NGAN_HANG_TIEP_NHAN } from './hoSoDonVi';
import { khopTimKiem } from './timKiemTiengViet';

// Task 4A: danh sách ngân hàng tĩnh + ghép/tách cột "ngân hàng – chi nhánh".
const VCB = 'Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)';
const SHB = 'Ngân hàng TMCP Sài Gòn – Hà Nội (SHB)';

describe('danh sách ngân hàng', () => {
  it('Kho bạc Nhà nước đứng đầu, không trùng tên, có PVcomBank (ngân hàng tiếp nhận)', () => {
    expect(NGAN_HANG_VN[0]).toBe(KHO_BAC_NHA_NUOC);
    expect(new Set(NGAN_HANG_VN).size).toBe(NGAN_HANG_VN.length);
    expect(laNganHangTrongDanhSach(NGAN_HANG_TIEP_NHAN)).toBe(true);
  });

  it.each([
    ['agri', 'Agribank'],
    ['vietcom', 'Vietcombank'],
    ['ngoai thuong', 'Vietcombank'],
    ['kho bac', KHO_BAC_NHA_NUOC],
    ['DAU TU', 'BIDV'],
  ])('tìm không dấu "%s" → có %s', (tuKhoa, mong) => {
    const kq = NGAN_HANG_VN.filter((n) => khopTimKiem(n, tuKhoa));
    expect(kq.some((n) => n.includes(mong))).toBe(true);
  });

  it('giá trị ngoài danh sách / rỗng → không trong danh sách', () => {
    expect(laNganHangTrongDanhSach('Ngân hàng Giả')).toBe(false);
    expect(laNganHangTrongDanhSach('')).toBe(false);
    expect(laNganHangTrongDanhSach(null)).toBe(false);
  });
});

describe('ghép / tách "ngân hàng – chi nhánh"', () => {
  it('ghép: có chi nhánh → "<NH> – <CN>"; chi nhánh trống → chỉ tên NH; trim', () => {
    expect(ghepNganHangChiNhanh(VCB, ' CN An Giang ')).toBe(`${VCB} – CN An Giang`);
    expect(ghepNganHangChiNhanh(VCB, '  ')).toBe(VCB);
    expect(ghepNganHangChiNhanh('', '')).toBe('');
  });

  it('tách: tên trong danh sách (+ chi nhánh) → tách đúng, kể cả tên có sẵn " – " (SHB)', () => {
    expect(tachNganHangChiNhanh(`${VCB} – CN An Giang`)).toEqual({ nganHang: VCB, chiNhanh: 'CN An Giang' });
    expect(tachNganHangChiNhanh(VCB)).toEqual({ nganHang: VCB, chiNhanh: '' });
    expect(tachNganHangChiNhanh(`${SHB} – CN Long Xuyên`)).toEqual({ nganHang: SHB, chiNhanh: 'CN Long Xuyên' });
    expect(tachNganHangChiNhanh(SHB)).toEqual({ nganHang: SHB, chiNhanh: '' });
  });

  it('tách: không bắt đầu bằng tên trong danh sách → null (chế độ "Khác"); rỗng → null', () => {
    expect(tachNganHangChiNhanh('Ngân hàng Giả – CN Thử')).toBeNull();
    expect(tachNganHangChiNhanh(`${VCB}CN liền`)).toBeNull();
    expect(tachNganHangChiNhanh('')).toBeNull();
    expect(tachNganHangChiNhanh(null)).toBeNull();
  });

  it('ghép rồi tách lại ra đúng giá trị', () => {
    const v = ghepNganHangChiNhanh(KHO_BAC_NHA_NUOC, 'KBNN An Giang');
    expect(tachNganHangChiNhanh(v)).toEqual({ nganHang: KHO_BAC_NHA_NUOC, chiNhanh: 'KBNN An Giang' });
  });
});
