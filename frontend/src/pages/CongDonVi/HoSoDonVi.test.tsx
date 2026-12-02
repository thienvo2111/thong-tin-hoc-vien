import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { renderVoiRouter } from '@/test/testUtils';
import { datToken } from '@/auth/tokenStore';
import { db } from '@/test/mocks/db';
import { server } from '@/test/mocks/server';
import { DON_VI_MAU, dbHoSoDonVi, hoSoMau } from '@/test/mocks/hoSoDonVi';
import { routesCongDonVi } from '@/router';

// Issue #63 / ADR 0015 M4, U1, U2, X4, O4: Hồ sơ đơn vị — form của trường, badge trang chủ, màn Quản trị.
// router.tsx tạo createBrowserRouter ngay khi import — thay bằng hàm rỗng để test chỉ dùng mảng route.
vi.mock('react-router-dom', async (goc) => ({
  ...(await goc<typeof import('react-router-dom')>()),
  createBrowserRouter: vi.fn(),
}));

beforeEach(() => vi.stubEnv('VITE_CONG_DON_VI_HOSTNAME', window.location.hostname));
afterEach(() => vi.unstubAllEnvs());

const URL_HS = '/cong-don-vi/ho-so-don-vi';
type User = ReturnType<typeof userEvent.setup>;

function dangNhap(vaiTro: string) {
  db.nguoiDung.vai_tro = vaiTro;
  datToken('token-gia-lap');
}

const moTrang = (duongDan: string) => renderVoiRouter(routesCongDonVi, { initialEntries: [duongDan] });

/** Ghi lại mọi request tới API hồ sơ đơn vị (method + body). */
function ngheApiHoSo() {
  const daGoi: { method: string; url: string; body?: Record<string, unknown> }[] = [];
  const nghe = async ({ request }: { request: Request }) => {
    if (!new URL(request.url).pathname.startsWith(URL_HS)) return;
    const body = request.method === 'PUT' ? await request.clone().json() : undefined;
    daGoi.push({ method: request.method, url: request.url, body });
  };
  server.events.on('request:start', nghe);
  return { daGoi, go: () => server.events.removeListener('request:start', nghe) };
}

