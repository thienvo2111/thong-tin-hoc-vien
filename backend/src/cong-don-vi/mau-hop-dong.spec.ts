import {
  dienXml,
  docSo,
  giaTriMauHopDong,
  soTienBangChu,
  soViet,
  tenFileMauHopDong,
  tenTruongTrongCau,
  type DuLieuMauHopDong,
} from './mau-hop-dong';

describe('docSo / soTienBangChu', () => {
  it.each([
    [0, 'không'],
    [5, 'năm'],
    [10, 'mười'],
    [15, 'mười lăm'],
    [21, 'hai mươi mốt'],
    [24, 'hai mươi tư'],
    [25, 'hai mươi lăm'],
    [105, 'một trăm linh năm'],
    [110, 'một trăm mười'],
    [1_000, 'một nghìn'],
    [1_005, 'một nghìn không trăm linh năm'],
    [17_000_000, 'mười bảy triệu'],
    [1_000_050, 'một triệu không trăm năm mươi'],
    [250_500_000, 'hai trăm năm mươi triệu năm trăm nghìn'],
    [1_000_000_000, 'một tỷ'],
    [2_005_000_000, 'hai tỷ không trăm linh năm triệu'],
    [1_000_000_000_000, 'một nghìn tỷ'],
  ])('%d → %s', (n, chu) => {
    expect(docSo(n)).toBe(chu);
  });

  it('âm hoặc lẻ → lỗi', () => {
    expect(() => docSo(-1)).toThrow(RangeError);
    expect(() => docSo(1.5)).toThrow(RangeError);
  });

  it('viết hoa chữ đầu + "đồng chẵn" như mẫu', () => {
    expect(soTienBangChu(17_000_000)).toBe('Mười bảy triệu đồng chẵn');
    expect(soTienBangChu(0)).toBe('Không đồng chẵn');
  });
});

describe('soViet / tenTruongTrongCau / tenFileMauHopDong', () => {
  it('số theo cách ghi Việt Nam', () => {
    expect(soViet(17_000_000)).toBe('17.000.000');
    expect(soViet(16.5)).toBe('16,5');
    expect(soViet(17)).toBe('17');
  });

  it('thêm "Trường " khi tên chưa có (trừ "Trung tâm …"), gộp khoảng trắng', () => {
    expect(tenTruongTrongCau('THCS  Bình Hòa')).toBe('Trường THCS Bình Hòa');
    expect(tenTruongTrongCau('Trường THCS Bình Hòa')).toBe(
      'Trường THCS Bình Hòa',
    );
    expect(tenTruongTrongCau('trường TH A')).toBe('trường TH A');
    expect(tenTruongTrongCau('Trung tâm GDNN và GDTX cụm A')).toBe(
      'Trung tâm GDNN và GDTX cụm A',
    );
  });

  it('tên file ASCII', () => {
    expect(tenFileMauHopDong('Trường THCS Đông Hòa')).toBe(
      'hop-dong-truong-thcs-dong-hoa.docx',
    );
  });
});

const DAY_DU: DuLieuMauHopDong = {
  ten_don_vi: 'THCS Bình Hòa (danh mục)',
  ho_so: {
    ten_truong: 'Trường THCS Bình Hòa',
    nguoi_dai_dien: 'Nguyễn Văn A',
    sdt_dai_dien: '0900000000',
    dia_chi: 'Ấp 1, xã Bình Hòa, An Giang',
    so_tai_khoan: '9527000000',
    ngan_hang: 'Kho bạc Nhà nước khu vực XX',
    chi_nhanh: 'An Giang',
    ma_qhns: '1234567',
    ma_so_thue: '1600000000',
    ma_nguon: '13',
  },
  so_qd: '12/QĐ-THCSBH',
  ngay_qd: '2026-09-27',
  tong_suat: 17,
  don_gia: 1_000_000,
  gia_tri: 17_000_000,
  stk_chuyen_khoan: 'HCMUE1234567',
};

describe('giaTriMauHopDong', () => {
  it('đủ dữ liệu: điền mọi ô', () => {
    expect(giaTriMauHopDong(DAY_DU)).toEqual({
      ten_truong: 'Trường THCS Bình Hòa',
      TEN_TRUONG: 'TRƯỜNG THCS BÌNH HÒA',
      nguoi_dai_dien: 'Nguyễn Văn A',
      nguoi_ky: 'Nguyễn Văn A',
      sdt_dai_dien: '0900000000',
      dia_chi: 'Ấp 1, xã Bình Hòa, An Giang',
      tai_khoan:
        '9527000000 tại Kho bạc Nhà nước khu vực XX - chi nhánh An Giang',
      ma_qhns: '1234567',
      ma_so_thue: '1600000000',
      ma_nguon: '13',
      so_qd: '12/QĐ-THCSBH',
      ngay_qd: '27/09/2026',
      tai_khoan_ben_a: 'HCMUE1234567 tại Ngân hàng PVcomBank',
      so_luong: '17',
      don_gia: '1.000.000',
      gia_tri: '17.000.000',
      bang_chu: 'Mười bảy triệu đồng chẵn',
    });
  });

  it('chưa khai hồ sơ, chưa QĐ, chưa đơn giá: giữ chỗ trống như file gốc', () => {
    const g = giaTriMauHopDong({
      ...DAY_DU,
      ho_so: null,
      so_qd: null,
      ngay_qd: null,
      don_gia: null,
      gia_tri: null,
      stk_chuyen_khoan: null,
    });
    expect(g).toMatchObject({
      ten_truong: 'Trường THCS Bình Hòa (danh mục)',
      nguoi_dai_dien: '…',
      nguoi_ky: '…',
      sdt_dai_dien: '',
      dia_chi: '',
      tai_khoan: '',
      ma_qhns: '…',
      ma_so_thue: '',
      ma_nguon: '12',
      so_qd: '…/QĐ-…',
      ngay_qd: '…',
      tai_khoan_ben_a: 'HCMUE……… tại Ngân hàng PVcomBank',
      so_luong: '17',
      don_gia: '…',
      gia_tri: '…',
      bang_chu: '…',
    });
  });

  it('chi nhánh đã ghi "Chi nhánh …" thì không lặp; không ngân hàng thì chỉ STK', () => {
    const coCn = giaTriMauHopDong({
      ...DAY_DU,
      ho_so: { ...DAY_DU.ho_so, chi_nhanh: 'Chi nhánh An Phú' },
    });
    expect(coCn.tai_khoan).toBe(
      '9527000000 tại Kho bạc Nhà nước khu vực XX - Chi nhánh An Phú',
    );
    const chiStk = giaTriMauHopDong({
      ...DAY_DU,
      ho_so: {
        so_tai_khoan: '9527000000',
        ngan_hang: null,
        kho_bac: null,
        chi_nhanh: null,
      },
    });
    expect(chiStk.tai_khoan).toBe('9527000000');
  });
});

describe('dienXml', () => {
  it('thay ô, thoát ký tự XML', () => {
    expect(
      dienXml('<w:t>{{ten_truong}} – {{gia_tri}}</w:t>', {
        ten_truong: 'Trường A & B <1>',
        gia_tri: '1',
      }),
    ).toBe('<w:t>Trường A &amp; B &lt;1&gt; – 1</w:t>');
  });

  it('ô lạ → lỗi (không lọt "{{…}}" ra file)', () => {
    expect(() => dienXml('{{la}}', {})).toThrow('la');
  });
});
