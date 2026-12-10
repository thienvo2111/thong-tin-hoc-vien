import { createVerify, generateKeyPairSync } from 'crypto';
import {
  GoogleSheetsClient,
  HamFetch,
  PHAM_VI_DOC,
  docKhoaTaiKhoanDichVu,
  taoJwtTaiKhoanDichVu,
} from './google-sheets.client';

// Khóa RSA sinh tại chỗ cho test — không có khóa thật nào trong repo.
const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});
const KHOA = {
  client_email: 'doc-hoa-don@du-an-bia.iam.gserviceaccount.com',
  private_key: privateKey,
};
const giai = (s: string) => JSON.parse(Buffer.from(s, 'base64url').toString());

describe('taoJwtTaiKhoanDichVu', () => {
  it('JWT RS256 đúng claim (chỉ quyền đọc sheet, hạn 1 giờ) và chữ ký kiểm được bằng khóa công khai', () => {
    const jwt = taoJwtTaiKhoanDichVu(KHOA, 1_800_000_000);
    const [dau, than, ky] = jwt.split('.');
    expect(giai(dau)).toEqual({ alg: 'RS256', typ: 'JWT' });
    expect(giai(than)).toEqual({
      iss: KHOA.client_email,
      scope: PHAM_VI_DOC,
      aud: 'https://oauth2.googleapis.com/token',
      iat: 1_800_000_000,
      exp: 1_800_003_600,
    });
    expect(PHAM_VI_DOC).toMatch(/spreadsheets\.readonly$/);
    const ok = createVerify('RSA-SHA256')
      .update(`${dau}.${than}`)
      .verify(publicKey, Buffer.from(ky, 'base64url'));
    expect(ok).toBe(true);
  });
});

describe('docKhoaTaiKhoanDichVu', () => {
  it('lấy client_email + private_key từ file JSON của Google', () => {
    expect(
      docKhoaTaiKhoanDichVu(
        JSON.stringify({ type: 'service_account', ...KHOA, project_id: 'x' }),
      ),
    ).toEqual(KHOA);
  });

  it.each([
    ['không phải JSON', /không phải JSON/],
    [JSON.stringify({ client_email: 'a@b' }), /thiếu client_email/],
    [
      JSON.stringify({ client_email: 'a@b', private_key: 'abc' }),
      /thiếu client_email/,
    ],
  ])('%p → lỗi rõ ràng, không lộ nội dung', (json, loi) => {
    expect(() => docKhoaTaiKhoanDichVu(json)).toThrow(loi);
  });
});

describe('GoogleSheetsClient', () => {
  function gia(
    traLoi: (
      url: string,
      init?: RequestInit,
    ) => { status?: number; body: unknown },
  ) {
    const goi: { url: string; init?: RequestInit }[] = [];
    const f = (async (url: string, init?: RequestInit) => {
      goi.push({ url, init });
      const { status = 200, body } = traLoi(url, init);
      return new Response(
        typeof body === 'string' ? body : JSON.stringify(body),
        { status },
      );
    }) as unknown as HamFetch;
    return { f, goi };
  }
  const laToken = (u: string) =>
    u.startsWith('https://oauth2.googleapis.com/token');

  it('lấy token 1 lần, dùng lại tới gần hết hạn, rồi lấy lại; gọi đúng URL vùng đã mã hóa', async () => {
    let lan = 0;
    const { f, goi } = gia((url) =>
      laToken(url)
        ? { body: { access_token: `tok-${++lan}`, expires_in: 3600 } }
        : { body: { values: [['NgayHoaDon'], ['09/12/2026']] } },
    );
    let now = 1_000_000;
    const c = new GoogleSheetsClient(KHOA, f, () => now);
    expect(await c.docVung('sheet-bia', 'VNPT')).toEqual([
      ['NgayHoaDon'],
      ['09/12/2026'],
    ]);
    await c.docVung('sheet-bia', "'Hóa đơn'!A1:B2");
    expect(goi.filter((g) => laToken(g.url))).toHaveLength(1);
    expect(goi[1].url).toBe(
      'https://sheets.googleapis.com/v4/spreadsheets/sheet-bia/values/VNPT',
    );
    expect(goi[2].url).toContain(encodeURIComponent("'Hóa đơn'!A1:B2"));
    expect((goi[1].init?.headers as Record<string, string>).Authorization).toBe(
      'Bearer tok-1',
    );
    const form = new URLSearchParams(String(goi[0].init?.body));
    expect(form.get('grant_type')).toBe(
      'urn:ietf:params:oauth:grant-type:jwt-bearer',
    );
    expect(form.get('assertion')?.split('.')).toHaveLength(3);

    now += (3600 - 60) * 1000; // tới mốc làm mới (sớm 60 giây)
    await c.docVung('sheet-bia', 'VNPT');
    expect(goi.filter((g) => laToken(g.url))).toHaveLength(2);
    expect(
      (goi.at(-1)?.init?.headers as Record<string, string>).Authorization,
    ).toBe('Bearer tok-2');
  });

  it('vùng không có dữ liệu → []', async () => {
    const { f } = gia((url) =>
      laToken(url)
        ? { body: { access_token: 't', expires_in: 3600 } }
        : { body: { range: 'VNPT!A1:Z1000' } },
    );
    expect(await new GoogleSheetsClient(KHOA, f).docVung('s', 'VNPT')).toEqual(
      [],
    );
  });

  it('Google từ chối token / sheet chưa chia sẻ → lỗi kèm mã + thông điệp của Google', async () => {
    const tuChoiToken = gia(() => ({
      status: 400,
      body: {
        error: 'invalid_grant',
        error_description: 'Invalid JWT Signature.',
      },
    }));
    await expect(
      new GoogleSheetsClient(KHOA, tuChoiToken.f).docVung('s', 'VNPT'),
    ).rejects.toThrow(
      'Không lấy được token Google (400): Invalid JWT Signature.',
    );
    const chuaChiaSe = gia((url) =>
      laToken(url)
        ? { body: { access_token: 't', expires_in: 3600 } }
        : {
            status: 403,
            body: {
              error: {
                code: 403,
                message: 'The caller does not have permission',
              },
            },
          },
    );
    await expect(
      new GoogleSheetsClient(KHOA, chuaChiaSe.f).docVung('s', 'VNPT'),
    ).rejects.toThrow(
      'Google Sheets trả 403: The caller does not have permission',
    );
  });
});