// Ô chọn (Mantine Select) gắn cùng nhãn cho input và listbox → chỉ lấy ô nhập.
const o = (nhan: RegExp) => {
  const oNhap = screen.getAllByLabelText(nhan).filter((el) => el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
  expect(oNhap).toHaveLength(1);
  return oNhap[0] as HTMLInputElement;
};
const hopChuyenKhoan = () => screen.getByRole('region', { name: 'Thông tin chuyển khoản' });

/** Mở form; trả nút "Lưu hồ sơ" khi đang SỬA (chưa khai). Đã có hồ sơ → chế độ XEM (trả null), dùng suaHoSo(). */
async function moForm() {
  dangNhap('truong');
  moTrang('/ho-so-don-vi');
  await screen.findByRole('status', { name: 'Tình trạng hồ sơ' });
  return screen.queryByRole('button', { name: 'Lưu hồ sơ' }) as HTMLElement;
}

/** Task 6: XEM → bấm "Sửa hồ sơ"; trả nút "Lưu hồ sơ". */
async function suaHoSo(user: User) {
  await user.click(screen.getByRole('button', { name: 'Sửa hồ sơ' }));
  return screen.getByRole('button', { name: 'Lưu hồ sơ' });
}

const ALERT_DA_LUU = /^Đã lưu hồ sơ đơn vị lúc \d{2}:\d{2} \d{2}\/\d{2}\/\d{4}$/;

async function go(user: User, nhan: RegExp, giaTri: string) {
  await user.clear(o(nhan));
  if (giaTri) await user.type(o(nhan), giaTri);
}

describe('Form Hồ sơ đơn vị của trường (/ho-so-don-vi)', () => {
  it('đang tải → 5 nhóm, ô bắt buộc có *, tên trường điền sẵn từ danh mục khi chưa khai', async () => {
    dangNhap('truong');
    moTrang('/ho-so-don-vi');
    expect(await screen.findByLabelText('Đang tải')).toBeInTheDocument();
    await screen.findByRole('button', { name: 'Lưu hồ sơ' });
    for (const ten of [
      'Thông tin đơn vị',
      'Thông tin thanh toán',
      'Hiệu trưởng và kế toán (nhận kinh phí hỗ trợ)',
      'Thông tin Thầy/Cô phụ trách nhận bản giấy hợp đồng hoặc tài liệu học tập khi Trường ĐHSP TP.HCM gửi xuống Trường',
      'Trường ĐHSP TP.HCM nhờ Trường cung cấp một số thông tin về việc tổ chức lớp học trực tiếp (chỉ chọn nếu Trường có tổ chức học trực tiếp)',
    ]) {
      expect(screen.getByRole('heading', { name: ten })).toBeInTheDocument();
    }
    expect(o(/^Tên trường/)).toHaveValue(DON_VI_MAU.ten);
    expect(screen.getByText('Ghi đúng tên để đi kho bạc')).toBeInTheDocument();
    // Dấu * ở ô bắt buộc (cả nhóm người nhận, trừ ghi chú); hậu cần ẩn khi chưa chọn điểm học trực tiếp.
    expect(o(/^Tên trường \*$/)).toBeInTheDocument();
    expect(o(/^Người nhận \*$/)).toBeInTheDocument();
    expect(o(/^SĐT người nhận \*$/)).toHaveAttribute('inputmode', 'numeric');
    expect(o(/^Địa chỉ nhận \*$/).tagName).toBe('TEXTAREA');
    expect(o(/^Ghi chú$/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Trường là điểm học trực tiếp' })).not.toBeChecked();
    expect(screen.queryByLabelText(/^Lưu trú gần trường/)).not.toBeInTheDocument();
    expect(o(/^Mã QHNS/)).toHaveAttribute('inputmode', 'numeric');
    expect(o(/^SĐT Kế toán/)).toHaveAttribute('inputmode', 'numeric');
    // MST cá nhân (số CCCD): bắt buộc, bàn phím số, tối đa 12 ký tự.
    for (const nhan of [/^MST Hiệu trưởng \(số CCCD\) \*$/, /^MST Kế toán \(số CCCD\) \*$/]) {
      expect(o(nhan)).toHaveAttribute('inputmode', 'numeric');
      expect(o(nhan)).toHaveAttribute('maxlength', '12');
    }
    // STK dùng bàn phím thường để gõ được dấu chấm (STK Kho bạc) trên iPhone.
    for (const nhan of [/^Số tài khoản/, /^STK Hiệu trưởng/, /^STK Kế toán/])
      expect(o(nhan)).not.toHaveAttribute('inputmode');
    const tinhTrang = screen.getByRole('status', { name: 'Tình trạng hồ sơ' });
    expect(within(tinhTrang).getByText('Chưa khai')).toBeInTheDocument();
  });

  it('hồ sơ đã khai → điền đúng giá trị, tình trạng "Đủ thông tin", hiện STK chuyển khoản', async () => {
    dbHoSoDonVi.cuaTruong = hoSoMau({ ten_truong: 'Tên Trường Đã Khai' });
    await moForm();
    expect(o(/^Tên trường/)).toHaveValue('Tên Trường Đã Khai');
    expect(o(/^Mã QHNS/)).toHaveValue('1234567');
    expect(
      within(screen.getByRole('status', { name: 'Tình trạng hồ sơ' })).getByText('Đủ thông tin'),
    ).toBeInTheDocument();
    expect(within(hopChuyenKhoan()).getByText('HCMUE1234567')).toBeInTheDocument();
  });

  it('ô QHNS: chưa đủ 7 số → nhắc nhập đủ; đủ 7 số → STK HCMUE+QHNS, PVcomBank, đơn vị tiếp nhận; sửa → đổi/ẩn ngay', async () => {
    const user = userEvent.setup();
    await moForm();
    expect(within(hopChuyenKhoan()).getByText('Nhập đủ 7 số mã QHNS để xem số tài khoản')).toBeInTheDocument();

    await go(user, /^Mã QHNS/, '123456');
    expect(within(hopChuyenKhoan()).getByText('Nhập đủ 7 số mã QHNS để xem số tài khoản')).toBeInTheDocument();
    expect(within(hopChuyenKhoan()).queryByText(/^HCMUE/)).not.toBeInTheDocument();

    await user.type(o(/^Mã QHNS/), '7');
    const hop = hopChuyenKhoan();
    expect(within(hop).getByText('HCMUE1234567')).toBeInTheDocument();
    expect(within(hop).getByText('Ngân hàng: Ngân hàng TMCP Đại Chúng Việt Nam (PVcomBank)')).toBeInTheDocument();
    expect(
      within(hop).getByText('Mã ngân hàng hiển thị trên Kho bạc: 01360002 - NHTMCP Đại chúng Việt Nam HSC'),
    ).toBeInTheDocument();
    expect(within(hop).getByText('Chủ tài khoản: Trường Đại học Sư phạm Thành phố Hồ Chí Minh')).toBeInTheDocument();
    expect(within(hop).getByText('Kiểm tra kỹ: sai mã QHNS là chuyển nhầm tài khoản')).toBeInTheDocument();

    await user.type(o(/^Mã QHNS/), '{Backspace}');
    expect(within(hopChuyenKhoan()).queryByText('HCMUE1234567')).not.toBeInTheDocument();
    expect(within(hopChuyenKhoan()).getByText('Nhập đủ 7 số mã QHNS để xem số tài khoản')).toBeInTheDocument();

    await go(user, /^Mã QHNS/, '7654321');
    expect(within(hopChuyenKhoan()).getByText('HCMUE7654321')).toBeInTheDocument();

    await go(user, /^Mã QHNS/, '76543210');
    expect(within(hopChuyenKhoan()).queryByText(/^HCMUE/)).not.toBeInTheDocument();
  });

  it('sai định dạng MST / QHNS / SĐT / email → báo dưới đúng ô, KHÔNG gửi lên server', async () => {
    const { daGoi, go: thoi } = ngheApiHoSo();
    try {
      const user = userEvent.setup();
      const nut = await moForm();
      await go(user, /^Mã số thuế/, '0123456789-01');
      await go(user, /^Mã QHNS/, '123456');
      await go(user, /^SĐT người đại diện/, '1900000001');
      await go(user, /^SĐT Kế toán/, '090000002');
      await go(user, /^Email nhận hóa đơn/, 'khong-phai-email');
      await user.click(nut);

      expect(await screen.findByText('Mã số thuế gồm 10 số, hoặc dạng 0123456789-001')).toBeInTheDocument();
      expect(screen.getByText('Mã QHNS gồm đúng 7 chữ số')).toBeInTheDocument();
      expect(screen.getAllByText('SĐT gồm 10 số, bắt đầu bằng 0')).toHaveLength(2);
      expect(screen.getByText('Email không hợp lệ')).toBeInTheDocument();
      expect(o(/^Mã QHNS/)).toHaveAttribute('aria-invalid', 'true');
      expect(o(/^Email nhận hóa đơn/)).toHaveAttribute('aria-invalid', 'true');
      expect(o(/^Địa chỉ \*$/)).not.toHaveAttribute('aria-invalid', 'true');
      expect(daGoi.filter((r) => r.method === 'PUT')).toEqual([]);
    } finally {
      thoi();
    }
  });

  it('nháp thiếu ô bắt buộc vẫn lưu: PUT gửi null cho ô trống, SĐT bỏ dấu cách; hiện "Còn thiếu N mục" + tên mục', async () => {
    const { daGoi, go: thoi } = ngheApiHoSo();
    try {
      const user = userEvent.setup();
      const nut = await moForm();
      await go(user, /^Địa chỉ \*$/, '  Ấp Bịa, xã Thử  ');
      await go(user, /^SĐT người đại diện/, '0900 000 001');
      await user.click(nut);

      expect(await screen.findByText(ALERT_DA_LUU)).toBeInTheDocument();
      const put = daGoi.find((r) => r.method === 'PUT');
      expect(put?.body).toMatchObject({
        ten_truong: DON_VI_MAU.ten,
        dia_chi: 'Ấp Bịa, xã Thử',
        sdt_dai_dien: '0900000001',
        ma_so_thue: null,
        ma_qhns: null,
        luu_tru: null,
      });
      expect(Object.keys(put?.body ?? {})).toHaveLength(31);
      expect(put?.body?.diem_hoc_truc_tiep).toBe(false);

      const tinhTrang = screen.getByRole('status', { name: 'Tình trạng hồ sơ' });
      expect(within(tinhTrang).getByText('Còn thiếu 22 mục')).toBeInTheDocument();
      expect(
        within(tinhTrang).getByText(/Còn thiếu: Mã số thuế, Người đại diện trên hợp đồng, Email nhận hóa đơn/),
      ).toBeInTheDocument();
      expect(within(tinhTrang).queryByText(/Tên trường,/)).not.toBeInTheDocument();
      // Form giữ giá trị đã chuẩn hóa từ server.
      expect(o(/^SĐT người đại diện/)).toHaveValue('0900000001');
    } finally {
      thoi();
    }
  });

  it('đủ mọi ô → "Đủ thông tin"', async () => {
    dbHoSoDonVi.cuaTruong = hoSoMau({ ma_nguon: null });
    const user = userEvent.setup();
    await moForm();
    const nut = await suaHoSo(user);
    expect(
      within(screen.getByRole('status', { name: 'Tình trạng hồ sơ' })).getByText('Còn thiếu 1 mục'),
    ).toBeInTheDocument();
    await go(user, /^Mã nguồn/, '13');
    await user.click(nut);
    expect(
      await within(screen.getByRole('status', { name: 'Tình trạng hồ sơ' })).findByText('Đủ thông tin'),
    ).toBeInTheDocument();
    expect(dbHoSoDonVi.cuaTruong?.ma_nguon).toBe('13');
  });

  it('server trả 400 VALIDATION_ERROR fields → lỗi hiện dưới đúng ô', async () => {
    server.use(
      http.put(URL_HS, () =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Hồ sơ đơn vị chưa hợp lệ',
              fields: [
                { field: 'so_tai_khoan', message: 'STK bị từ chối (bịa)' },
                { field: 'kt_ho_ten', message: 'Họ tên kế toán bị từ chối (bịa)' },
              ],
            },
          },
          { status: 400 },
        ),
      ),
    );
    const user = userEvent.setup();
    await user.click(await moForm());
    expect(await screen.findByText('STK bị từ chối (bịa)')).toBeInTheDocument();
    expect(o(/^Số tài khoản/)).toHaveAttribute('aria-invalid', 'true');
    expect(o(/^Họ tên Kế toán/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Họ tên kế toán bị từ chối (bịa)')).toBeInTheDocument();
    expect(o(/^Ngân hàng \*$/)).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Hồ sơ đơn vị chưa hợp lệ')).toBeInTheDocument();
    // Task 6: lỗi → vẫn SỬA, không báo đã lưu.
    expect(screen.getByRole('button', { name: 'Lưu hồ sơ' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sửa hồ sơ' })).not.toBeInTheDocument();
    expect(screen.queryByText(ALERT_DA_LUU)).not.toBeInTheDocument();
    expect(o(/^Số tài khoản/)).not.toHaveAttribute('readonly');
  });

  it('lỗi tải → thông báo + "Thử lại" tải lại thành công', async () => {
    let hong = true;
    server.use(
      http.get(URL_HS, () =>
        hong
          ? HttpResponse.json({ error: { code: 'INTERNAL', message: 'Lỗi máy chủ bịa' } }, { status: 500 })
          : undefined,
      ),
    );
    dangNhap('truong');
    moTrang('/ho-so-don-vi');
    expect(await screen.findByText('Không tải được hồ sơ đơn vị')).toBeInTheDocument();
    expect(screen.getByText('Lỗi máy chủ bịa')).toBeInTheDocument();
    hong = false;
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByRole('button', { name: 'Lưu hồ sơ' })).toBeInTheDocument();
  });

  it.each(['so_gddt', 'phong_vhxh', 'quan_tri'])('vai trò %s → trang 404, không gọi API hồ sơ', async (vaiTro) => {
    const { daGoi, go: thoi } = ngheApiHoSo();
    try {
      dangNhap(vaiTro);
      moTrang('/ho-so-don-vi');
      expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
      await waitFor(() => expect(daGoi).toEqual([]));
    } finally {
      thoi();
    }
  });

  it('menu của trường có "Hồ sơ đơn vị" sau Trang chủ', async () => {
    await moForm();
    const menu = screen.getByRole('navigation', { name: 'Menu Cổng đơn vị' });
    expect(
      within(menu)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Trang chủ', 'Hồ sơ đơn vị', 'Hướng dẫn']);
  });
});

const VCB = 'Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)';
const AGRI = 'Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam (Agribank)';
const LOI_STK = 'Số tài khoản chỉ gồm chữ số (có thể có dấu chấm, gạch nối), từ 6 đến 25 chữ số';

/** Mở ô chọn ngân hàng, (xóa rồi) gõ từ khóa, bấm mục cần chọn. Lấy input trước khi mở để không lẫn với listbox. */
async function chonNganHang(user: User, nhan: RegExp, tuKhoa: string, muc: string) {
  const input = o(nhan);
  await user.click(input);
  if (tuKhoa) {
    await user.clear(input);
    await user.type(input, tuKhoa);
  }
  await user.click(await screen.findByRole('option', { name: muc }));
}

async function luuVaLayPut(user: User, nut: HTMLElement, daGoi: ReturnType<typeof ngheApiHoSo>['daGoi']) {
  await user.click(nut);
  await screen.findByText(ALERT_DA_LUU);
  return daGoi.find((r) => r.method === 'PUT')?.body;
}

describe('Hồ sơ đơn vị — điểm học trực tiếp + hậu cần', () => {
  const HAU_CAN = [/^Đầu mối CSVC\/kỹ thuật/, /^Mức đáp ứng CSVC/, /^Lưu trú gần trường/, /^Di chuyển từ TP\.HCM/];

  it('chọn → hiện 4 ô hậu cần có * + gợi ý; còn trống → "Còn thiếu" tính cả hậu cần; PUT gửi diem_hoc_truc_tiep', async () => {
    const { daGoi, go: thoi } = ngheApiHoSo();
    try {
      dbHoSoDonVi.cuaTruong = hoSoMau();
      const user = userEvent.setup();
      await moForm();
      const tick = screen.getByRole('checkbox', { name: 'Trường là điểm học trực tiếp' });
      // XEM: ô đánh dấu không đổi được.
      expect(tick).toBeDisabled();
      const nut = await suaHoSo(user);
      await user.click(screen.getByRole('checkbox', { name: 'Trường là điểm học trực tiếp' }));
      // Dấu * (bắt buộc) nằm trong nhãn khi đã chọn điểm học trực tiếp.
      for (const nhan of HAU_CAN) expect(o(new RegExp(`${nhan.source}.* \\*$`))).toBeInTheDocument();
      expect(screen.getByText('Nhờ Trường giới thiệu điểm lưu trú gần Trường gồm tên, SĐT')).toBeInTheDocument();
      expect(
        screen.getByText('Nhờ Trường giới thiệu phương tiện di chuyển đến Trường gồm tên, SĐT'),
      ).toBeInTheDocument();
      expect(screen.getByText(/^Nhờ Trường cung cấp thông tin mức đáp ứng cơ sở vật chất/)).toBeInTheDocument();
      await go(user, /^Lưu trú gần trường/, 'Nhà khách Bịa 0900000004');
      await user.click(nut);
      expect(await screen.findByText(ALERT_DA_LUU)).toBeInTheDocument();
      expect(daGoi.find((r) => r.method === 'PUT')?.body).toMatchObject({
        diem_hoc_truc_tiep: true,
        luu_tru: 'Nhà khách Bịa 0900000004',
      });
      const tinhTrang = screen.getByRole('status', { name: 'Tình trạng hồ sơ' });
      expect(within(tinhTrang).getByText('Còn thiếu 3 mục')).toBeInTheDocument();
    } finally {
      thoi();
    }
  });

  it('bỏ chọn → ẩn hậu cần, không bắt buộc ("Đủ thông tin"), giá trị đã khai vẫn gửi lại (không xóa)', async () => {
    const { daGoi, go: thoi } = ngheApiHoSo();
    try {
      dbHoSoDonVi.cuaTruong = hoSoMau({ diem_hoc_truc_tiep: true, luu_tru: 'Nhà khách Bịa 0900000004' });
      const user = userEvent.setup();
      await moForm();
      expect(screen.getByRole('checkbox', { name: 'Trường là điểm học trực tiếp' })).toBeChecked();
      expect(o(/^Lưu trú gần trường/)).toHaveValue('Nhà khách Bịa 0900000004');
      const nut = await suaHoSo(user);
      await user.click(screen.getByRole('checkbox', { name: 'Trường là điểm học trực tiếp' }));
      expect(screen.queryByLabelText(/^Lưu trú gần trường/)).not.toBeInTheDocument();
      await user.click(nut);
      expect(await screen.findByText(ALERT_DA_LUU)).toBeInTheDocument();
      expect(daGoi.find((r) => r.method === 'PUT')?.body).toMatchObject({
        diem_hoc_truc_tiep: false,
        luu_tru: 'Nhà khách Bịa 0900000004',
      });
      expect(
        within(screen.getByRole('status', { name: 'Tình trạng hồ sơ' })).getByText('Đủ thông tin'),
      ).toBeInTheDocument();
    } finally {
      thoi();
    }
  });

  it('SĐT người nhận sai → báo dưới ô, KHÔNG gửi lên server', async () => {
    const { daGoi, go: thoi } = ngheApiHoSo();
    try {
      const user = userEvent.setup();
      const nut = await moForm();
      await go(user, /^SĐT người nhận/, '12345');
      await user.click(nut);
      expect(await screen.findByText('SĐT gồm 10 số, bắt đầu bằng 0')).toBeInTheDocument();
      expect(o(/^SĐT người nhận/)).toHaveAttribute('aria-invalid', 'true');
      expect(daGoi.filter((r) => r.method === 'PUT')).toEqual([]);
    } finally {
      thoi();
    }
  });
});

describe('Hồ sơ đơn vị — MST Hiệu trưởng / Kế toán (số CCCD)', () => {
  it('MST sai (11 số, có chữ) → thông điệp dưới đúng ô, KHÔNG gửi lên server', async () => {
    const { daGoi, go: thoi } = ngheApiHoSo();
    try {
      const user = userEvent.setup();
      const nut = await moForm();
      await go(user, /^MST Hiệu trưởng/, '01234567890');
      await go(user, /^MST Kế toán/, '01234567890a');
      await user.click(nut);
      expect(await screen.findAllByText('MST (số CCCD) gồm đúng 12 chữ số')).toHaveLength(2);
      expect(o(/^MST Hiệu trưởng/)).toHaveAttribute('aria-invalid', 'true');
      expect(o(/^MST Kế toán/)).toHaveAttribute('aria-invalid', 'true');
      expect(daGoi.filter((r) => r.method === 'PUT')).toEqual([]);
    } finally {
      thoi();
    }
  });

  it('MST đúng 12 số → PUT gửi ht_mst/kt_mst (giữ số 0 đầu); thiếu MST → "Còn thiếu" nêu tên mục', async () => {
    const { daGoi, go: thoi } = ngheApiHoSo();
    try {
      dbHoSoDonVi.cuaTruong = hoSoMau({ ht_mst: null, kt_mst: null });
      const user = userEvent.setup();
      await moForm();
      const tinhTrang = screen.getByRole('status', { name: 'Tình trạng hồ sơ' });
      expect(within(tinhTrang).getByText('Còn thiếu 2 mục')).toBeInTheDocument();
      expect(
        within(tinhTrang).getByText('Còn thiếu: MST Hiệu trưởng (số CCCD), MST Kế toán (số CCCD)'),
      ).toBeInTheDocument();
      const nut = await suaHoSo(user);
      await go(user, /^MST Hiệu trưởng/, '012345678901');
      await go(user, /^MST Kế toán/, '079000000002');
      await user.click(nut);
      expect(await screen.findByText(ALERT_DA_LUU)).toBeInTheDocument();
      expect(daGoi.find((r) => r.method === 'PUT')?.body).toMatchObject({
        ht_mst: '012345678901',
        kt_mst: '079000000002',
      });
      expect(
        within(screen.getByRole('status', { name: 'Tình trạng hồ sơ' })).getByText('Đủ thông tin'),
      ).toBeInTheDocument();
    } finally {
      thoi();
    }
  });
});

describe('Hồ sơ đơn vị — ô ngân hàng, kiểm tra STK, giới thiệu nhóm HT/KT', () => {
  it('gõ không dấu "agri" → chỉ còn Agribank (+ "Khác") → chọn → PUT ngan_hang = tên đầy đủ', async () => {
    const { daGoi, go: thoi } = ngheApiHoSo();
    try {
      const user = userEvent.setup();
      const nut = await moForm();
      const input = o(/^Ngân hàng \*$/);
      await user.click(input);
      await user.type(input, 'agri');
      expect(await screen.findByRole('option', { name: AGRI })).toBeInTheDocument();
      expect(screen.queryByRole('option', { name: VCB })).not.toBeInTheDocument();
      expect(screen.getByRole('option', { name: 'Khác (nhập tay)' })).toBeInTheDocument();
      await user.click(screen.getByRole('option', { name: AGRI }));
      expect(o(/^Ngân hàng \*$/)).toHaveValue(AGRI);
      expect(screen.queryByLabelText(/^Tên ngân hàng \(nhập tay\)/)).not.toBeInTheDocument();
      expect((await luuVaLayPut(user, nut, daGoi))?.ngan_hang).toBe(AGRI);
    } finally {
      thoi();
    }
  });

  it('"Khác (nhập tay)" → hiện ô nhập tay; PUT lưu đúng chuỗi đã gõ', async () => {
    const { daGoi, go: thoi } = ngheApiHoSo();
    try {
      const user = userEvent.setup();
      const nut = await moForm();
      await chonNganHang(user, /^Ngân hàng \*$/, '', 'Khác (nhập tay)');
      await user.type(o(/^Tên ngân hàng \(nhập tay\)/), 'Quỹ tín dụng Bịa');
      expect((await luuVaLayPut(user, nut, daGoi))?.ngan_hang).toBe('Quỹ tín dụng Bịa');
    } finally {
      thoi();
    }
  });

  it('giá trị cũ không khớp danh sách → chế độ "Khác" giữ nguyên chuỗi; lưu lại không mất dữ liệu', async () => {
    dbHoSoDonVi.cuaTruong = hoSoMau(); // ngan_hang 'Ngân hàng Giả', HT/KT 'Ngân hàng Giả – CN Thử'
    const { daGoi, go: thoi } = ngheApiHoSo();
    try {
      const user = userEvent.setup();
      const nutXem = await moForm();
      expect(o(/^Ngân hàng \*$/)).toHaveValue('Khác (nhập tay)');
      expect(o(/^Tên ngân hàng \(nhập tay\)/)).toHaveValue('Ngân hàng Giả');
      expect(o(/^Ngân hàng \(HT\)/)).toHaveValue('Khác (nhập tay)');
      expect(o(/^Tên ngân hàng \(HT, nhập tay\)/)).toHaveValue('Ngân hàng Giả – CN Thử');
      expect(o(/^Chi nhánh \(HT\)/)).toHaveValue('');
      expect(await luuVaLayPut(user, await suaHoSo(user), daGoi)).toMatchObject({
        ngan_hang: 'Ngân hàng Giả',
        ht_ngan_hang: 'Ngân hàng Giả – CN Thử',
        kt_ngan_hang: 'Ngân hàng Giả – CN Thử',
      });
      expect(nutXem).toBeNull(); // mở trang ở chế độ XEM
    } finally {
      thoi();
    }
  });

  it('HT/KT: tách "<ngân hàng> – <chi nhánh>" thành 2 ô; sửa chi nhánh / đổi ngân hàng → ghép lại vào đúng cột', async () => {
    dbHoSoDonVi.cuaTruong = hoSoMau({ ht_ngan_hang: `${VCB} – CN An Giang`, kt_ngan_hang: `${VCB} – CN Cũ` });
    const { daGoi, go: thoi } = ngheApiHoSo();
    try {
      const user = userEvent.setup();
      await moForm();
      expect(o(/^Ngân hàng \(HT\)/)).toHaveValue(VCB);
      expect(o(/^Chi nhánh \(HT\)/)).toHaveValue('CN An Giang');
      expect(screen.getByRole('group', { name: 'Ngân hàng – chi nhánh (HT)' })).toBeInTheDocument();

      const nut = await suaHoSo(user);
      await go(user, /^Chi nhánh \(HT\)/, 'CN Long Xuyên');
      await go(user, /^Chi nhánh \(KT\)/, '');
      await chonNganHang(user, /^Ngân hàng \(KT\)/, 'kho bac', 'Kho bạc Nhà nước');
      expect(await luuVaLayPut(user, nut, daGoi)).toMatchObject({
        ht_ngan_hang: `${VCB} – CN Long Xuyên`,
        kt_ngan_hang: 'Kho bạc Nhà nước',
      });
    } finally {
      thoi();
    }
  });

  it('STK sai định dạng → thông điệp dưới đúng ô, KHÔNG gửi lên server', async () => {
    const { daGoi, go: thoi } = ngheApiHoSo();
    try {
      const user = userEvent.setup();
      const nut = await moForm();
      await go(user, /^Số tài khoản/, '12345a789');
      await go(user, /^STK Kế toán/, '12345');
      await go(user, /^STK Hiệu trưởng/, '9523.2.1234567');
      await user.click(nut);
      expect(await screen.findAllByText(LOI_STK)).toHaveLength(2);
      expect(o(/^Số tài khoản/)).toHaveAttribute('aria-invalid', 'true');
      expect(o(/^STK Kế toán/)).toHaveAttribute('aria-invalid', 'true');
      expect(o(/^STK Hiệu trưởng/)).not.toHaveAttribute('aria-invalid', 'true');
      expect(daGoi.filter((r) => r.method === 'PUT')).toEqual([]);
    } finally {
      thoi();
    }
  });

  it('STK hợp lệ → dòng "Kiểm tra lại: <STK> — <ngân hàng>"; khoảng trắng bị bỏ; STK sai → ẩn dòng', async () => {
    dbHoSoDonVi.cuaTruong = hoSoMau({ ngan_hang: VCB });
    const user = userEvent.setup();
    await moForm();
    expect(screen.getByText(`Kiểm tra lại: 0000111122223333 — ${VCB}`)).toBeInTheDocument();
    expect(screen.getByText('Kiểm tra lại: 9999888877776666 — Ngân hàng Giả – CN Thử')).toBeInTheDocument();
    await suaHoSo(user);

    await go(user, /^Số tài khoản/, '9523 2 1234567');
    expect(screen.getByText(`Kiểm tra lại: 952321234567 — ${VCB}`)).toBeInTheDocument();
    await go(user, /^Số tài khoản/, 'abc');
    expect(screen.queryByText(/^Kiểm tra lại: .* — Ngân hàng TMCP Ngoại thương/)).not.toBeInTheDocument();

    await go(user, /^STK Kế toán/, '');
    expect(screen.queryByText(/^Kiểm tra lại: 5555444433332222/)).not.toBeInTheDocument();
  });

  it('nhóm Hiệu trưởng và kế toán có lời giới thiệu Phần 5 + 2 mức tiền; nhóm khác không có', async () => {
    await moForm();
    const nhom = screen.getByRole('region', { name: 'Hiệu trưởng và kế toán (nhận kinh phí hỗ trợ)' });
    expect(within(nhom).getByText(/^Để hỗ trợ Quý Thầy\/Cô trong công tác quản lý/)).toBeInTheDocument();
    expect(
      within(nhom).getByText(/Trường Đại học Sư phạm Thành phố Hồ Chí Minh xin gửi mức kinh phí/),
    ).toBeInTheDocument();
    expect(within(nhom).getByText('Hiệu trưởng: 1.000.000 VNĐ')).toBeInTheDocument();
    expect(
      within(nhom).getByText('Cán bộ thực hiện hợp đồng, thanh quyết toán/Kế toán: 500.000 VNĐ'),
    ).toBeInTheDocument();
    expect(within(nhom).getByText(/kính mong Quý Trường phối hợp cung cấp thông tin sau:$/)).toBeInTheDocument();
    const thanhToan = screen.getByRole('region', { name: 'Thông tin thanh toán' });
    expect(within(thanhToan).queryByText(/VNĐ/)).not.toBeInTheDocument();
  });
});

describe('Hồ sơ đơn vị — chế độ XEM / SỬA và báo đã lưu (Task 6)', () => {
  it('đã có hồ sơ → XEM: ô chỉ đọc (kể cả ô chọn ngân hàng), có "Sửa hồ sơ", không có Lưu / Hủy', async () => {
    dbHoSoDonVi.cuaTruong = hoSoMau({ ngan_hang: VCB, diem_hoc_truc_tiep: true });
    expect(await moForm()).toBeNull();
    expect(screen.getByRole('button', { name: 'Sửa hồ sơ' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hủy' })).not.toBeInTheDocument();
    for (const nhan of [
      /^Tên trường/,
      /^Mã QHNS/,
      /^Số tài khoản/,
      /^Ngân hàng \*$/,
      /^Chi nhánh \(HT\)/,
      /^Lưu trú/,
    ]) {
      expect(o(nhan)).toHaveAttribute('readonly');
    }
    // Hộp chuyển khoản và khung tình trạng vẫn hiện.
    expect(within(hopChuyenKhoan()).getByText('HCMUE1234567')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Tình trạng hồ sơ' })).toBeInTheDocument();
  });

  it('chưa khai → mở thẳng SỬA: ô sửa được, có Lưu, không có Hủy / Sửa hồ sơ', async () => {
    expect(await moForm()).toBeInTheDocument();
    expect(o(/^Tên trường/)).not.toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Hủy' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sửa hồ sơ' })).not.toBeInTheDocument();
  });

  it('Sửa → focus ô đầu; sửa → "Có thay đổi chưa lưu" → Lưu → Alert xanh (giờ, tình trạng, nhắc) + về XEM; đóng Alert', async () => {
    dbHoSoDonVi.cuaTruong = hoSoMau();
    const user = userEvent.setup();
    await moForm();
    const nut = await suaHoSo(user);
    await waitFor(() => expect(o(/^Tên trường/)).toHaveFocus());
    expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument();
    await go(user, /^Địa chỉ \*$/, 'Ấp Mới Bịa');
    expect(screen.getByText('Có thay đổi chưa lưu')).toBeInTheDocument();
    await user.click(nut);

    const alert = await screen.findByRole('alert');
    // updated_at của mock 2026-11-20T02:00Z → 09:00 giờ Việt Nam.
    expect(within(alert).getByText('Đã lưu hồ sơ đơn vị lúc 09:00 20/11/2026')).toBeInTheDocument();
    expect(within(alert).getByText('Tình trạng: Đủ thông tin.')).toBeInTheDocument();
    expect(within(alert).getByText('Bấm "Sửa hồ sơ" nếu cần thay đổi.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sửa hồ sơ' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu hồ sơ' })).not.toBeInTheDocument();
    expect(o(/^Địa chỉ \*$/)).toHaveValue('Ấp Mới Bịa');
    expect(o(/^Địa chỉ \*$/)).toHaveAttribute('readonly');
    expect(dbHoSoDonVi.cuaTruong?.dia_chi).toBe('Ấp Mới Bịa');

    await user.click(within(alert).getByRole('button', { name: 'Đóng thông báo đã lưu' }));
    expect(screen.queryByText(ALERT_DA_LUU)).not.toBeInTheDocument();
  });

  it('lưu khi còn thiếu → Alert nêu "Còn thiếu N mục: …"', async () => {
    dbHoSoDonVi.cuaTruong = hoSoMau({ ma_nguon: null, kt_sdt: null });
    const user = userEvent.setup();
    await moForm();
    await user.click(await suaHoSo(user));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Tình trạng: Còn thiếu 2 mục: Mã nguồn, SĐT Kế toán.')).toBeInTheDocument();
  });

  it('Hủy → khôi phục giá trị đã lưu, về XEM, không gửi gì', async () => {
    dbHoSoDonVi.cuaTruong = hoSoMau();
    const { daGoi, go: thoi } = ngheApiHoSo();
    try {
      const user = userEvent.setup();
      await moForm();
      await suaHoSo(user);
      await go(user, /^Địa chỉ \*$/, 'Địa chỉ đang sửa dở');
      await go(user, /^Chi nhánh \(HT\)/, 'CN sửa dở');
      await user.click(screen.getByRole('button', { name: 'Hủy' }));
      expect(o(/^Địa chỉ \*$/)).toHaveValue('Ấp Bịa, xã Thử, tỉnh Giả');
      expect(o(/^Địa chỉ \*$/)).toHaveAttribute('readonly');
      expect(o(/^Tên ngân hàng \(HT, nhập tay\)/)).toHaveValue('Ngân hàng Giả – CN Thử');
      expect(o(/^Chi nhánh \(HT\)/)).toHaveValue('');
      expect(screen.getByRole('button', { name: 'Sửa hồ sơ' })).toBeInTheDocument();
      expect(screen.queryByText('Có thay đổi chưa lưu')).not.toBeInTheDocument();
      expect(daGoi.filter((r) => r.method === 'PUT')).toEqual([]);
    } finally {
      thoi();
    }
  });

  it('còn thay đổi chưa lưu mà rời trang → hộp xác nhận trong trang; "Ở lại" giữ nguyên, "Rời trang" đi tiếp', async () => {
    dbHoSoDonVi.cuaTruong = hoSoMau();
    const user = userEvent.setup();
    await moForm();
    await suaHoSo(user);
    await go(user, /^Địa chỉ \*$/, 'Chưa lưu');
    const menu = screen.getByRole('navigation', { name: 'Menu Cổng đơn vị' });
    await user.click(within(menu).getByRole('link', { name: 'Trang chủ' }));
    const hop = await screen.findByRole('dialog', { name: 'Rời trang khi chưa lưu?' });
    await user.click(within(hop).getByRole('button', { name: 'Ở lại' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(o(/^Địa chỉ \*$/)).toHaveValue('Chưa lưu');

    await user.click(within(menu).getByRole('link', { name: 'Trang chủ' }));
    await user.click(
      within(await screen.findByRole('dialog', { name: 'Rời trang khi chưa lưu?' })).getByRole('button', {
        name: 'Rời trang, bỏ thay đổi',
      }),
    );
    expect(await screen.findByRole('heading', { name: 'Việc cần làm' })).toBeInTheDocument();
  });

  it('không có thay đổi → rời trang không hỏi', async () => {
    dbHoSoDonVi.cuaTruong = hoSoMau();
    const user = userEvent.setup();
    await moForm();
    await suaHoSo(user);
    const menu = screen.getByRole('navigation', { name: 'Menu Cổng đơn vị' });
    await user.click(within(menu).getByRole('link', { name: 'Trang chủ' }));
    expect(await screen.findByRole('heading', { name: 'Việc cần làm' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('Thẻ Hồ sơ đơn vị trên trang chủ trường', () => {
  it.each([
    ['chưa khai', null, 'Chưa khai'],
    ['khai thiếu', hoSoMau({ ma_qhns: null, kt_sdt: null }), 'Còn thiếu 2 mục'],
    ['đủ', hoSoMau(), 'Đủ thông tin'],
  ])('%s → badge "%s"… và link sang /ho-so-don-vi', async (_ten, hoSo, badge) => {
    dbHoSoDonVi.cuaTruong = hoSo;
    dangNhap('truong');
    moTrang('/trang-chu');
    const the = await screen.findByRole('region', { name: 'Hồ sơ đơn vị' });
    expect(await within(the).findByText(badge)).toBeInTheDocument();
    expect(within(the).queryByText('Sắp mở')).not.toBeInTheDocument();
    expect(within(the).getByRole('link', { name: 'Xem / sửa hồ sơ đơn vị' })).toHaveAttribute('href', '/ho-so-don-vi');
  });

  it('bấm link → mở form hồ sơ', async () => {
    dangNhap('truong');
    moTrang('/trang-chu');
    await userEvent.click(await screen.findByRole('link', { name: 'Xem / sửa hồ sơ đơn vị' }));
    expect(await screen.findByRole('button', { name: 'Lưu hồ sơ' })).toBeInTheDocument();
  });
});

describe('Quản trị xem hồ sơ đơn vị (/quan-tri/ho-so-don-vi/:donViId)', () => {
  it('chỉ đọc: các nhóm, tình trạng, STK chuyển khoản; STK cá nhân che còn 4 số cuối, "Hiện" mới thấy đủ', async () => {
    dbHoSoDonVi.theoId['tr-9'] = { ten: 'Trường Bịa Chín', hoSo: hoSoMau({ ma_qhns: '7654321' }) };
    dangNhap('quan_tri');
    moTrang('/quan-tri/ho-so-don-vi/tr-9');
    expect(await screen.findByRole('heading', { name: 'Hồ sơ đơn vị — Trường Bịa Chín' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Thông tin thanh toán' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu hồ sơ' })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('status', { name: 'Tình trạng hồ sơ' })).getByText('Đủ thông tin'),
    ).toBeInTheDocument();
    expect(within(hopChuyenKhoan()).getByText('HCMUE7654321')).toBeInTheDocument();
    // STK của trường (Phần 2) không che.
    expect(screen.getByText('0000111122223333')).toBeInTheDocument();

    expect(screen.getByText('••••••••6666')).toBeInTheDocument();
    expect(screen.getByText('••••••••2222')).toBeInTheDocument();
    expect(screen.queryByText('9999888877776666')).not.toBeInTheDocument();
    expect(screen.queryByText('5555444433332222')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Hiện STK Hiệu trưởng' }));
    expect(screen.getByText('9999888877776666')).toBeInTheDocument();
    expect(screen.queryByText('5555444433332222')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ẩn STK Hiệu trưởng' }));
    expect(screen.queryByText('9999888877776666')).not.toBeInTheDocument();

    // Nhóm người nhận + cờ điểm học trực tiếp; SĐT người nhận không che.
    expect(
      screen.getByRole('heading', {
        name: 'Thông tin Thầy/Cô phụ trách nhận bản giấy hợp đồng hoặc tài liệu học tập khi Trường ĐHSP TP.HCM gửi xuống Trường',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('0900000009')).toBeInTheDocument();
    expect(screen.getByText('Trường là điểm học trực tiếp')).toBeInTheDocument();
    expect(screen.getByText('Không')).toBeInTheDocument();

    // MST cá nhân (số CCCD) che như STK cá nhân.
    expect(screen.getByText('••••••••0001')).toBeInTheDocument();
    expect(screen.getByText('••••••••8901')).toBeInTheDocument();
    expect(screen.queryByText('079000000001')).not.toBeInTheDocument();
    expect(screen.queryByText('012345678901')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Hiện MST Kế toán (số CCCD)' }));
    expect(screen.getByText('012345678901')).toBeInTheDocument();
    expect(screen.queryByText('079000000001')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ẩn MST Kế toán (số CCCD)' }));
    expect(screen.queryByText('012345678901')).not.toBeInTheDocument();
  });

  it('trường chưa khai → "Chưa khai"; id không tồn tại → "Không tìm thấy đơn vị"', async () => {
    dbHoSoDonVi.theoId['tr-8'] = { ten: 'Trường Bịa Tám', hoSo: null };
    dangNhap('quan_tri');
    const { router } = moTrang('/quan-tri/ho-so-don-vi/tr-8');
    expect(await screen.findByText('Trường chưa khai hồ sơ đơn vị.')).toBeInTheDocument();
    expect(screen.getByText('Chưa khai')).toBeInTheDocument();
    await router.navigate('/quan-tri/ho-so-don-vi/khong-co');
    expect(await screen.findByText('Không tìm thấy đơn vị')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument();
  });

  it.each(['truong', 'so_gddt'])('vai trò %s → trang 404, không gọi API', async (vaiTro) => {
    const { daGoi, go: thoi } = ngheApiHoSo();
    try {
      dbHoSoDonVi.theoId['tr-9'] = { ten: 'Trường Bịa Chín', hoSo: hoSoMau() };
      dangNhap(vaiTro);
      moTrang('/quan-tri/ho-so-don-vi/tr-9');
      expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
      await waitFor(() => expect(daGoi.filter((r) => r.url.includes('tr-9'))).toEqual([]));
    } finally {
      thoi();
    }
  });
});
