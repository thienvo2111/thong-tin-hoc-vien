import {
  DON_VI_TIEP_NHAN,
  HoSoDonViDuLieu,
  LOI_CCCD,
  LOI_CO_DIEM_HOC,
  LOI_EMAIL,
  LOI_KIEU,
  LOI_MST,
  LOI_QHNS,
  LOI_SDT,
  LOI_STK,
  LOI_TRUONG_LA,
  NGAN_HANG_TIEP_NHAN,
  NHOM_HO_SO,
  TEN_TRUONG_HO_SO,
  TRUONG_HO_SO,
  chuanHoaHoSo,
  docDauVaoHoSo,
  kiemTraHoSo,
  stkChuyenKhoan,
  tinhTrangBanChup,
  tinhTrangHoSo,
  truongThayDoi,
} from './ho-so-don-vi.quy-tac';

// Dữ liệu bịa hoàn toàn — không phải thông tin thật của trường/người nào.
const HO_SO_DU: HoSoDonViDuLieu = {
  ten_truong: 'Trường THCS Mẫu Thử',
  dia_chi: 'Ấp 1, xã Mẫu Thử, tỉnh Thử Nghiệm',
  ma_so_thue: '0000000001',
  nguoi_dai_dien: 'Người Đại Diện Giả',
  sdt_dai_dien: '0900000001',
  email_hoa_don: 'ketoan@mau-thu.test',
  so_tai_khoan: '0000111122223333',
  ngan_hang: 'Ngân hàng Giả',
  chi_nhanh: 'Chi nhánh Giả',
  kho_bac: 'Kho bạc Giả',
  mst_kho_bac: '0000000001-001',
  ma_qhns: '1234567',
  ma_nguon: '13',
  ht_ho_ten: 'Hiệu Trưởng Giả',
  ht_mst: '079000000001',
  ht_so_tai_khoan: '1111222233334444',
  ht_ngan_hang: 'Ngân hàng Giả – CN Thử',
  kt_ho_ten: 'Kế Toán Giả',
  kt_sdt: '0900000002',
  kt_mst: '012345678901',
  kt_so_tai_khoan: '5555666677778888',
  kt_ngan_hang: 'Ngân hàng Giả – CN Thử',
  dau_moi_csvc: null,
  muc_dap_ung_csvc: null,
  luu_tru: null,
  di_chuyen: null,
  nguoi_nhan: 'Người Nhận Giả',
  sdt_nguoi_nhan: '0900000003',
  dia_chi_nhan: 'Số 1, đường Giả, xã Mẫu Thử',
  ghi_chu_nhan: null,
  diem_hoc_truc_tiep: false,
};
const HAU_CAN_DU = {
  dau_moi_csvc: 'Đầu Mối Giả 0900000004',
  muc_dap_ung_csvc: 'Phòng máy Giả',
  luu_tru: 'Nhà khách Giả 0900000005',
  di_chuyen: 'Xe khách Giả 0900000006',
};

const BAT_BUOC = TRUONG_HO_SO.filter((t) => t.bat_buoc).map((t) => t.ma);

