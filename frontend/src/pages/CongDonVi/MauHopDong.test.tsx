import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { renderTrang } from '@/test/testUtils';
import { datToken } from '@/auth/tokenStore';
import { server } from '@/test/mocks/server';
import { taiFileTuBlob } from '@/lib/taiFile';
import { MauHopDong, tenFileMauHopDong } from './MauHopDong';

// Mẫu hợp đồng NLS: Xem trước (hiển thị chính file .docx server trả) + Tải về. Giá trị đều BỊA.
vi.mock('@/lib/taiFile', () => ({ taiFileTuBlob: vi.fn() }));
const renderAsync = vi.fn(async (_b: Blob, el: HTMLElement) => {
  el.innerHTML = '<p>HỢP ĐỒNG BỒI DƯỠNG – Trường THCS Bịa</p>';
});
vi.mock('docx-preview', () => ({ renderAsync: (...a: [Blob, HTMLElement]) => renderAsync(...a) }));

const URL_MAU = '/cong-don-vi/truong/dot/dot-nls-1/hop-dong/mau-hop-dong';

function traFile() {
  const goi: string[] = [];
  server.use(
    http.get(URL_MAU, ({ request }) => {
      goi.push(new URL(request.url).pathname);
      return new HttpResponse(new Blob(['docx-bia']), {
        headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
      });
    }),
  );
  return goi;
}

beforeEach(() => {
  vi.mocked(taiFileTuBlob).mockClear();
  renderAsync.mockClear();
  datToken('token-gia-lap');
});

describe('tenFileMauHopDong', () => {
  it('bỏ dấu, đ → d, ký tự lạ → gạch nối', () => {
    expect(tenFileMauHopDong('Trường THCS Đông Hòa (cơ sở 2)')).toBe('hop-dong-truong-thcs-dong-hoa-co-so-2.docx');
    expect(tenFileMauHopDong('***')).toBe('hop-dong-truong.docx');
  });
});

describe('MauHopDong', () => {
  it('Tải về: gọi đúng URL, lưu file .docx theo tên gợi ý', async () => {
    const user = userEvent.setup();
    const goi = traFile();
    renderTrang(<MauHopDong url={URL_MAU} tenGoiY="NLS Đợt Bịa" />);
    expect(screen.getByRole('heading', { name: 'Mẫu hợp đồng' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tải về (.docx)' }));
    await waitFor(() => expect(taiFileTuBlob).toHaveBeenCalledTimes(1));
    expect(goi).toEqual([URL_MAU]);
    expect(vi.mocked(taiFileTuBlob).mock.calls[0][1]).toBe('hop-dong-nls-dot-bia.docx');
  });

  it('Xem trước: mở hộp, hiển thị nội dung file; trong hộp có nút Tải về', async () => {
    const user = userEvent.setup();
    traFile();
    renderTrang(<MauHopDong url={URL_MAU} tenGoiY="NLS Đợt Bịa" />);
    await user.click(screen.getByRole('button', { name: 'Xem trước' }));
    const dialog = await screen.findByRole('dialog', { name: 'Xem trước mẫu hợp đồng' });
    expect(await screen.findByText(/HỢP ĐỒNG BỒI DƯỠNG – Trường THCS Bịa/)).toBeInTheDocument();
    expect(renderAsync).toHaveBeenCalledTimes(1);
    expect(dialog).toContainElement(screen.getAllByRole('button', { name: 'Tải về (.docx)' })[1]);
  });

  it('server lỗi (HSG chưa có mẫu) → báo thông điệp server, không hiển thị', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(URL_MAU, () =>
        HttpResponse.json(
          { error: { code: 'NOT_FOUND', message: 'Chưa có mẫu hợp đồng cho chương trình này' } },
          { status: 404 },
        ),
      ),
    );
    renderTrang(<MauHopDong url={URL_MAU} tenGoiY="x" />);
    await user.click(screen.getByRole('button', { name: 'Xem trước' }));
    expect(await screen.findByText('Chưa có mẫu hợp đồng cho chương trình này')).toBeInTheDocument();
    expect(renderAsync).not.toHaveBeenCalled();
  });

  it('trình duyệt không hiển thị được → gợi ý tải về mở bằng Word', async () => {
    const user = userEvent.setup();
    traFile();
    renderAsync.mockRejectedValueOnce(new Error('hỏng'));
    renderTrang(<MauHopDong url={URL_MAU} tenGoiY="x" />);
    await user.click(screen.getByRole('button', { name: 'Xem trước' }));
    expect(await screen.findByText(/Không hiển thị được bản xem trước/)).toBeInTheDocument();
  });
});
