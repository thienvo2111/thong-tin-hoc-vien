// Đọc giá trị 1 vùng Google Sheet bằng tài khoản dịch vụ (service account) — không thư viện ngoài: ký JWT RS256
// bằng node:crypto, đổi lấy access token (OAuth 2.0 JWT bearer), gọi Sheets API v4 values.get. Chỉ quyền đọc.
import { createSign } from 'crypto';

export const PHAM_VI_DOC =
  'https://www.googleapis.com/auth/spreadsheets.readonly';
const URL_TOKEN = 'https://oauth2.googleapis.com/token';
const URL_SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';
const HET_HAN_GIAY = 3600;
/** Làm mới token sớm hơn hạn chừng này giây. */
const DU_TRU_GIAY = 60;
const CHO_TOI_DA_MS = 10_000;

/** Nội dung file khóa JSON tải từ Google Cloud (chỉ dùng 2 khóa). */
export interface KhoaTaiKhoanDichVu {
  client_email: string;
  private_key: string;
}

export type HamFetch = typeof fetch;

const b64url = (s: string | Buffer) => Buffer.from(s).toString('base64url');

/** JWT assertion (RS256) cho luồng JWT bearer của Google. nowGiay: thời điểm hiện tại (giây). */
export function taoJwtTaiKhoanDichVu(
  khoa: KhoaTaiKhoanDichVu,
  nowGiay: number,
): string {
  const dau = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const than = b64url(
    JSON.stringify({
      iss: khoa.client_email,
      scope: PHAM_VI_DOC,
      aud: URL_TOKEN,
      iat: nowGiay,
      exp: nowGiay + HET_HAN_GIAY,
    }),
  );
  const ky = createSign('RSA-SHA256')
    .update(`${dau}.${than}`)
    .sign(khoa.private_key);
  return `${dau}.${than}.${b64url(ky)}`;
}

/** Đọc + kiểm tra file khóa JSON; sai dạng → lỗi rõ ràng (không lộ nội dung khóa). */
export function docKhoaTaiKhoanDichVu(json: string): KhoaTaiKhoanDichVu {
  let v: unknown;
  try {
    v = JSON.parse(json);
  } catch {
    throw new Error('File khóa tài khoản dịch vụ không phải JSON hợp lệ');
  }
  const k = v as Partial<KhoaTaiKhoanDichVu>;
  if (
    typeof k.client_email !== 'string' ||
    typeof k.private_key !== 'string' ||
    !k.private_key.includes('PRIVATE KEY')
  ) {
    throw new Error(
      'File khóa tài khoản dịch vụ thiếu client_email / private_key',
    );
  }
  return { client_email: k.client_email, private_key: k.private_key };
}

export class GoogleSheetsClient {
  private token: { giaTri: string; hetLucMs: number } | null = null;

  constructor(
    private readonly khoa: KhoaTaiKhoanDichVu,
    private readonly fetchFn: HamFetch = fetch,
    private readonly bayGio: () => number = Date.now,
  ) {}

  /** Giá trị (đã định dạng như hiển thị) của vùng A1, vd "VNPT" hoặc "VNPT!A1:AT500". */
  async docVung(sheetId: string, vung: string): Promise<string[][]> {
    const url = `${URL_SHEETS}/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(vung)}`;
    const res = await this.fetchFn(url, {
      headers: { Authorization: `Bearer ${await this.layToken()}` },
      signal: AbortSignal.timeout(CHO_TOI_DA_MS),
    });
    if (!res.ok) {
      throw new Error(`Google Sheets trả ${res.status}: ${await doanLoi(res)}`);
    }
    const body = (await res.json()) as { values?: string[][] };
    return body.values ?? [];
  }

  private async layToken(): Promise<string> {
    const now = this.bayGio();
    if (this.token && now < this.token.hetLucMs) return this.token.giaTri;
    const res = await this.fetchFn(URL_TOKEN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: taoJwtTaiKhoanDichVu(this.khoa, Math.floor(now / 1000)),
      }).toString(),
      signal: AbortSignal.timeout(CHO_TOI_DA_MS),
    });
    if (!res.ok) {
      throw new Error(
        `Không lấy được token Google (${res.status}): ${await doanLoi(res)}`,
      );
    }
    const body = (await res.json()) as {
      access_token: string;
      expires_in?: number;
    };
    const giay = (body.expires_in ?? HET_HAN_GIAY) - DU_TRU_GIAY;
    this.token = { giaTri: body.access_token, hetLucMs: now + giay * 1000 };
    return body.access_token;
  }
}

/** Thông điệp lỗi ngắn từ phản hồi Google (tối đa 200 ký tự). */
async function doanLoi(res: Response): Promise<string> {
  const chu = await res.text().catch(() => '');
  try {
    const j = JSON.parse(chu) as {
      error?: { message?: string } | string;
      error_description?: string;
    };
    const m =
      typeof j.error === 'object'
        ? j.error?.message
        : (j.error_description ?? j.error);
    if (m) return String(m).slice(0, 200);
  } catch {
    /* không phải JSON */
  }
  return chu.slice(0, 200);
}