describe('TRUONG_HO_SO', () => {
  it('có đủ 30 trường chữ, tên duy nhất, đúng tên cột DB (+ cờ diem_hoc_truc_tiep)', () => {
    expect(TEN_TRUONG_HO_SO).toHaveLength(30);
    expect(new Set(TEN_TRUONG_HO_SO).size).toBe(30);
    expect(Object.keys(HO_SO_DU).sort()).toEqual(
      [...TEN_TRUONG_HO_SO, 'diem_hoc_truc_tiep'].sort(),
    );
  });

  it('nhóm người nhận đứng ngay sau HT/KT, trước hậu cần; tên nhóm đúng', () => {
    expect(NHOM_HO_SO.map((n) => n.ma)).toEqual([
      'don_vi',
      'thanh_toan',
      'ht_kt',
      'nguoi_nhan',
      'hau_can',
    ]);
    expect(NHOM_HO_SO[3].ten).toBe(
      'Thông tin Thầy/Cô phụ trách nhận bản giấy hợp đồng hoặc tài liệu học tập khi Trường ĐHSP TP.HCM gửi xuống Trường',
    );
    expect(NHOM_HO_SO[4].ten).toBe(
      'Trường ĐHSP TP.HCM nhờ Trường cung cấp một số thông tin về việc tổ chức lớp học trực tiếp (chỉ chọn nếu Trường có tổ chức học trực tiếp)',
    );
    const nguoiNhan = TRUONG_HO_SO.filter((t) => t.nhom === 'nguoi_nhan');
    expect(nguoiNhan.map((t) => [t.ma, t.nhan, t.bat_buoc, t.kieu])).toEqual([
      ['nguoi_nhan', 'Người nhận', true, 'text'],
      ['sdt_nguoi_nhan', 'SĐT người nhận', true, 'text'],
      ['dia_chi_nhan', 'Địa chỉ nhận', true, 'textarea'],
      ['ghi_chu_nhan', 'Ghi chú', false, 'textarea'],
    ]);
  });

  it('gợi ý hậu cần đúng văn bản', () => {
    const goiY = (ma: string) => TRUONG_HO_SO.find((t) => t.ma === ma)?.goi_y;
    expect(goiY('muc_dap_ung_csvc')).toBe(
      'Nhờ Trường cung cấp thông tin mức đáp ứng cơ sở vật chất tổ chức học trực tiếp: phòng học có wifi, số lượng chỗ ngồi đáp ứng, âm thanh, ổ cắm điện cho HV sử dụng laptop, nếu không có ổ cắm điện, nhờ Trường thông tin đến GV chuẩn bị thêm khi tham gia lớp học.',
    );
    expect(goiY('luu_tru')).toBe(
      'Nhờ Trường giới thiệu điểm lưu trú gần Trường gồm tên, SĐT',
    );
    expect(goiY('di_chuyen')).toBe(
      'Nhờ Trường giới thiệu phương tiện di chuyển đến Trường gồm tên, SĐT',
    );
  });

  it('Phần 1, 2, 5 + người nhận (trừ ghi chú) bắt buộc; 4 trường hậu cần không bắt buộc mặc định', () => {
    expect(BAT_BUOC).toHaveLength(25);
    const hauCan = TRUONG_HO_SO.filter((t) => t.nhom === 'hau_can');
    expect(hauCan.map((t) => t.ma)).toEqual([
      'dau_moi_csvc',
      'muc_dap_ung_csvc',
      'luu_tru',
      'di_chuyen',
    ]);
    expect(hauCan.every((t) => !t.bat_buoc)).toBe(true);
  });

  it('text tối đa 255, textarea tối đa 2000; mỗi trường thuộc 1 nhóm đã khai', () => {
    const maNhom = NHOM_HO_SO.map((n) => n.ma);
    for (const t of TRUONG_HO_SO) {
      expect(t.toi_da).toBe(t.kieu === 'textarea' ? 2000 : 255);
      expect(maNhom).toContain(t.nhom);
      expect(t.nhan.length).toBeGreaterThan(0);
    }
  });
});

