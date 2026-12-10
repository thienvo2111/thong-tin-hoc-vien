import { loiTruongDangSua } from './hoc-vien-validation.util';

// ADR 0015 Y2: đồng bộ hồ sơ từ Cổng đơn vị chỉ chặn lỗi của trường đang đổi.
describe('loiTruongDangSua', () => {
  const LOI = [
    { field: 'so_dien_thoai_lien_he', message: 'Bắt buộc nhập' },
    { field: 'ho_ten', message: 'Không được chứa chữ số' },
    { field: 'nam_sinh', message: 'Chưa đủ 15 tuổi' },
    { field: 'don_vi_cong_tac_id', message: 'Đơn vị đã ngừng hoạt động' },
  ];

  it('chỉ đổi giới tính → SĐT chưa khai và các lỗi khác không chặn', () => {
    expect(loiTruongDangSua(LOI, { gioi_tinh: 'nam' })).toEqual([]);
  });

  it('giữ lỗi của trường đang đổi', () => {
    expect(loiTruongDangSua(LOI, { ho_ten: 'A 9' })).toEqual([LOI[1]]);
    expect(
      loiTruongDangSua(LOI, { gioi_tinh: 'nam', don_vi_cong_tac_id: 'x' }),
    ).toEqual([LOI[3]]);
  });

  it('ngày/tháng/năm sinh là 1 nhóm: đổi ngày → giữ lỗi năm sinh', () => {
    expect(loiTruongDangSua(LOI, { ngay_sinh: 1 })).toEqual([LOI[2]]);
  });

  it('khóa có giá trị undefined không tính là đang đổi; dto rỗng → không lỗi', () => {
    expect(loiTruongDangSua(LOI, { ho_ten: undefined })).toEqual([]);
    expect(loiTruongDangSua(LOI, {})).toEqual([]);
  });

  it('khóa giá trị null (xóa trường) vẫn tính là đang đổi', () => {
    expect(loiTruongDangSua(LOI, { so_dien_thoai_lien_he: null })).toEqual([
      LOI[0],
    ]);
  });
});
