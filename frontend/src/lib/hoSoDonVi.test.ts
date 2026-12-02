import { describe, expect, it } from 'vitest';
import {
  DON_VI_TIEP_NHAN,
  LOI_CCCD,
  LOI_EMAIL,
  LOI_MST,
  LOI_QHNS,
  LOI_SDT,
  LOI_STK,
  MUC_CHI_HO_TRO,
  NGAN_HANG_TIEP_NHAN,
  NHAN_TRUONG_HO_SO,
  NHOM_HO_SO,
  TEN_TRUONG_HO_SO,
  TRUONG_HO_SO,
  cheStk,
  chuanHoaHoSo,
  kiemTraHoSo,
  stkChuyenKhoan,
  tinhTrangHoSo,
} from './hoSoDonVi';
import { hoSoMau } from '@/test/mocks/hoSoDonVi';

// Issue #63: cùng bộ ca với backend/src/cong-don-vi/ho-so-don-vi.quy-tac.spec.ts — 2 bên phải khớp.
const BAT_BUOC = TRUONG_HO_SO.filter((t) => t.bat_buoc).map((t) => t.ma);

describe('bộ trường hồ sơ', () => {
  it('30 trường đúng tên cột backend, 25 bắt buộc, 4 hậu cần không bắt buộc mặc định', () => {
    expect(TEN_TRUONG_HO_SO).toEqual([
      'ten_truong',
      'dia_chi',
      'ma_so_thue',
      'nguoi_dai_dien',
      'sdt_dai_dien',
      'email_hoa_don',
      'so_tai_khoan',
      'ngan_hang',
      'chi_nhanh',
      'kho_bac',
      'mst_kho_bac',
      'ma_qhns',
      'ma_nguon',
      'ht_ho_ten',
      'ht_mst',
      'ht_so_tai_khoan',
      'ht_ngan_hang',
      'kt_ho_ten',
      'kt_sdt',
      'kt_mst',
      'kt_so_tai_khoan',
      'kt_ngan_hang',
      'nguoi_nhan',
      'sdt_nguoi_nhan',
      'dia_chi_nhan',
      'ghi_chu_nhan',
      'dau_moi_csvc',
      'muc_dap_ung_csvc',
      'luu_tru',
      'di_chuyen',
    ]);
    expect(BAT_BUOC).toHaveLength(25);
    expect(NHAN_TRUONG_HO_SO.ht_mst).toBe('MST Hiệu trưởng (số CCCD)');
    expect(NHAN_TRUONG_HO_SO.kt_mst).toBe('MST Kế toán (số CCCD)');
    expect(TRUONG_HO_SO.filter((t) => t.nhom === 'hau_can').every((t) => !t.bat_buoc)).toBe(true);
    expect(NHAN_TRUONG_HO_SO.ma_qhns).toBe('Mã QHNS');
  });
});

describe('chuanHoaHoSo', () => {
  it("trim, '' → null, khóa vắng → null, SĐT bỏ dấu cách/chấm", () => {
    const kq = chuanHoaHoSo({
      ten_truong: '  A  ',
      dia_chi: '  ',
      sdt_dai_dien: '090 000.0001',
      kt_sdt: ' 0900.000.002 ',
    });
    expect(kq.ten_truong).toBe('A');
    expect(kq.dia_chi).toBeNull();
    expect(kq.ma_qhns).toBeNull();
    expect(kq.sdt_dai_dien).toBe('0900000001');
    expect(kq.kt_sdt).toBe('0900000002');
    expect(Object.keys(kq)).toHaveLength(31);
    expect(kq.diem_hoc_truc_tiep).toBe(false);
  });
});