describe('chuanHoaHoSo', () => {
  it('trim, chuỗi rỗng/chỉ khoảng trắng → null, khóa vắng → null', () => {
    const kq = chuanHoaHoSo({ ten_truong: '  Trường A  ', dia_chi: '   ' });
    expect(kq.ten_truong).toBe('Trường A');
    expect(kq.dia_chi).toBeNull();
    expect(kq.ma_qhns).toBeNull();
    expect(Object.keys(kq)).toHaveLength(31);
    expect(kq.diem_hoc_truc_tiep).toBe(false);
  });

  it('SĐT bỏ dấu cách và dấu chấm', () => {
    const kq = chuanHoaHoSo({
      sdt_dai_dien: ' 090 000.0001 ',
      kt_sdt: '0900.000.002',
    });
    expect(kq.sdt_dai_dien).toBe('0900000001');
    expect(kq.kt_sdt).toBe('0900000002');
  });

  it('chỉ SĐT bị bỏ dấu cách — trường khác giữ khoảng trắng bên trong', () => {
    expect(chuanHoaHoSo({ dia_chi: ' Ấp 1  xã A ' }).dia_chi).toBe(
      'Ấp 1  xã A',
    );
  });

  it('MST / QHNS chỉ trim', () => {
    const kq = chuanHoaHoSo({
      ma_so_thue: ' 0000000001 ',
      ma_qhns: ' 1234567',
    });
    expect(kq.ma_so_thue).toBe('0000000001');
    expect(kq.ma_qhns).toBe('1234567');
  });

  it('null / undefined → null', () => {
    const kq = chuanHoaHoSo({ ten_truong: null, dia_chi: undefined });
    expect(kq.ten_truong).toBeNull();
    expect(kq.dia_chi).toBeNull();
  });

  it('chuẩn hóa NFC tiếng Việt', () => {
    const nfd = 'Trường'.normalize('NFD');
    expect(chuanHoaHoSo({ ten_truong: nfd }).ten_truong).toBe(
      'Trường'.normalize('NFC'),
    );
  });
});

