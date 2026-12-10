import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { AuthenticatedUser } from '../../auth/interfaces/jwt-payload.interface';
import { HoaDonService } from './hoa-don.service';

// Trường xem hóa đơn của chính mình (đơn vị trong token), đọc từ Google Sheet của Phòng KHTC.
@Roles('truong')
@Controller('cong-don-vi/truong/hoa-don')
export class HoaDonTruongController {
  constructor(private readonly service: HoaDonService) {}

  @Get()
  xem(@CurrentUser() user: AuthenticatedUser) {
    return this.service.cuaTruong(user);
  }
}

// Quản trị kiểm tra đồng bộ: số dòng khớp trường, dòng lệch kèm lý do. ?lam_moi=true đọc lại sheet ngay.
@Roles('quan_tri')
@Controller('cong-don-vi/hoa-don')
export class HoaDonQuanTriController {
  constructor(private readonly service: HoaDonService) {}

  @Get('kiem-tra')
  kiemTra(@Query('lam_moi') lamMoi?: string) {
    return this.service.kiemTra(lamMoi === 'true' || lamMoi === '1');
  }
}
