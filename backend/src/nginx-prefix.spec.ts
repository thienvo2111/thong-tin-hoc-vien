import * as fs from 'fs';
import * as path from 'path';

// Nginx trên VPS (scripts/vps/05-install-nginx.sh) chỉ chuyển về backend các
// tiền tố liệt kê sẵn; tiền tố thiếu bị trả index.html (SPA) và API hỏng âm
// thầm trên production — đã xảy ra với /ho-tro (2026-10-06, ADR 0003). Tiền tố
// API cũng KHÔNG được trùng route trang của frontend: thêm nó vào Nginx thì
// F5 trang đó sẽ rơi vào backend. Test này bắt cả 2 lỗi trước khi deploy.
const GOC = path.resolve(__dirname, '../..');

function tienToController(): string[] {
  const ketQua = new Set<string>();
  const duyet = (dir: string) => {
    for (const ten of fs.readdirSync(dir)) {
      const p = path.join(dir, ten);
      if (fs.statSync(p).isDirectory()) duyet(p);
      else if (ten.endsWith('.controller.ts')) {
        const m = fs.readFileSync(p, 'utf8').match(/@Controller\('([^'/]+)/);
        if (m) ketQua.add(m[1]);
      }
    }
  };
  duyet(path.join(GOC, 'backend/src'));
  return [...ketQua].sort();
}

function tienToNginx(): string[] {
  const conf = fs.readFileSync(
    path.join(GOC, 'scripts/vps/05-install-nginx.sh'),
    'utf8',
  );
  const m = conf.match(/location ~ \^\/\(([^)]+)\)/);
  if (!m)
    throw new Error(
      'Không tìm thấy location proxy backend trong 05-install-nginx.sh',
    );
  return m[1].split('|');
}

/** Mọi server block (NLS + tên miền Cổng đơn vị) proxy cùng danh sách tiền tố. */
function moiDanhSachTienToNginx(): string[] {
  const conf = fs.readFileSync(
    path.join(GOC, 'scripts/vps/05-install-nginx.sh'),
    'utf8',
  );
  return [...conf.matchAll(/^\s*location ~ \^\/\(([^)]+)\) \{/gm)].map(
    (m) => m[1],
  );
}

// Cổng đơn vị tạm ở tiền tố đường dẫn (ADR 0015 T7): `location /cdv/ { try_files $uri /cong-don-vi.html; }`.
function tienToCongDonViNginx(): string[] {
  const conf = fs.readFileSync(
    path.join(GOC, 'scripts/vps/05-install-nginx.sh'),
    'utf8',
  );
  return [
    ...conf.matchAll(
      /location \/([\w-]+)\/ \{\s*try_files \\\$uri \/cong-don-vi\.html;/g,
    ),
  ].map((m) => m[1]);
}

function routeTrangFrontend(): string[] {
  const router = fs.readFileSync(
    path.join(GOC, 'frontend/src/router.tsx'),
    'utf8',
  );
  return [...router.matchAll(/path: '\/([^/']+)/g)].map((m) => m[1]);
}

describe('Nginx proxy đủ tiền tố controller backend', () => {
  it('mọi tiền tố @Controller đều có trong location proxy của 05-install-nginx.sh', () => {
    const nginx = new Set(tienToNginx());
    expect(tienToController().filter((p) => !nginx.has(p))).toEqual([]);
  });

  it('block tên miền Cổng đơn vị proxy đúng cùng danh sách tiền tố như block NLS', () => {
    const ds = moiDanhSachTienToNginx();
    expect(ds).toHaveLength(2);
    expect(new Set(ds).size).toBe(1);
  });

  it('không tiền tố API nào trùng route trang frontend (vd. /ho-tro)', () => {
    const trang = new Set(routeTrangFrontend());
    expect(trang.size).toBeGreaterThan(0);
    expect(tienToController().filter((p) => trang.has(p))).toEqual([]);
  });

  // location ~ ^/(...) không neo cuối: /danh-muc-truong cũng khớp "danh-muc" → F5 trang rơi vào backend.
  it('không route trang frontend nào BẮT ĐẦU bằng một tiền tố proxy Nginx (vd. /danh-muc-truong)', () => {
    const nginx = tienToNginx();
    expect(
      routeTrangFrontend().filter((r) => nginx.some((p) => r.startsWith(p))),
    ).toEqual([]);
  });

  // Tiền tố Cổng đơn vị (vd. /cdv) không được bị location proxy API nuốt (vd. /cong-don-vi, /danh-muc…) và
  // ngược lại; cũng không trùng đoạn đầu route trang NLS.
  it('tiền tố Cổng đơn vị theo đường dẫn (cdv) không khớp tiền tố proxy API nào, không trùng route trang', () => {
    const congDonVi = tienToCongDonViNginx();
    expect(congDonVi).toEqual(['cdv']);
    const nginx = tienToNginx();
    expect(
      congDonVi.filter((c) =>
        nginx.some((p) => c.startsWith(p) || p.startsWith(c)),
      ),
    ).toEqual([]);
    const trang = new Set(routeTrangFrontend());
    expect(congDonVi.filter((c) => trang.has(c))).toEqual([]);
  });
});