describe('kiemTraHoSo', () => {
  it('hồ sơ hợp lệ → không lỗi', () => {
    expect(kiemTraHoSo(HO_SO_DU).loi).toEqual({});
  });

  it('ô trống không báo lỗi (cho lưu nháp)', () => {
    expect(kiemTraHoSo({}).loi).toEqual({});
    expect(kiemTraHoSo(chuanHoaHoSo({})).loi).toEqual({});
  });

  it.each(['0000000001', '0123456789-001'])('MST hợp lệ: %s', (v) => {
    expect(kiemTraHoSo({ ma_so_thue: v, mst_kho_bac: v }).loi).toEqual({});
  });

  it.each([
    '012345678',
    '01234567890',
    '0123456789-01',
    '0123456789-0001',
    '0123456789001',
    'abcdefghij',
    '0123456789 -001',
  ])('MST sai: %s', (v) => {
    expect(kiemTraHoSo({ ma_so_thue: v, mst_kho_bac: v }).loi).toEqual({
      ma_so_thue: LOI_MST,
      mst_kho_bac: LOI_MST,
    });
  });

  it.each(['123456', '12345678', '12345a7', 'abcdefg', '123 456'])(
    'QHNS sai: %s',
    (v) => {
      expect(kiemTraHoSo({ ma_qhns: v }).loi).toEqual({ ma_qhns: LOI_QHNS });
    },
  );

  it('QHNS 7 số hợp lệ (kể cả bắt đầu bằng 0)', () => {
    expect(kiemTraHoSo({ ma_qhns: '0012345' }).loi).toEqual({});
  });

  it.each([
    '1900000001',
    '090000000',
    '09000000011',
    '09000000ab',
    '+84900000001',
  ])('SĐT sai: %s', (v) => {
    expect(kiemTraHoSo({ sdt_dai_dien: v, kt_sdt: v }).loi).toEqual({
      sdt_dai_dien: LOI_SDT,
      kt_sdt: LOI_SDT,
    });
  });

  it.each(['khong-email', 'a@b', '@mau.test', 'a b@mau.test', 'a@@mau.test'])(
    'email sai: %s',
    (v) => {
      expect(kiemTraHoSo({ email_hoa_don: v }).loi).toEqual({
        email_hoa_don: LOI_EMAIL,
      });
    },
  );

  it('độ dài: text 255 được, 256 lỗi; textarea 2000 được, 2001 lỗi', () => {
    expect(
      kiemTraHoSo({ dia_chi: 'a'.repeat(255), luu_tru: 'b'.repeat(2000) }).loi,
    ).toEqual({});
    expect(
      kiemTraHoSo({ dia_chi: 'a'.repeat(256), luu_tru: 'b'.repeat(2001) }).loi,
    ).toEqual({ dia_chi: 'Tối đa 255 ký tự', luu_tru: 'Tối đa 2000 ký tự' });
  });

  it('quá dài báo lỗi độ dài trước lỗi định dạng', () => {
    expect(kiemTraHoSo({ ma_qhns: '1'.repeat(300) }).loi).toEqual({
      ma_qhns: 'Tối đa 255 ký tự',
    });
  });

  // Task 4B: STK (trường, HT, KT) — cùng bộ ca với frontend/src/lib/hoSoDonVi.test.ts.
  describe('số tài khoản', () => {
    const STK = ['so_tai_khoan', 'ht_so_tai_khoan', 'kt_so_tai_khoan'];
    const moiStk = (v: string) => Object.fromEntries(STK.map((k) => [k, v]));

    it.each([
      '123456',
      '1'.repeat(25),
      '9523.2.1234567',
      '0123-456-789',
      '12 3456 7890',
    ])('hợp lệ: %s', (v) => {
      expect(kiemTraHoSo(moiStk(v)).loi).toEqual({});
    });

    it.each([
      '12345',
      '1'.repeat(26),
      '12345a789',
      'STK 123456',
      '1234..5678',
      '.123456',
      '123456-',
      '12_345_678',
    ])('sai: %s → LOI_STK ở cả 3 ô', (v) => {
      expect(kiemTraHoSo(moiStk(v)).loi).toEqual(
        Object.fromEntries(STK.map((k) => [k, LOI_STK])),
      );
    });

    it('chuanHoaHoSo bỏ mọi khoảng trắng của STK, giữ dấu chấm/gạch nối', () => {
      const kq = chuanHoaHoSo({
        so_tai_khoan: ' 9523. 2 .1234567 ',
        ht_so_tai_khoan: '0123 456 789',
        kt_so_tai_khoan: '  ',
      });
      expect(kq.so_tai_khoan).toBe('9523.2.1234567');
      expect(kq.ht_so_tai_khoan).toBe('0123456789');
      expect(kq.kt_so_tai_khoan).toBeNull();
    });

    it('giá trị cũ trong DB có khoảng trắng vẫn hợp lệ (kiểm sau khi bỏ khoảng trắng)', () => {
      expect(kiemTraHoSo({ so_tai_khoan: '0123 4567 89' }).loi).toEqual({});
    });

    it('thông điệp', () => {
      expect(LOI_STK).toBe(
        'Số tài khoản chỉ gồm chữ số (có thể có dấu chấm, gạch nối), từ 6 đến 25 chữ số',
      );
    });
  });

  // MST cá nhân của Hiệu trưởng / Kế toán = số CCCD — cùng bộ ca với frontend/src/lib/hoSoDonVi.test.ts.
  describe('MST Hiệu trưởng / Kế toán (số CCCD)', () => {
    const MST = ['ht_mst', 'kt_mst'];
    const moiMst = (v: string) => Object.fromEntries(MST.map((k) => [k, v]));

    it('nhãn, nhóm ht_kt, bắt buộc; MST đứng sau họ tên HT và sau SĐT KT', () => {
      const t = (ma: string) => TRUONG_HO_SO.find((x) => x.ma === ma)!;
      expect(t('ht_mst')).toMatchObject({
        nhan: 'MST Hiệu trưởng (số CCCD)',
        nhom: 'ht_kt',
        bat_buoc: true,
      });
      expect(t('kt_mst')).toMatchObject({
        nhan: 'MST Kế toán (số CCCD)',
        nhom: 'ht_kt',
        bat_buoc: true,
      });
      const ds = [...TEN_TRUONG_HO_SO];
      expect(ds.indexOf('ht_mst')).toBe(ds.indexOf('ht_ho_ten') + 1);
      expect(ds.indexOf('kt_mst')).toBe(ds.indexOf('kt_sdt') + 1);
    });

    it.each(['012345678901', '079000000001', '012 345 678 901'])(
      'hợp lệ: %s',
      (v) => {
        expect(kiemTraHoSo(moiMst(v)).loi).toEqual({});
      },
    );

    it.each([
      '01234567890', // 11 số
      '0123456789012', // 13 số
      '01234567890a',
      'CCCD01234567',
      '012-345-678-901',
      '012.345.678.901',
    ])('sai: %s → LOI_CCCD ở cả 2 ô', (v) => {
      expect(kiemTraHoSo(moiMst(v)).loi).toEqual({
        ht_mst: LOI_CCCD,
        kt_mst: LOI_CCCD,
      });
    });

    it('chuanHoaHoSo trim + bỏ mọi khoảng trắng; chỉ khoảng trắng → null', () => {
      const kq = chuanHoaHoSo({ ht_mst: ' 012 345 678 901 ', kt_mst: '   ' });
      expect(kq.ht_mst).toBe('012345678901');
      expect(kq.kt_mst).toBeNull();
    });

    it('thông điệp', () => {
      expect(LOI_CCCD).toBe('MST (số CCCD) gồm đúng 12 chữ số');
    });
  });
});

