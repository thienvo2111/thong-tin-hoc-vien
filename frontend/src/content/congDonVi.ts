// src/content/congDonVi.ts
// Nội dung tĩnh của Cổng đơn vị (issue #55, ADR 0015 P4/T6).
// NỘI DUNG TẠM (tam: true): Trường sẽ thay lời văn, số điện thoại hỗ trợ và bổ sung ảnh chụp màn hình sau.
// Chỉ sửa file này để đổi nội dung; không sửa component.
// tenCong/moTa còn được vite.config.ts đọc bằng regex để điền meta cong-don-vi.html — giữ dạng chuỗi 1 dòng nháy đơn.

export interface BuocHuongDan {
  tieuDe: string;
  noiDung: string;
}

export interface NoiDungCongDonVi {
  tam: boolean;
  tenCong: string;
  moTa: string;
  thongDiep: string;
  soDienThoaiHoTro: string;
  huongDan: BuocHuongDan[];
}

export const congDonVi: NoiDungCongDonVi = {
  tam: true,
  tenCong: 'Cổng đơn vị – Bồi dưỡng giáo viên Trường Đại học Sư phạm Thành phố Hồ Chí Minh',
  moTa: 'Cổng dành cho trường, Sở và Phòng phối hợp với Trường Đại học Sư phạm Thành phố Hồ Chí Minh trong các chương trình bồi dưỡng giáo viên.',
  thongDiep: 'Đơn vị xác nhận danh sách giáo viên tham gia và khai hồ sơ đơn vị trực tuyến.',
  soDienThoaiHoTro: '(chưa cập nhật)',
  huongDan: [
    {
      tieuDe: 'Nên làm trên máy tính',
      noiDung:
        'Thầy/Cô nên mở Cổng đơn vị trên máy tính (laptop hoặc máy bàn) để kiểm tra danh sách và khai hồ sơ. Danh sách có thể tới hàng trăm giáo viên và hồ sơ có nhiều số dài (số tài khoản, mã số thuế, số CCCD, mã QHNS): màn hình rộng và bàn phím giúp đối chiếu dễ, ít gõ nhầm. Điện thoại chỉ nên dùng để xem nhanh trạng thái, hạn nộp.',
    },
    {
      tieuDe: 'Đăng nhập',
      noiDung:
        'Mở https://hopdongboiduong.hcmue.edu.vn, nhập tên tài khoản và mật khẩu tạm do Trường Đại học Sư phạm Thành phố Hồ Chí Minh cấp. Tên tài khoản của trường là mã trường viết thường, không có khoảng trắng.',
    },
    {
      tieuDe: 'Đổi mật khẩu lần đầu',
      noiDung:
        'Lần đầu đăng nhập, hệ thống yêu cầu đổi mật khẩu tạm sang mật khẩu riêng của đơn vị (ít nhất 8 ký tự, có chữ và số). Đơn vị ghi nhớ mật khẩu mới để đăng nhập các lần sau.',
    },
    {
      tieuDe: 'Khai Hồ sơ đơn vị',
      noiDung:
        'Menu Hồ sơ đơn vị: khai một lần, dùng cho mọi chương trình (HSG, NLS). Gồm thông tin đơn vị, thanh toán, Hiệu trưởng và Kế toán (MST là số CCCD 12 số), Thầy/Cô nhận bản giấy hợp đồng và tài liệu, và thông tin lớp học trực tiếp nếu Trường có tổ chức. Lưu được khi chưa đủ; cần đủ thông tin trước khi nộp hợp đồng.',
    },
    {
      tieuDe: 'Kiểm tra và xác nhận danh sách',
      noiDung:
        'Ở thẻ đợt trên Trang chủ, bấm Xem danh sách tham gia. Đối chiếu từng giáo viên: đúng thì Đồng ý; sai hoặc không học thì Không đồng ý và gửi đề nghị sửa/bớt; thiếu người thì Đề nghị thêm người. Mọi dòng đã Đồng ý thì bấm Xác nhận danh sách. NLS: mỗi người 1 suất. HSG: học cả 2 giai đoạn 1 suất, một giai đoạn 0,5 suất.',
    },
    {
      tieuDe: 'Thông tin hợp đồng và nộp',
      noiDung:
        'Bấm Thông tin hợp đồng ở thẻ đợt. Hợp đồng từ 50.000.000 đ cần khai Phần 4 (số và ngày quyết định chỉ định thầu) rồi Lưu nháp. Khi danh sách đã xác nhận và Hồ sơ đơn vị đủ thông tin, bấm Nộp hợp đồng trước 23:59 ngày hạn. Sau khi nộp chỉ xem được; cần sửa thì liên hệ để được mở lại.',
    },
    {
      tieuDe: 'Liên hệ hỗ trợ',
      noiDung:
        'Quên mật khẩu hoặc gặp sự cố khi sử dụng, đơn vị liên hệ cán bộ Trường Đại học Sư phạm Thành phố Hồ Chí Minh phụ trách đợt bồi dưỡng.',
    },
  ],
};
