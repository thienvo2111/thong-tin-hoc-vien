import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { createTestApp } from './utils/test-app';
import {
  prisma,
  taoDonViTest,
  taoNguoiDungTest,
  uniqueSuffix,
  xoaDonViTest,
  xoaNguoiDungTest,
} from './utils/test-data';
import {
  NGUON_HOA_DON,
  NguonHoaDon,
} from '../src/cong-don-vi/hoa-don/hoa-don.service';

// Hóa đơn đọc từ Google Sheet của Phòng KHTC — e2e thay nguồn Google bằng bảng giả (không gọi mạng).
// Trường chỉ thấy dòng khớp số hợp đồng (Extra1, mẫu KHTC) + QHNS của mình; Quản trị thấy dòng lệch kèm lý do.
// Mọi tên, mã, QHNS, link đều BỊA.
describe('Hóa đơn từ Google Sheet - Cổng đơn vị (e2e)', () => {
  let app: INestApplication;
  let fixture: Awaited<ReturnType<typeof taoDonViTest>>;
  type NguoiDungTest = Awaited<ReturnType<typeof taoNguoiDungTest>>;
  const nguoiDung: NguoiDungTest[] = [];
  type VaiTro = 'quanTri' | 'truongA' | 'truongB' | 'truongC' | 'so';
  const token = {} as Record<VaiTro, string>;
  const suf = uniqueSuffix();
  const MAT_KHAU = 'MatKhau123';
  const donViIds: string[] = [];
  const ma = { A: `HD-${suf}-A`, B: `HD-${suf}-B`, C: `HD-${suf}-C` };
  const QHNS = { A: '9100001', B: '9100002' };
  // Số thứ tự hợp đồng lớn + ngẫu nhiên để không trùng dữ liệu dev (số HĐ = 128.<stt>/HĐ-ĐHSP, đợt NLS).
  const sttGoc = 9000 + Math.floor(Math.random() * 900) * 10;
  const STT = { A: sttGoc + 1, B: sttGoc + 2, C: sttGoc + 3, LA: sttGoc + 9 };
  const soHd = (k: keyof typeof STT) => `128.${STT[k]}/HĐ-ĐHSP`;
  const dotIds: string[] = [];
  const link = (id: string) =>
    `https://drive.google.com/file/d/${id}/view?usp=drivesdk`;
  const TIEU_DE = [
    'FKEY',
    'NgayHoaDon',
    'TenKhachHang',
    'MaDVQHNSach',
    'SanPham',
    'SoLuong',
    'DonGia',
    'TongCong',
    'Fkey',
    'Extra1',
    'Link hóa đơn NHÁP',
    'Hóa đơn thật',
  ];
  const linkThat = (id: string) =>
    `https://bia-tt78.vnpt-invoice.com.vn/Email/EmailInvoiceView?token=${id}`;
  const hang = (
    ten: string,
    ngay: string,
    qhns: string,
    extra1: string,
    soLuong: number,
    linkNhap: string,
    that = '',
  ) => [
    `FK-${ten}`,
    ngay,
    ten,
    qhns,
    'Bồi dưỡng phát triển năng lực số cho cán bộ quản lý, giáo viên, nhân viên',
    String(soLuong),
    '1000000',
    String(soLuong * 1_000_000),
    `FK-${ten}`,
    extra1,
    linkNhap,
    that,
  ];
  // Dòng 2–7 trên sheet.
  const BANG = () => [
    TIEU_DE,
    hang(
      'A cũ',
      '01/12/2026',
      QHNS.A,
      `${soHd('A')}-HCMUE${QHNS.A}`,
      10,
      link('a1'),
    ),
    hang(
      'A mới',
      '09/12/2026',
      QHNS.A,
      `${soHd('A')}-HCMUE${QHNS.A}`,
      38,
      'javascript:alert(1)',
    ),
    hang(
      'A lệch QHNS',
      '09/12/2026',
      '9199999',
      `${soHd('A')}-HCMUE9199999`,
      5,
      link('a3'),
    ),
    hang(
      'B',
      '09/12/2026',
      QHNS.B,
      `${soHd('B')}-HCMUE${QHNS.B}`,
      58,
      link('b1'),
      linkThat('b1'),
    ),
    // Dạng cũ (mã trường) — không còn đọc.
    hang(
      'Không số',
      '09/12/2026',
      '9100009',
      `${ma.C}-HCMUE9100009`,
      1,
      link('x'),
    ),
    hang(
      'Số lạ',
      '09/12/2026',
      '9100008',
      `${soHd('LA')}-HCMUE9100008`,
      1,
      link('y'),
    ),
  ];
  const nguon = {
    bang: BANG() as unknown[][],
    loi: null as Error | null,
    soLanDoc: 0,
    async doc() {
      this.soLanDoc++;
      if (this.loi) throw this.loi;
      return this.bang;
    },
  };
  const CACHE_CU = process.env.HOA_DON_CACHE_GIAY;

  const http = (a = app) => request(a.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const URL_TRUONG = '/cong-don-vi/truong/hoa-don';
  const URL_KT = '/cong-don-vi/hoa-don/kiem-tra';

  async function taoTaiKhoan(
    vaiTro: VaiTro,
    vai_tro: 'quan_tri' | 'truong' | 'so_gddt',
    don_vi_id: string,
  ) {
    const u = await taoNguoiDungTest({
      vai_tro,
      don_vi_id,
      mat_khau: MAT_KHAU,
    });
    nguoiDung.push(u);
    const res = await http()
      .post('/auth/dang-nhap')
      .send({ ten_dang_nhap: u.ten_dang_nhap, mat_khau: MAT_KHAU })
      .expect(200);
    token[vaiTro] = res.body.token as string;
  }

  async function taoDonVi(
    ten: string,
    loai: 'so_gddt' | 'truong',
    cha: string | null,
    maDv: string,
  ) {
    const dv = await prisma.don_vi_cong_tac.create({
      data: {
        ma_don_vi: maDv,
        ten_don_vi: ten,
        loai_don_vi: loai,
        dia_ban_id: fixture.diaDanhXa.id,
        don_vi_cha_id: cha,
        trang_thai: 'active',
      },
    });
    donViIds.push(dv.id);
    return dv.id;
  }

  beforeAll(async () => {
    // Bộ đệm 0 giây: mỗi request đọc lại nguồn (để thử đổi bảng / lỗi giữa chừng).
    process.env.HOA_DON_CACHE_GIAY = '0';
    app = await createTestApp({
      raiseThrottlerLimit: true,
      thayProvider: [{ token: NGUON_HOA_DON, value: nguon }],
    });
    fixture = await taoDonViTest('hoadon');
    const so = await taoDonVi(
      `Sở hóa đơn ${suf}`,
      'so_gddt',
      null,
      `HD-${suf}-SO`,
    );
    const a = await taoDonVi(`Trường A Hóa Đơn Bịa ${suf}`, 'truong', so, ma.A);
    const b = await taoDonVi(`Trường B Hóa Đơn Bịa ${suf}`, 'truong', so, ma.B);
    const c = await taoDonVi(`Trường C Hóa Đơn Bịa ${suf}`, 'truong', so, ma.C);
    // A khai QHNS; B chưa có hồ sơ (chưa khai QHNS) → khớp theo số HĐ + QHNS nội bộ dòng.
    await prisma.ho_so_don_vi.create({
      data: { don_vi_id: a, ma_qhns: QHNS.A },
    });
    const dot = await prisma.dot_trien_khai.create({
      data: {
        chuong_trinh: 'nls',
        ten: `Đợt hóa đơn ${suf}`,
        han_nop: new Date('2026-12-31T16:59:59Z'),
        so_gddt_id: so,
      },
    });
    dotIds.push(dot.id);
    for (const [don_vi_id, stt_hop_dong] of [
      [a, STT.A],
      [b, STT.B],
      [c, STT.C],
    ] as const) {
      await prisma.hop_dong_boi_duong.create({
        data: { dot_trien_khai_id: dot.id, don_vi_id, stt_hop_dong },
      });
    }
    await taoTaiKhoan('quanTri', 'quan_tri', fixture.donVi.id);
    await taoTaiKhoan('truongA', 'truong', a);
    await taoTaiKhoan('truongB', 'truong', b);
    await taoTaiKhoan('truongC', 'truong', c);
    await taoTaiKhoan('so', 'so_gddt', so);
  });

  afterAll(async () => {
    if (CACHE_CU === undefined) delete process.env.HOA_DON_CACHE_GIAY;
    else process.env.HOA_DON_CACHE_GIAY = CACHE_CU;
    // Chỉ xóa đúng dòng file này tạo (mảng rỗng thì bỏ qua).
    if (dotIds.length > 0) {
      await prisma.hop_dong_boi_duong.deleteMany({
        where: { dot_trien_khai_id: { in: dotIds } },
      });
      await prisma.dot_trien_khai.deleteMany({ where: { id: { in: dotIds } } });
    }
    for (const id of donViIds) {
      await prisma.ho_so_don_vi.deleteMany({ where: { don_vi_id: id } });
    }
    for (const u of nguoiDung) {
      if (u?.nguoiDung.id) await xoaNguoiDungTest(u.nguoiDung.id);
    }
    for (const id of [...donViIds].reverse()) {
      await prisma.don_vi_cong_tac.deleteMany({ where: { id } });
    }
    if (fixture) {
      await xoaDonViTest(
        [fixture.donVi.id],
        [fixture.diaDanhXa.id, fixture.diaDanhTinh.id],
      );
    }
    await prisma.$disconnect();
    await app.close();
  });

  beforeEach(() => {
    nguon.bang = BANG();
    nguon.loi = null;
  });

  describe('Phân quyền', () => {
    it('401 khi không có token', async () => {
      await http().get(URL_TRUONG).expect(401);
      await http().get(URL_KT).expect(401);
    });

    it('chỉ trường xem hóa đơn trường; chỉ Quản trị kiểm tra', async () => {
      await http().get(URL_TRUONG).set(auth(token.quanTri)).expect(403);
      await http().get(URL_TRUONG).set(auth(token.so)).expect(403);
      await http().get(URL_KT).set(auth(token.truongA)).expect(403);
      await http().get(URL_KT).set(auth(token.so)).expect(403);
    });
  });

  describe('GET hóa đơn của trường', () => {
    it('1 hợp đồng 2 hóa đơn: A thấy đủ cả 2 (lập trước đứng trước), dòng lệch QHNS ẩn, link lạ bỏ', async () => {
      const res = await http()
        .get(URL_TRUONG)
        .set(auth(token.truongA))
        .expect(200);
      expect(res.body.bat).toBe(true);
      expect(Date.parse(res.body.cap_nhat_luc)).not.toBeNaN();
      expect(res.body.hoa_don).toEqual([
        expect.objectContaining({
          so_hop_dong: soHd('A'),
          fkey: 'FK-A cũ',
          ngay: '2026-12-01',
          link_nhap: link('a1'),
          link_that: null,
        }),
        {
          so_hop_dong: soHd('A'),
          fkey: 'FK-A mới',
          ngay: '2026-12-09',
          san_pham:
            'Bồi dưỡng phát triển năng lực số cho cán bộ quản lý, giáo viên, nhân viên',
          so_luong: 38,
          don_gia: 1_000_000,
          tong_cong: 38_000_000,
          link_nhap: null,
          link_that: null,
        },
      ]);
      const chu = JSON.stringify(res.body);
      expect(chu).not.toContain('A lệch QHNS');
      expect(chu).not.toContain('FK-B');
      expect(chu).not.toContain('javascript');
    });

    it('B (hồ sơ chưa khai QHNS) thấy hóa đơn của B; C không có dòng nào → rỗng', async () => {
      const b = await http()
        .get(URL_TRUONG)
        .set(auth(token.truongB))
        .expect(200);
      expect(b.body.hoa_don).toEqual([
        expect.objectContaining({
          fkey: 'FK-B',
          tong_cong: 58_000_000,
          link_nhap: link('b1'),
          link_that: linkThat('b1'),
        }),
      ]);
      const c = await http()
        .get(URL_TRUONG)
        .set(auth(token.truongC))
        .expect(200);
      expect(c.body).toMatchObject({ bat: true, hoa_don: [] });
    });

    it('KHTC sửa sheet → lần đọc sau thấy ngay (bộ đệm 0 giây)', async () => {
      nguon.bang = [
        ...BANG(),
        hang(
          'C',
          '10/12/2026',
          '9100003',
          `${soHd('C')}-HCMUE9100003`,
          7,
          link('c1'),
        ),
      ];
      const c = await http()
        .get(URL_TRUONG)
        .set(auth(token.truongC))
        .expect(200);
      expect(c.body.hoa_don).toEqual([
        expect.objectContaining({ fkey: 'FK-C', so_luong: 7 }),
      ]);
    });

    it('Google lỗi mà đã có bản đọc trước → trường vẫn thấy bản cũ (200), không lộ lỗi', async () => {
      await http().get(URL_TRUONG).set(auth(token.truongA)).expect(200);
      nguon.loi = new Error(
        'Google Sheets trả 403: The caller does not have permission',
      );
      const res = await http()
        .get(URL_TRUONG)
        .set(auth(token.truongA))
        .expect(200);
      expect(res.body.hoa_don).toHaveLength(2);
      expect(JSON.stringify(res.body)).not.toContain('permission');
    });

    it('sheet đổi tên cột Extra1 → trường không thấy gì (không đoán cột)', async () => {
      nguon.bang = BANG().map((h, i) =>
        i === 0 ? h.map((t) => (t === 'Extra1' ? 'Ma truong' : t)) : h,
      );
      const res = await http()
        .get(URL_TRUONG)
        .set(auth(token.truongA))
        .expect(200);
      expect(res.body.hoa_don).toEqual([]);
    });
  });

  describe('GET kiểm tra (Quản trị)', () => {
    it('tổng dòng, số khớp, dòng lệch kèm số dòng sheet + lý do, dòng thiếu link', async () => {
      const res = await http()
        .get(`${URL_KT}?lam_moi=true`)
        .set(auth(token.quanTri))
        .expect(200);
      expect(res.body).toMatchObject({
        bat: true,
        loi: null,
        cot_thieu: [],
        tong_dong: 6,
        so_khop: 3,
        so_chinh_thuc: 1,
        nhieu_hoa_don: [
          {
            so_hop_dong: soHd('A'),
            ten_khach_hang: 'A cũ',
            so_hoa_don: 2,
            tong_cong: 48_000_000,
          },
        ],
      });
      expect(res.body.khong_khop).toEqual([
        {
          dong: 4,
          ten_khach_hang: 'A lệch QHNS',
          so_hop_dong: soHd('A'),
          ly_do: expect.stringMatching(/QHNS 9199999 khác hồ sơ đơn vị/),
        },
        {
          dong: 6,
          ten_khach_hang: 'Không số',
          so_hop_dong: null,
          ly_do: expect.stringMatching(/Extra1 không đúng dạng/),
        },
        {
          dong: 7,
          ten_khach_hang: 'Số lạ',
          so_hop_dong: soHd('LA'),
          ly_do: `Không có hợp đồng số ${soHd('LA')} trên cổng`,
        },
      ]);
      expect(res.body.thieu_link).toEqual([
        expect.objectContaining({ dong: 3, ten_khach_hang: 'A mới' }),
      ]);
    });

    it('làm mới khi Google lỗi → trả lỗi trong `loi` (200) để Quản trị biết, không ném', async () => {
      nguon.loi = new Error(
        'Google Sheets trả 403: The caller does not have permission',
      );
      const res = await http()
        .get(`${URL_KT}?lam_moi=1`)
        .set(auth(token.quanTri))
        .expect(200);
      expect(res.body).toMatchObject({
        bat: true,
        loi: 'Google Sheets trả 403: The caller does not have permission',
        tong_dong: 0,
      });
    });

    it('thiếu cột bắt buộc → báo tên cột', async () => {
      nguon.bang = BANG().map((h, i) =>
        i === 0 ? h.map((t) => (t === 'Extra1' ? 'Ma truong' : t)) : h,
      );
      const res = await http()
        .get(`${URL_KT}?lam_moi=true`)
        .set(auth(token.quanTri))
        .expect(200);
      expect(res.body).toMatchObject({
        cot_thieu: ['Extra1'],
        tong_dong: 0,
        so_khop: 0,
      });
    });
  });

  describe('Máy chủ khác cấu hình', () => {
    it('chưa cấu hình (không có nguồn) → bat false, không lỗi', async () => {
      const tat = await createTestApp({
        raiseThrottlerLimit: true,
        thayProvider: [{ token: NGUON_HOA_DON, value: null }],
      });
      try {
        const t = await http(tat)
          .get(URL_TRUONG)
          .set(auth(token.truongA))
          .expect(200);
        expect(t.body).toEqual({ bat: false, cap_nhat_luc: null, hoa_don: [] });
        const q = await http(tat)
          .get(URL_KT)
          .set(auth(token.quanTri))
          .expect(200);
        expect(q.body).toMatchObject({ bat: false, loi: null, tong_dong: 0 });
      } finally {
        await tat.close();
      }
    });

    it('Google lỗi ngay lần đầu (chưa có bản cũ) → trường nhận 503 HOA_DON_CHUA_DOC_DUOC', async () => {
      const loi: NguonHoaDon = {
        doc: () =>
          Promise.reject(
            new Error('Không lấy được token Google (400): invalid_grant'),
          ),
      };
      const app2 = await createTestApp({
        raiseThrottlerLimit: true,
        thayProvider: [{ token: NGUON_HOA_DON, value: loi }],
      });
      try {
        const res = await http(app2)
          .get(URL_TRUONG)
          .set(auth(token.truongA))
          .expect(503);
        expect(res.body.error).toEqual({
          code: 'HOA_DON_CHUA_DOC_DUOC',
          message: 'Chưa đọc được bảng hóa đơn, vui lòng thử lại sau.',
        });
        expect(JSON.stringify(res.body)).not.toContain('invalid_grant');
      } finally {
        await app2.close();
      }
    });
  });
});