describe('tinhTrangHoSo', () => {
  it('null (chưa khai) → thiếu mọi trường bắt buộc', () => {
    expect(tinhTrangHoSo(null)).toEqual({ du: false, thieu: BAT_BUOC });
  });

  it('đủ mọi trường bắt buộc, hậu cần trống → đủ', () => {
    expect(tinhTrangHoSo(HO_SO_DU)).toEqual({ du: true, thieu: [] });
  });

  it('chỉ Phần 1 → thiếu Phần 2 và 5, theo thứ tự form', () => {
    const phan1 = chuanHoaHoSo({
      ten_truong: 'A',
      dia_chi: 'B',
      ma_so_thue: '0000000001',
      nguoi_dai_dien: 'C',
      sdt_dai_dien: '0900000001',
      email_hoa_don: 'a@mau.test',
    });
    const { du, thieu } = tinhTrangHoSo(phan1);
    expect(du).toBe(false);
    expect(thieu).toEqual(BAT_BUOC.slice(6));
  });

  it('ô bắt buộc chỉ có khoảng trắng tính là thiếu', () => {
    const { du, thieu } = tinhTrangHoSo({ ...HO_SO_DU, ma_nguon: '  ' });
    expect(du).toBe(false);
    expect(thieu).toEqual(['ma_nguon']);
  });

  it('đủ ô nhưng sai định dạng → chưa đủ, ô sai nằm trong thieu', () => {
    const { du, thieu } = tinhTrangHoSo({ ...HO_SO_DU, ma_qhns: '123' });
    expect(du).toBe(false);
    expect(thieu).toEqual(['ma_qhns']);
  });

  it('thiếu MST Hiệu trưởng / Kế toán → chưa đủ, theo thứ tự form', () => {
    const { du, thieu } = tinhTrangHoSo({
      ...HO_SO_DU,
      ht_mst: null,
      kt_mst: '',
    });
    expect(du).toBe(false);
    expect(thieu).toEqual(['ht_mst', 'kt_mst']);
  });

  it('MST sai định dạng (11 số) → chưa đủ', () => {
    const { du, thieu } = tinhTrangHoSo({ ...HO_SO_DU, kt_mst: '01234567890' });
    expect(du).toBe(false);
    expect(thieu).toEqual(['kt_mst']);
  });

  it('tick điểm học trực tiếp, hậu cần trống → thiếu đủ 4 mục hậu cần (theo thứ tự form)', () => {
    const { du, thieu } = tinhTrangHoSo({
      ...HO_SO_DU,
      diem_hoc_truc_tiep: true,
    });
    expect(du).toBe(false);
    expect(thieu).toEqual([
      'dau_moi_csvc',
      'muc_dap_ung_csvc',
      'luu_tru',
      'di_chuyen',
    ]);
  });

  it('tick + đủ hậu cần → đủ; bỏ tick → hậu cần không bắt buộc (giá trị cũ vẫn giữ, không xóa)', () => {
    expect(
      tinhTrangHoSo({ ...HO_SO_DU, ...HAU_CAN_DU, diem_hoc_truc_tiep: true }),
    ).toEqual({ du: true, thieu: [] });
    expect(tinhTrangHoSo({ ...HO_SO_DU, dau_moi_csvc: 'Còn giữ' }).du).toBe(
      true,
    );
    expect(
      chuanHoaHoSo({ dau_moi_csvc: 'Còn giữ', diem_hoc_truc_tiep: false })
        .dau_moi_csvc,
    ).toBe('Còn giữ');
  });

  it('thiếu người nhận / SĐT người nhận sai → chưa đủ; ghi chú trống vẫn đủ', () => {
    expect(
      tinhTrangHoSo({ ...HO_SO_DU, nguoi_nhan: null, sdt_nguoi_nhan: '123' })
        .thieu,
    ).toEqual(['nguoi_nhan', 'sdt_nguoi_nhan']);
    expect(tinhTrangHoSo({ ...HO_SO_DU, ghi_chu_nhan: null }).du).toBe(true);
  });

  it('SĐT người nhận chuẩn hóa như SĐT khác (bỏ dấu cách/chấm) và kiểm 10 số', () => {
    expect(
      chuanHoaHoSo({ sdt_nguoi_nhan: '0900 000.003' }).sdt_nguoi_nhan,
    ).toBe('0900000003');
    expect(kiemTraHoSo({ sdt_nguoi_nhan: '1900000003' }).loi).toEqual({
      sdt_nguoi_nhan: LOI_SDT,
    });
  });

  it('ô hậu cần sai độ dài cũng làm chưa đủ', () => {
    const { du, thieu } = tinhTrangHoSo({
      ...HO_SO_DU,
      luu_tru: 'x'.repeat(2001),
    });
    expect(du).toBe(false);
    expect(thieu).toEqual(['luu_tru']);
  });
});

