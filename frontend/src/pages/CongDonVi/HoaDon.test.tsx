import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { renderTrang } from '@/test/testUtils';
import { datToken } from '@/auth/tokenStore';
import { server } from '@/test/mocks/server';
import type { HoaDonCuaTruong, KiemTraHoaDon } from '@/api/hoaDon';
import { CHUA_CO_HOA_DON, CHUA_DOC_DUOC, HoaDonTruong, KiemTraHoaDonQuanTri } from './HoaDon';

// Hóa đơn từ Google Sheet KHTC: thẻ của trường + thẻ kiểm tra của Quản trị. Mọi giá trị đều BỊA.
const URL_TRUONG = '/cong-don-vi/truong/hoa-don';
const URL_KT = '/cong-don-vi/hoa-don/kiem-tra';
const LINK = 'https://drive.google.com/file/d/bia-1/view';
const LINK_THAT = 'https://bia-tt78.vnpt-invoice.com.vn/Email/EmailInvoiceView?token=bia';

const traTruong = (body: HoaDonCuaTruong) => server.use(http.get(URL_TRUONG, () => HttpResponse.json(body)));

beforeEach(() => datToken('token-gia-lap'));

describe('HoaDonTruong (trường)', () => {
  it('máy chủ chưa cấu hình (bat false) → không hiện thẻ', async () => {
    let daGoi = false;
    server.use(
      http.get(URL_TRUONG, () => {
        daGoi = true;
        return HttpResponse.json({ bat: false, cap_nhat_luc: null, hoa_don: [] });
      }),
    );
    renderTrang(<HoaDonTruong />);
    await waitFor(() => expect(daGoi).toBe(true));
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole('region', { name: 'Hóa đơn' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Hóa đơn' })).not.toBeInTheDocument();
  });

  it('có hóa đơn: ngày, nội dung, số lượng × đơn giá, tổng, nút Xem hóa đơn nháp mở link Drive ở tab mới', async () => {
    traTruong({
      bat: true,
      cap_nhat_luc: '2026-12-10T02:30:00Z',
      hoa_don: [
        {
          so_hop_dong: '128.01/HĐ-ĐHSP',
          fkey: 'FK-1',
          ngay: '2026-12-09',
          san_pham: 'Bồi dưỡng phát triển năng lực số',
          so_luong: 38,
          don_gia: 1_000_000,
          tong_cong: 38_000_000,
          link_nhap: LINK,
          link_that: null,
        },
        {
          so_hop_dong: '127.01/HĐ-ĐHSP',
          fkey: 'FK-2',
          ngay: '2026-12-01',
          san_pham: 'Bồi dưỡng bổ sung',
          so_luong: null,
          don_gia: null,
          tong_cong: 5_000_000,
          link_nhap: null,
          link_that: null,
        },
      ],
    });
    renderTrang(<HoaDonTruong />);
    const hd1 = await screen.findByRole('article', { name: 'Hóa đơn ngày 09/12/2026' });
    const the = screen.getByRole('region', { name: 'Hóa đơn' });
    expect(within(hd1).getByText('Bồi dưỡng phát triển năng lực số')).toBeInTheDocument();
    expect(within(hd1).getByText(/38 học viên ×/)).toBeInTheDocument();
    expect(within(hd1).getByText(/38\.000\.000/)).toBeInTheDocument();
    const nut = within(hd1).getByRole('link', { name: /^Xem hóa đơn nháp/ });
    expect(nut).toHaveAttribute('href', LINK);
    expect(within(hd1).getByText(/chưa phải hóa đơn chính thức/)).toBeInTheDocument();
    expect(nut).toHaveAttribute('target', '_blank');
    expect(nut).toHaveAttribute('rel', 'noopener noreferrer');
    const hd2 = within(the).getByRole('article', { name: 'Hóa đơn ngày 01/12/2026' });
    expect(within(hd2).queryByRole('link')).not.toBeInTheDocument();
    expect(within(hd2).getByText('Chưa có file hóa đơn')).toBeInTheDocument();
    expect(within(the).getByText(/Cập nhật lúc 10\/12\/2026 09:30/)).toBeInTheDocument();
  });

  it('nhiều hóa đơn: gom theo hợp đồng, đánh số + tổng khi hợp đồng có ≥ 2; có bản chính thức thì không đưa bản nháp', async () => {
    const hd = (p: Partial<HoaDonCuaTruong['hoa_don'][number]>) => ({
      so_hop_dong: '128.45/HĐ-ĐHSP',
      fkey: 'FK',
      ngay: '2026-12-11',
      san_pham: 'Bồi dưỡng bịa',
      so_luong: 90,
      don_gia: 1_000_000,
      tong_cong: 90_000_000,
      link_nhap: null,
      link_that: LINK_THAT,
      ...p,
    });
    traTruong({
      bat: true,
      cap_nhat_luc: '2026-12-17T02:30:00Z',
      hoa_don: [
        hd({ so_hop_dong: '127.35/HĐ-ĐHSP', so_luong: 8.5, don_gia: 3_000_000, tong_cong: 25_500_000 }),
        hd({ link_nhap: LINK }),
        // Trùng fkey vẫn phải hiện đủ.
        hd({ ngay: '2026-12-16', so_luong: 8, tong_cong: 8_000_000 }),
      ],
    });
    renderTrang(<HoaDonTruong />);
    const nls = await screen.findByRole('group', { name: 'Hợp đồng số 128.45/HĐ-ĐHSP' });
    expect(within(nls).getByText(/2 hóa đơn – tổng 98\.000\.000 đ/)).toBeInTheDocument();
    expect(
      within(nls)
        .getAllByRole('article')
        .map((a) => a.getAttribute('aria-label')),
    ).toEqual(['Hóa đơn 1 ngày 11/12/2026', 'Hóa đơn 2 ngày 16/12/2026']);
    const links = within(nls).getAllByRole('link');
    expect(links.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Xem hóa đơn', LINK_THAT],
      ['Xem hóa đơn', LINK_THAT],
    ]);
    const hsg = screen.getByRole('group', { name: 'Hợp đồng số 127.35/HĐ-ĐHSP' });
    expect(within(hsg).getByRole('article', { name: 'Hóa đơn ngày 11/12/2026' })).toBeInTheDocument();
    expect(within(hsg).getByText(/8,5 học viên/)).toBeInTheDocument();
    expect(within(hsg).queryByText(/hóa đơn – tổng/)).not.toBeInTheDocument();
  });

  it('chưa có hóa đơn → thông báo chờ KHTC', async () => {
    traTruong({ bat: true, cap_nhat_luc: '2026-12-10T02:30:00Z', hoa_don: [] });
    renderTrang(<HoaDonTruong />);
    expect(await screen.findByText(CHUA_CO_HOA_DON)).toBeInTheDocument();
  });

  it('máy chủ chưa đọc được sheet (503) → báo thử lại, bấm Thử lại gọi lại', async () => {
    let lan = 0;
    server.use(
      http.get(URL_TRUONG, () => {
        lan++;
        return HttpResponse.json(
          { error: { code: 'HOA_DON_CHUA_DOC_DUOC', message: 'Chưa đọc được bảng hóa đơn, vui lòng thử lại sau.' } },
          { status: 503 },
        );
      }),
    );
    renderTrang(<HoaDonTruong />);
    expect(await screen.findByText(CHUA_DOC_DUOC)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    await waitFor(() => expect(lan).toBe(2));
  });
});

const KT: KiemTraHoaDon = {
  bat: true,
  cap_nhat_luc: '2026-12-10T02:30:00Z',
  loi: null,
  cot_thieu: [],
  tong_dong: 12,
  so_khop: 10,
  so_chinh_thuc: 9,
  nhieu_hoa_don: [
    { so_hop_dong: '128.45/HĐ-ĐHSP', ten_khach_hang: 'Trường Bịa Bốn', so_hoa_don: 2, tong_cong: 98_000_000 },
  ],
  khong_khop: [
    {
      dong: 5,
      ten_khach_hang: 'Trường Bịa Năm',
      so_hop_dong: '128.99/HĐ-ĐHSP',
      ly_do: 'Không có trường mã TR-AG-999 trên cổng',
    },
    { dong: 9, ten_khach_hang: '', so_hop_dong: null, ly_do: 'Cột Extra1 không đúng dạng' },
  ],
  thieu_link: [{ dong: 3, ten_khach_hang: 'Trường Bịa Ba', so_hop_dong: '128.03/HĐ-ĐHSP', ly_do: 'Chưa có link' }],
};

describe('KiemTraHoaDonQuanTri', () => {
  it('chưa cấu hình → nói rõ trường chưa thấy thẻ, không có nút đọc lại', async () => {
    renderTrang(<KiemTraHoaDonQuanTri />);
    expect(await screen.findByText(/Máy chủ chưa cấu hình đọc sheet hóa đơn/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đọc lại sheet' })).not.toBeInTheDocument();
  });

  it('số khớp, dòng lệch kèm số dòng sheet + lý do, dòng thiếu file', async () => {
    server.use(http.get(URL_KT, () => HttpResponse.json(KT)));
    renderTrang(<KiemTraHoaDonQuanTri />);
    expect(await screen.findByText('10/12 hóa đơn khớp trường')).toBeInTheDocument();
    const lech = screen.getByRole('list', { name: 'Chưa hiện cho trường (cần sửa sheet)' });
    expect(
      within(lech)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      'Dòng 5 – Trường Bịa Năm: Không có trường mã TR-AG-999 trên cổng',
      'Dòng 9 – không tên: Cột Extra1 không đúng dạng',
    ]);
    expect(
      within(screen.getByRole('list', { name: 'Đã hiện nhưng chưa có file hóa đơn' })).getByText(/Dòng 3/),
    ).toBeInTheDocument();
    expect(screen.getByText('9/10 có hóa đơn chính thức')).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Hợp đồng có nhiều hóa đơn' })).getByRole('listitem'),
    ).toHaveTextContent('128.45/HĐ-ĐHSP – Trường Bịa Bốn: 2 hóa đơn, tổng 98.000.000 đ');
  });

  it('Đọc lại sheet → gọi ?lam_moi=true và hiện lỗi Google nếu có', async () => {
    const goi: string[] = [];
    server.use(
      http.get(URL_KT, ({ request }) => {
        const u = new URL(request.url);
        goi.push(u.search);
        return HttpResponse.json(
          u.searchParams.get('lam_moi') === 'true'
            ? {
                ...KT,
                loi: 'Google Sheets trả 403: The caller does not have permission',
                tong_dong: 0,
                so_khop: 0,
                khong_khop: [],
                thieu_link: [],
              }
            : KT,
        );
      }),
    );
    renderTrang(<KiemTraHoaDonQuanTri />);
    await userEvent.click(await screen.findByRole('button', { name: 'Đọc lại sheet' }));
    expect(await screen.findByText('Google Sheets trả 403: The caller does not have permission')).toBeInTheDocument();
    expect(goi).toEqual(['', '?lam_moi=true']);
    expect(screen.queryByText(/hóa đơn khớp trường/)).not.toBeInTheDocument();
  });

  it('sheet thiếu cột → báo tên cột', async () => {
    server.use(
      http.get(URL_KT, () =>
        HttpResponse.json({ ...KT, cot_thieu: ['Extra1'], tong_dong: 0, so_khop: 0, khong_khop: [], thieu_link: [] }),
      ),
    );
    renderTrang(<KiemTraHoaDonQuanTri />);
    expect(await screen.findByText(/Không thấy cột: Extra1/)).toBeInTheDocument();
  });
});
