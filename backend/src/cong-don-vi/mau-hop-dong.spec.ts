import { readFileSync } from 'fs';
import * as path from 'path';
import * as JSZip from 'jszip';
import {
  chonMauHopDong,
  chucVuDaiDien,
  dienXml,
  docSo,
  giaTriMauHopDong,
  soNguoiNuaSuat,
  soTienBangChu,
  soViet,
  capSttHopDong,
  SO_HOP_DONG,
  soHopDong,
  tenFileMauHopDong,
  tenTruongTrongCau,
  type DuLieuMauHopDong,
  type MauHopDong,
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
  so_nguoi: 17,
  tong_suat: 17,
  don_gia: 1_000_000,
  gia_tri: 17_000_000,
  stk_chuyen_khoan: 'HCMUE1234567',
  stt: 5,
};

describe('giaTriMauHopDong', () => {
  it('đủ dữ liệu: điền mọi ô', () => {
    expect(giaTriMauHopDong(DAY_DU)).toEqual({
      ten_truong: 'Trường THCS Bình Hòa',
      TEN_TRUONG: 'TRƯỜNG THCS BÌNH HÒA',
      nguoi_ky: 'Nguyễn Văn A',
      chuc_vu: 'Hiệu trưởng',
      CHUC_VU: 'HIỆU TRƯỞNG',
      sdt_dai_dien: '0900000000',
      dia_chi: 'Ấp 1, xã Bình Hòa, An Giang',
      tai_khoan:
        '9527000000 tại Kho bạc Nhà nước khu vực XX - chi nhánh An Giang',
      ma_qhns: '1234567',
      ma_so_thue: '1600000000',
      ma_nguon: '13',
      stk_ben_a: 'HCMUE1234567',
      stt_hop_dong: '05',
      so_luong: '17',
      don_gia: '1.000.000',
      thanh_tien: '17.000.000',
      so_luong_le: '0',
      don_gia_le: '500.000',
      thanh_tien_le: '0',
      gia_tri: '17.000.000',
      bang_chu: 'Mười bảy triệu đồng chẵn',
    });
  });

  it('chưa khai hồ sơ, chưa đơn giá: giữ chỗ trống như file gốc', () => {
    const g = giaTriMauHopDong({
      ...DAY_DU,
      ho_so: null,
      don_gia: null,
      gia_tri: null,
      stk_chuyen_khoan: null,
      stt: null,
    });
    expect(g).toMatchObject({
      stt_hop_dong: '……',
      ten_truong: 'Trường THCS Bình Hòa (danh mục)',
      nguoi_ky: '…',
      sdt_dai_dien: '',
      dia_chi: '',
      tai_khoan: '',
      ma_qhns: '…',
      ma_so_thue: '',
      ma_nguon: '12',
      stk_ben_a: 'HCMUE………',
      so_luong: '17',
      don_gia: '…',
      thanh_tien: '…',
      don_gia_le: '…',
      thanh_tien_le: '…',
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

describe('soHopDong (số/ngày cho Excel KHTC)', () => {
  it('NLS: 128.xx, ký 12/10, nghiệm thu 07/12', () => {
    expect(soHopDong('nls', 1)).toEqual({
      so_hop_dong: '128.01/HĐ-ĐHSP',
      ngay_ky: '2026-10-12',
      so_nghiem_thu: '128.01/NT-ĐHSP',
      ngay_nghiem_thu: '2026-12-07',
    });
  });

  it('HSG: 127.xx, ký 12/10, nghiệm thu 08/12; stt ≥ 100 giữ nguyên', () => {
    expect(soHopDong('hsg', 12)).toEqual({
      so_hop_dong: '127.12/HĐ-ĐHSP',
      ngay_ky: '2026-10-12',
      so_nghiem_thu: '127.12/NT-ĐHSP',
      ngay_nghiem_thu: '2026-12-08',
    });
    expect(soHopDong('hsg', 123).so_hop_dong).toBe('127.123/HĐ-ĐHSP');
  });

  it('chưa có stt → số null, ngày vẫn có', () => {
    expect(soHopDong('nls', null)).toEqual({
      so_hop_dong: null,
      ngay_ky: '2026-10-12',
      so_nghiem_thu: null,
      ngay_nghiem_thu: '2026-12-07',
    });
  });
});

describe('capSttHopDong (số hợp đồng khóa cố định trong đợt)', () => {
  const td = (id: string, ten: string, stt: number | null = null) => ({
    id,
    ten,
    stt,
  });
  const ds = [
    td('c', 'Trường THCS Đông Hòa'),
    td('a', 'Trung tâm GDNN và GDTX cụm A'),
    td('b', 'Trường THCS Bình Hòa'),
    td('e', 'Trường THCS An Hòa'),
    td('d', 'Trường THCS An Hòa'),
  ];

  it('lần cấp đầu: từ 1 theo tên tiếng Việt ("Trung tâm" trước "Trường" vì u < ư; Đ sau D), trùng tên theo id', () => {
    expect([...capSttHopDong(ds)]).toEqual([
      ['a', 1],
      ['d', 2],
      ['e', 3],
      ['b', 4],
      ['c', 5],
    ]);
  });

  it('đã có số: giữ nguyên (không trả lại); trường thêm sau nối tiếp số lớn nhất, không đẩy số ai', () => {
    const moi = capSttHopDong([
      td('x', 'Trường THCS Z', 1),
      td('y', 'Trường THCS Y', 2),
      td('a', 'Trường THCS A (thêm sau)'),
    ]);
    expect([...moi]).toEqual([['a', 3]]);
  });

  it('không lấp chỗ trống; tất cả đã có số hoặc đợt rỗng → không cấp gì', () => {
    expect([
      ...capSttHopDong([td('x', 'X', 1), td('y', 'Y', 3), td('z', 'Z')]),
    ]).toEqual([['z', 4]]);
    expect(capSttHopDong([td('x', 'X', 1)]).size).toBe(0);
    expect(capSttHopDong([]).size).toBe(0);
  });

  it('ô stt_hop_dong: 2 chữ số, ≥ 100 giữ nguyên', () => {
    const o = (stt: number) =>
      giaTriMauHopDong({ ...DAY_DU, stt }).stt_hop_dong;
    expect(o(1)).toBe('01');
    expect(o(12)).toBe('12');
    expect(o(123)).toBe('123');
  });
});

describe('chonMauHopDong / soNguoiNuaSuat / chucVuDaiDien', () => {
  const chon = (
    chuong_trinh: 'nls' | 'hsg',
    so_nguoi: number,
    tong_suat: number,
  ) => chonMauHopDong({ chuong_trinh, so_nguoi, tong_suat });

  it('số người 0,5 suất suy từ số người và tổng suất', () => {
    expect(soNguoiNuaSuat(10, 10)).toBe(0);
    expect(soNguoiNuaSuat(10, 9.5)).toBe(1);
    expect(soNguoiNuaSuat(10, 9)).toBe(2);
    expect(soNguoiNuaSuat(0, 0)).toBe(0);
  });

  it('NLS: 1 mẫu cho mọi giá trị và số suất', () => {
    expect(chon('nls', 34, 34)).toBe('nls');
    expect(chon('nls', 120, 120)).toBe('nls');
    expect(chon('nls', 0, 0)).toBe('nls');
  });

  it('HSG: có người 0,5 suất → mẫu "le" (kể cả tổng suất chẵn); không có → mẫu thường', () => {
    expect(chon('hsg', 10, 10)).toBe('hsg');
    expect(chon('hsg', 0, 0)).toBe('hsg');
    expect(chon('hsg', 10, 9.5)).toBe('hsg-le');
    expect(chon('hsg', 12, 11)).toBe('hsg-le');
    expect(chon('hsg', 3, 2.5)).toBe('hsg-le');
  });

  it('chức vụ Bên B: Trung tâm → Giám đốc, Trường → Hiệu trưởng', () => {
    expect(chucVuDaiDien('Trung tâm GDNN và GDTX cụm A')).toBe('Giám đốc');
    expect(chucVuDaiDien('trung tâm GDTX B')).toBe('Giám đốc');
    expect(chucVuDaiDien('Trường THCS Bình Hòa')).toBe('Hiệu trưởng');
    expect(chucVuDaiDien('Trường Trung tâm X')).toBe('Hiệu trưởng');
    const tt = giaTriMauHopDong({
      ...DAY_DU,
      ho_so: { ...DAY_DU.ho_so, ten_truong: 'Trung tâm GDNN và GDTX cụm A' },
    });
    expect(tt).toMatchObject({ chuc_vu: 'Giám đốc', CHUC_VU: 'GIÁM ĐỐC' });
    const chuaKhai = giaTriMauHopDong({ ...DAY_DU, ho_so: null });
    expect(chuaKhai.chuc_vu).toBe('Hiệu trưởng');
  });

  it('mẫu "le": dòng 1 = người 1 suất × đơn giá, dòng 2 = người 0,5 suất × nửa đơn giá, cộng đúng giá trị', () => {
    const g = giaTriMauHopDong(
      {
        ...DAY_DU,
        so_nguoi: 14,
        tong_suat: 13,
        don_gia: 3_000_000,
        gia_tri: 39_000_000,
      },
      true,
    );
    expect(g).toMatchObject({
      so_luong: '12',
      don_gia: '3.000.000',
      thanh_tien: '36.000.000',
      so_luong_le: '2',
      don_gia_le: '1.500.000',
      thanh_tien_le: '3.000.000',
      gia_tri: '39.000.000',
      bang_chu: 'Ba mươi chín triệu đồng chẵn',
    });
  });

  it('mẫu thường: dòng 1 = tổng suất, thành tiền = giá trị', () => {
    const g = giaTriMauHopDong({
      ...DAY_DU,
      so_nguoi: 60,
      tong_suat: 60,
      don_gia: 1_000_000,
      gia_tri: 60_000_000,
    });
    expect(g.so_luong).toBe('60');
    expect(g.thanh_tien).toBe('60.000.000');
    expect(g.gia_tri).toBe('60.000.000');
  });
});

describe('3 file mẫu trong backend/templates', () => {
  const MAU: MauHopDong[] = ['nls', 'hsg', 'hsg-le'];
  const khoaBiet = new Set(Object.keys(giaTriMauHopDong(DAY_DU)));
  const docXml = async (mau: MauHopDong) => {
    const buf = readFileSync(
      path.resolve(__dirname, '../../templates', `hop-dong-${mau}.docx`),
    );
    const zip = await JSZip.loadAsync(buf);
    return zip.file('word/document.xml')!.async('string');
  };
  const chu = (xml: string) => xml.replace(/<[^>]+>/g, '');

  it.each(MAU)('%s: chỉ dùng ô đã biết, không sót dữ liệu mẫu', async (mau) => {
    const xml = await docXml(mau);
    const o = [...xml.matchAll(/\{\{([A-Za-z_]+)\}\}/g)].map((m) => m[1]);
    expect(o.length).toBeGreaterThan(0);
    for (const k of o) expect(khoaBiet).toContain(k);
    const t = chu(xml);
    for (const sot of [
      'Gò Quao',
      'Lữ Bình Phục',
      '1017631',
      '34.000.000',
      '[',
      'xxx',
    ])
      expect(t).not.toContain(sot);
  });

  it.each([
    ['nls', '128', 'NT', '07'],
    ['hsg', '127', 'NT', '08'],
    ['hsg-le', '127', 'NT', '08'],
  ] as const)(
    '%s: số HĐ/nghiệm thu in sẵn gốc %s, ngày ký 12/10, nghiệm thu %s ngày %s/12',
    async (mau, goc, nt, ngayNt) => {
      const t = chu(await docXml(mau));
      expect(t).toContain(`Số: ${goc}.{{stt_hop_dong}}/HĐ-ĐHSP`);
      expect(t).toContain(`Số: ${goc}.{{stt_hop_dong}}/${nt}-ĐHSP`);
      expect(t).toContain(
        `hợp đồng số ${goc}.{{stt_hop_dong}}/${nt}-ĐHSP ngày ${ngayNt} tháng 12 năm 2026`,
      );
      expect(t).toContain(
        `Hợp đồng số ${goc}.{{stt_hop_dong}}/HĐ-ĐHSP ký ngày 12 tháng 10 năm 2026`,
      );
    },
  );

  // Excel KHTC lấy số/ngày từ SO_HOP_DONG — phải khớp chữ in sẵn trong mẫu Word, lệch là test đỏ.
  it.each([
    ['nls', 'nls'],
    ['hsg', 'hsg'],
    ['hsg-le', 'hsg'],
  ] as const)(
    '%s: SO_HOP_DONG.%s khớp số gốc + ngày trong mẫu',
    async (mau, ct) => {
      const t = chu(await docXml(mau));
      const c = SO_HOP_DONG[ct];
      const [, thKy, ngKy] = c.ngay_ky.split('-').map(Number);
      const [, thNt, ngNt] = c.ngay_nghiem_thu.split('-').map(Number);
      const hai = (n: number) => String(n).padStart(2, '0');
      expect(t).toContain(
        `Hợp đồng số ${c.goc}.{{stt_hop_dong}}/HĐ-ĐHSP ký ngày ${hai(ngKy)} tháng ${thKy} năm 2026`,
      );
      expect(t).toContain(
        `hợp đồng số ${c.goc}.{{stt_hop_dong}}/NT-ĐHSP ngày ${hai(ngNt)} tháng ${thNt} năm 2026`,
      );
    },
  );

  it.each(MAU)(
    '%s: Bộ luật Dân sự QH13, không căn cứ QĐ, có Mẫu 08a, chức vụ Bên B theo ô',
    async (mau) => {
      const t = chu(await docXml(mau));
      expect(t).toContain(
        'Căn cứ Bộ luật Dân sự số 91/2015/QH13 ngày 24/11/2015 của Quốc hội;',
      );
      expect(t).not.toContain('QH11');
      expect(t).not.toContain('chỉ định');
      // Căn cứ QĐ 2585 (giao dự toán điều chỉnh) ngay sau CV 6766, đúng 1 lần.
      const i6766 = t.indexOf('Căn cứ Công văn số 6766/SGDĐT-TCCB');
      const i2585 = t.indexOf(
        'Căn cứ Quyết định số 2585/SGDĐT-TCCB ngày 25/9/2026',
      );
      expect(i6766).toBeGreaterThan(-1);
      expect(i2585).toBeGreaterThan(i6766);
      expect(t.slice(i6766, i2585)).toMatch(
        /^Căn cứ Công văn số 6766[^]*?học sinh giỏi;$/,
      );
      expect(t.split('2585/SGDĐT-TCCB')).toHaveLength(2);
      expect(t).toContain('Mẫu số 08a');
      expect(t).toContain(
        '{{stk_ben_a}} tại Ngân hàng TMCP Đại Chúng Việt Nam;',
      );
      expect(t).toContain('280 An Dương Vương, phường Chợ Quán');
      expect(t.match(/\{\{chuc_vu\}\}/g)).toHaveLength(2);
      expect(t.match(/\{\{CHUC_VU\}\}/g)).toHaveLength(3);
      expect(t).not.toMatch(/GIÁM ĐỐC|Giám đốc/);
    },
  );

  // KHTC 2026-12-09: ô "Nội dung" trong bảng kinh phí KHÔNG ghi tên trường (ảnh hưởng xuất hóa đơn); tên trường chỉ
  // ở ô "BÊN B" và dòng "Hạng mục". 3 bảng: Hợp đồng, Biên bản nghiệm thu – thanh lý, Mẫu 08a.
  it.each([
    ['nls', 3],
    ['hsg', 3],
    ['hsg-le', 6],
  ] as const)(
    '%s: %d ô "Nội dung" bảng kinh phí không kèm tên trường',
    async (mau, soO) => {
      const xml = await docXml(mau);
      const o = (xml.match(/<w:tc>[^]*?<\/w:tc>/g) ?? [])
        .map(chu)
        .filter((x) => x.startsWith('Bồi dưỡng'));
      expect(o).toHaveLength(soO);
      for (const x of o) expect(x).not.toMatch(/\{\{ten_truong\}\}|\bcủa\s*$/);
      const t = chu(xml);
      expect(t.match(/\{\{TEN_TRUONG\}\}/g)).toHaveLength(2);
      expect(t.match(/Hạng mục: [^]*?\{\{ten_truong\}\}/g)).toHaveLength(2);
    },
  );

  it.each(MAU)(
    '%s: bảng kinh phí có dòng 40 tiết chỉ ở mẫu "le"',
    async (mau) => {
      const xml = await docXml(mau);
      expect(xml.includes('{{so_luong_le}}')).toBe(mau.endsWith('-le'));
    },
  );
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