describe('tinhTrangBanChup (M5)', () => {
  it('bản chụp nộp trước khi có MST (không có khóa ht_mst/kt_mst) vẫn đủ', () => {
    const { ht_mst: _ht, kt_mst: _kt, ...banChupCu } = HO_SO_DU;
    void _ht;
    void _kt;
    expect(tinhTrangBanChup(banChupCu)).toEqual({ du: true, thieu: [] });
    // Hồ sơ hiện tại (đủ khóa) thiếu MST thì vẫn là thiếu.
    expect(tinhTrangHoSo(banChupCu).thieu).toEqual(['ht_mst', 'kt_mst']);
  });

  it('bản chụp mới có khóa MST = null → thiếu', () => {
    expect(tinhTrangBanChup({ ...HO_SO_DU, ht_mst: null })).toEqual({
      du: false,
      thieu: ['ht_mst'],
    });
  });
});

describe('stkChuyenKhoan (U2)', () => {
  it('7 số → HCMUE + QHNS', () => {
    expect(stkChuyenKhoan('1234567')).toBe('HCMUE1234567');
    expect(stkChuyenKhoan(' 0012345 ')).toBe('HCMUE0012345');
  });

  it.each([
    null,
    undefined,
    '',
    '123456',
    '12345678',
    '12a4567',
    'HCMUE1234567',
  ])('không đủ/không hợp lệ → null: %s', (v) => {
    expect(stkChuyenKhoan(v)).toBeNull();
  });

  it('hằng đơn vị tiếp nhận + ngân hàng', () => {
    expect(DON_VI_TIEP_NHAN).toBe(
      'Trường Đại học Sư phạm Thành phố Hồ Chí Minh',
    );
    expect(NGAN_HANG_TIEP_NHAN).toBe(
      'Ngân hàng TMCP Đại Chúng Việt Nam (PVcomBank)',
    );
  });
});