describe('kiemTraHoSo', () => {
  it('ô trống không lỗi (lưu nháp); hồ sơ mẫu hợp lệ', () => {
    expect(kiemTraHoSo({}).loi).toEqual({});
    expect(kiemTraHoSo(hoSoMau()).loi).toEqual({});
  });

  it.each(['0000000001', '0123456789-001'])('MST hợp lệ %s', (v) => {
    expect(kiemTraHoSo({ ma_so_thue: v, mst_kho_bac: v }).loi).toEqual({});
  });

  it.each(['012345678', '0123456789-01', '01234567890', 'abcdefghij'])('MST sai %s', (v) => {
    expect(kiemTraHoSo({ ma_so_thue: v, mst_kho_bac: v }).loi).toEqual({ ma_so_thue: LOI_MST, mst_kho_bac: LOI_MST });
  });

  it.each(['123456', '12345678', '12345a7'])('QHNS sai %s', (v) => {
    expect(kiemTraHoSo({ ma_qhns: v }).loi).toEqual({ ma_qhns: LOI_QHNS });
  });

  it.each(['1900000001', '090000000', '+84900000001'])('SĐT sai %s', (v) => {
    expect(kiemTraHoSo({ sdt_dai_dien: v, kt_sdt: v }).loi).toEqual({ sdt_dai_dien: LOI_SDT, kt_sdt: LOI_SDT });
  });

  it.each(['khong-email', 'a@b', 'a b@mau.test'])('email sai %s', (v) => {
    expect(kiemTraHoSo({ email_hoa_don: v }).loi).toEqual({ email_hoa_don: LOI_EMAIL });
  });

  it('độ dài: text 255/256, textarea 2000/2001', () => {
    expect(kiemTraHoSo({ dia_chi: 'a'.repeat(255), luu_tru: 'b'.repeat(2000) }).loi).toEqual({});
    expect(kiemTraHoSo({ dia_chi: 'a'.repeat(256), luu_tru: 'b'.repeat(2001) }).loi).toEqual({
      dia_chi: 'Tối đa 255 ký tự',
      luu_tru: 'Tối đa 2000 ký tự',
    });
  });

  // Task 4B: STK nhóm số ngăn bởi dấu chấm / gạch nối, 6–25 chữ số; khoảng trắng được bỏ.
  const STK = ['so_tai_khoan', 'ht_so_tai_khoan', 'kt_so_tai_khoan'] as const;
  const moiStk = (v: string) => Object.fromEntries(STK.map((k) => [k, v]));

  it.each(['123456', '1'.repeat(25), '9523.2.1234567', '0123-456-789', '12 3456 7890'])('STK hợp lệ %s', (v) => {
    expect(kiemTraHoSo(moiStk(v)).loi).toEqual({});
  });

  it.each(['12345', '1'.repeat(26), '12345a789', 'STK 123456', '1234..5678', '.123456', '123456-', '12_345_678'])(
    'STK sai %s',
    (v) => {
      expect(kiemTraHoSo(moiStk(v)).loi).toEqual(Object.fromEntries(STK.map((k) => [k, LOI_STK])));
    },
  );

  it('chuanHoaHoSo bỏ khoảng trắng trong STK (không bỏ dấu chấm/gạch nối)', () => {
    const kq = chuanHoaHoSo({
      so_tai_khoan: ' 9523. 2 .1234567 ',
      ht_so_tai_khoan: '0123 456 789',
      kt_so_tai_khoan: '  ',
    });
    expect(kq.so_tai_khoan).toBe('9523.2.1234567');
    expect(kq.ht_so_tai_khoan).toBe('0123456789');
    expect(kq.kt_so_tai_khoan).toBeNull();
  });

  // MST cá nhân HT/KT = số CCCD, đúng 12 chữ số — cùng bộ ca với backend.
  const MST = ['ht_mst', 'kt_mst'] as const;
  const moiMst = (v: string) => Object.fromEntries(MST.map((k) => [k, v]));

  it.each(['012345678901', '079000000001', '012 345 678 901'])('MST HT/KT hợp lệ %s', (v) => {
    expect(kiemTraHoSo(moiMst(v)).loi).toEqual({});
  });

  it.each(['01234567890', '0123456789012', '01234567890a', 'CCCD01234567', '012-345-678-901', '012.345.678.901'])(
    'MST HT/KT sai %s',
    (v) => {
      expect(kiemTraHoSo(moiMst(v)).loi).toEqual({ ht_mst: LOI_CCCD, kt_mst: LOI_CCCD });
    },
  );

  it('chuanHoaHoSo trim + bỏ mọi khoảng trắng MST; chỉ khoảng trắng → null', () => {
    const kq = chuanHoaHoSo({ ht_mst: ' 012 345 678 901 ', kt_mst: '   ' });
    expect(kq.ht_mst).toBe('012345678901');
    expect(kq.kt_mst).toBeNull();
    expect(LOI_CCCD).toBe('MST (số CCCD) gồm đúng 12 chữ số');
  });

  it('thông điệp khớp backend', () => {
    expect([LOI_MST, LOI_QHNS, LOI_SDT, LOI_EMAIL, LOI_STK]).toEqual([
      'Mã số thuế gồm 10 số, hoặc dạng 0123456789-001',
      'Mã QHNS gồm đúng 7 chữ số',
      'SĐT gồm 10 số, bắt đầu bằng 0',
      'Email không hợp lệ',
      'Số tài khoản chỉ gồm chữ số (có thể có dấu chấm, gạch nối), từ 6 đến 25 chữ số',
    ]);
  });
});

