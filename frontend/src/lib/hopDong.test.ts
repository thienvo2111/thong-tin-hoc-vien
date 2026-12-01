import { describe, expect, it } from 'vitest';
import { NGUONG_PHAN_4, TRUONG_NHAP_HOP_DONG, canPhan4, chuanHoaNhapHopDong, kiemTraNhapHopDong } from './hopDong';

// Issue #64 / ADR 0015 S5, X4: bản sao quy tắc backend — cùng ngưỡng, cùng thông điệp.
describe('canPhan4 (S5)', () => {
  it('ngưỡng 50.000.000', () => {
    expect(NGUONG_PHAN_4).toBe(50_000_000);
  });
  it('50.000.000 → cần Phần 4; 49.999.999 → không; chưa có giá trị → không', () => {
    expect(canPhan4(50_000_000)).toBe(true);
    expect(canPhan4(49_999_999)).toBe(false);
    expect(canPhan4(null)).toBe(false);
  });
});

describe('chuanHoaNhapHopDong', () => {
  it('PUT hợp đồng chỉ còn Phần 4 (Phần 3 + điểm học khai ở Hồ sơ đơn vị)', () => {
    expect(TRUONG_NHAP_HOP_DONG).toEqual(['so_qd', 'ngay_qd']);
  });
  it('trim, trống → null, khóa vắng → null', () => {
    expect(chuanHoaNhapHopDong({ so_qd: '  12/QĐ ' })).toEqual({ so_qd: '12/QĐ', ngay_qd: null });
    expect(chuanHoaNhapHopDong({ so_qd: '  ', ngay_qd: '2026-11-30' })).toEqual({ so_qd: null, ngay_qd: '2026-11-30' });
  });
});

describe('kiemTraNhapHopDong (X4)', () => {
  it('trống hết → không lỗi (nháp được)', () => {
    expect(kiemTraNhapHopDong({})).toEqual({ loi: {} });
  });
  it('số QĐ quá 100 ký tự → lỗi; đúng biên → hợp lệ', () => {
    expect(kiemTraNhapHopDong({ so_qd: 'a'.repeat(101) }).loi).toEqual({ so_qd: 'Tối đa 100 ký tự' });
    expect(kiemTraNhapHopDong({ so_qd: 'a'.repeat(100) }).loi).toEqual({});
  });
  it.each(['2026-02-30', '15/11/2026'])('ngày QĐ "%s" sai → lỗi', (ngay_qd) => {
    expect(kiemTraNhapHopDong({ ngay_qd }).loi).toEqual({ ngay_qd: 'Ngày QĐ phải là ngày dạng YYYY-MM-DD' });
  });
  it('ngày QĐ hợp lệ → không lỗi', () => {
    expect(kiemTraNhapHopDong({ ngay_qd: '2026-11-30' }).loi).toEqual({});
  });
});