describe('docDauVaoHoSo', () => {
  it('nhận chuỗi / null / thiếu khóa', () => {
    const { duLieu, loi } = docDauVaoHoSo({ ten_truong: 'A', dia_chi: null });
    expect(loi).toEqual({});
    expect(duLieu).toEqual({ ten_truong: 'A', dia_chi: null });
  });

  it('khóa lạ → lỗi theo đúng tên khóa', () => {
    const { loi } = docDauVaoHoSo({ ten_truong: 'A', stk_chuyen_khoan: 'x' });
    expect(loi).toEqual({ stk_chuyen_khoan: LOI_TRUONG_LA });
  });

  it('giá trị không phải chuỗi → lỗi kiểu', () => {
    const { loi } = docDauVaoHoSo({ ma_qhns: 1234567, ten_truong: ['A'] });
    expect(loi).toEqual({ ma_qhns: LOI_KIEU, ten_truong: LOI_KIEU });
  });

  it.each([null, 'chuoi', 5, [1, 2]])('thân không phải đối tượng: %p', (b) => {
    expect(Object.keys(docDauVaoHoSo(b).loi)).toEqual(['body']);
  });

  it('đối tượng rỗng hợp lệ', () => {
    expect(docDauVaoHoSo({})).toEqual({ duLieu: {}, loi: {} });
  });

  it('cờ diem_hoc_truc_tiep: boolean / null nhận; kiểu khác → lỗi', () => {
    expect(docDauVaoHoSo({ diem_hoc_truc_tiep: true })).toEqual({
      duLieu: { diem_hoc_truc_tiep: true },
      loi: {},
    });
    expect(docDauVaoHoSo({ diem_hoc_truc_tiep: null }).loi).toEqual({});
    expect(docDauVaoHoSo({ diem_hoc_truc_tiep: 'co' }).loi).toEqual({
      diem_hoc_truc_tiep: LOI_CO_DIEM_HOC,
    });
    expect(chuanHoaHoSo({ diem_hoc_truc_tiep: null }).diem_hoc_truc_tiep).toBe(
      false,
    );
  });
});

describe('truongThayDoi', () => {
  it('chưa có hồ sơ → mọi ô có giá trị là thay đổi', () => {
    expect(truongThayDoi(null, chuanHoaHoSo({ ten_truong: 'A' }))).toEqual([
      'ten_truong',
    ]);
  });

  it('chưa có hồ sơ + bản toàn null → không thay đổi', () => {
    expect(truongThayDoi(null, chuanHoaHoSo({}))).toEqual([]);
  });

  it('chỉ liệt kê tên trường thay đổi, không giá trị', () => {
    const moi = { ...HO_SO_DU, so_tai_khoan: '9999', kt_sdt: null };
    expect(truongThayDoi(HO_SO_DU, moi)).toEqual(['so_tai_khoan', 'kt_sdt']);
  });

  it('đổi MST → chỉ tên ht_mst/kt_mst (nhật ký không bao giờ có số CCCD)', () => {
    const moi = { ...HO_SO_DU, ht_mst: '012345678902', kt_mst: null };
    const kq = truongThayDoi(HO_SO_DU, moi);
    expect(kq).toEqual(['ht_mst', 'kt_mst']);
    expect(JSON.stringify(kq)).not.toContain('012345678902');
  });

  it('đổi tick điểm học → có diem_hoc_truc_tiep; chưa có hồ sơ + không tick → không đổi', () => {
    expect(
      truongThayDoi(HO_SO_DU, { ...HO_SO_DU, diem_hoc_truc_tiep: true }),
    ).toEqual(['diem_hoc_truc_tiep']);
    expect(truongThayDoi(null, chuanHoaHoSo({}))).toEqual([]);
  });

  it('giống hệt → rỗng', () => {
    expect(truongThayDoi(HO_SO_DU, { ...HO_SO_DU })).toEqual([]);
  });
});