describe('MUC_CHI_HO_TRO', () => {
  it('khớp backend xuat-khtc.ts: HT 1.000.000, KT 500.000', () => {
    expect(MUC_CHI_HO_TRO).toEqual({ hieu_truong: 1_000_000, ke_toan: 500_000 });
  });
});

describe('tinhTrangHoSo', () => {
  it('null → thiếu mọi trường bắt buộc; mẫu đủ → đủ', () => {
    expect(tinhTrangHoSo(null)).toEqual({ du: false, thieu: BAT_BUOC });
    expect(tinhTrangHoSo(hoSoMau())).toEqual({ du: true, thieu: [] });
  });

  it('sai định dạng tính là thiếu', () => {
    expect(tinhTrangHoSo(hoSoMau({ ma_qhns: '123' }))).toEqual({ du: false, thieu: ['ma_qhns'] });
  });

  it('người nhận bắt buộc (ghi chú tùy chọn); SĐT người nhận sai → thiếu', () => {
    expect(tinhTrangHoSo(hoSoMau({ nguoi_nhan: null, sdt_nguoi_nhan: '123', ghi_chu_nhan: null })).thieu).toEqual([
      'nguoi_nhan',
      'sdt_nguoi_nhan',
    ]);
  });

  it('tick điểm học trực tiếp → 4 mục hậu cần bắt buộc; bỏ tick → không bắt buộc', () => {
    expect(tinhTrangHoSo(hoSoMau({ diem_hoc_truc_tiep: true })).thieu).toEqual([
      'dau_moi_csvc',
      'muc_dap_ung_csvc',
      'luu_tru',
      'di_chuyen',
    ]);
    const hauCan = { dau_moi_csvc: 'A', muc_dap_ung_csvc: 'B', luu_tru: 'C', di_chuyen: 'D' };
    expect(tinhTrangHoSo(hoSoMau({ ...hauCan, diem_hoc_truc_tiep: true })).du).toBe(true);
    expect(tinhTrangHoSo(hoSoMau({ diem_hoc_truc_tiep: false })).du).toBe(true);
  });

  it('nhóm người nhận đứng sau HT/KT; gợi ý hậu cần đúng văn bản', () => {
    expect(NHOM_HO_SO.map((n) => n.ma)).toEqual(['don_vi', 'thanh_toan', 'ht_kt', 'nguoi_nhan', 'hau_can']);
    const goiY = (ma: string) => TRUONG_HO_SO.find((t) => t.ma === ma)?.goi_y;
    expect(goiY('luu_tru')).toBe('Nhờ Trường giới thiệu điểm lưu trú gần Trường gồm tên, SĐT');
    expect(goiY('di_chuyen')).toBe('Nhờ Trường giới thiệu phương tiện di chuyển đến Trường gồm tên, SĐT');
    expect(goiY('muc_dap_ung_csvc')).toMatch(/^Nhờ Trường cung cấp thông tin mức đáp ứng cơ sở vật chất/);
  });
});

describe('stkChuyenKhoan + cheStk', () => {
  it('7 số → HCMUE + QHNS; khác → null', () => {
    expect(stkChuyenKhoan('1234567')).toBe('HCMUE1234567');
    expect(stkChuyenKhoan(' 0012345 ')).toBe('HCMUE0012345');
    for (const v of [null, undefined, '', '123456', '12345678', '12a4567']) expect(stkChuyenKhoan(v)).toBeNull();
    expect(DON_VI_TIEP_NHAN).toBe('Trường Đại học Sư phạm Thành phố Hồ Chí Minh');
    expect(NGAN_HANG_TIEP_NHAN).toBe('Ngân hàng TMCP Đại Chúng Việt Nam (PVcomBank) - Chi nhánh Gia Định');
  });

  it('che STK còn 4 số cuối', () => {
    expect(cheStk('9999888877776666')).toBe('••••••••6666');
    expect(cheStk('123456')).toBe('••3456');
    expect(cheStk('1234')).toBe('1234');
    expect(cheStk(null)).toBeNull();
  });
});
