import { http, HttpResponse } from 'msw';

// Hóa đơn (Google Sheet KHTC): mặc định máy chủ CHƯA cấu hình → thẻ ẩn; test riêng tự server.use(...) dữ liệu bịa.
export const hoaDonHandlers = [
  http.get('/cong-don-vi/truong/hoa-don', () => HttpResponse.json({ bat: false, cap_nhat_luc: null, hoa_don: [] })),
  http.get('/cong-don-vi/hoa-don/kiem-tra', () =>
    HttpResponse.json({
      bat: false,
      cap_nhat_luc: null,
      loi: null,
      cot_thieu: [],
      tong_dong: 0,
      so_khop: 0,
      so_chinh_thuc: 0,
      nhieu_hoa_don: [],
      khong_khop: [],
      thieu_link: [],
    }),
  ),
];
