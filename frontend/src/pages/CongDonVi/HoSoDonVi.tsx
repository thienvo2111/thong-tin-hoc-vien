import { useEffect, useRef, useState } from 'react';
import { Link, useBlocker } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Container,
  Divider,
  Grid,
  Group,
  List,
  Modal,
  Paper,
  SimpleGrid,
  Skeleton,
  Stack,
  Text,
  TextInput,
  Textarea,
  Title,
} from '@mantine/core';
import { useHoSoDonVi, useLuuHoSoDonVi, type HoSoDonViPhanHoi } from '@/api/hoSoDonVi';
import {
  MAU_STK,
  MUC_CHI_HO_TRO,
  NHAN_TRUONG_HO_SO,
  NHOM_HO_SO,
  TEN_TRUONG_HO_SO,
  TRUONG_HO_SO,
  batBuocVoi,
  boKhoangTrang,
  chuanHoaHoSo,
  type TruongHoSo,
} from '@/lib/hoSoDonVi';
import { loiFieldsThanhMap, thongDiepLoiChung } from '@/lib/loiApi';
import { dinhDangGio, dinhDangNgay } from '@/lib/ngay';
import { hoSoDonViSchema, hoSoFormTrong, type HoSoDonViForm } from '@/schemas/hoSoDonVi';
import { tokenKhac } from '@/theme';
import { BadgeHoSo, MucConThieu, ThongTinChuyenKhoan } from './HoSoDonViChung';
import { ChonNganHang, NganHangChiNhanh } from './ONganHang';

// Ô chỉ có chữ số → bàn phím số trên điện thoại. MST để bàn phím thường vì dạng 13 số có dấu gạch nối.
// STK không nằm đây: bàn phím số iPhone không có dấu chấm (STK Kho bạc có thể có dấu chấm).
const NHAP_SO = new Set<TruongHoSo>(['ma_qhns', 'sdt_dai_dien', 'kt_sdt', 'ht_mst', 'kt_mst', 'sdt_nguoi_nhan']);

// Task 4A: ô ngân hàng dạng chọn (cột vẫn là text). HT/KT: ngân hàng + chi nhánh ghép vào 1 cột.
const NGAN_HANG_CHI_NHANH: Partial<Record<TruongHoSo, string>> = { ht_ngan_hang: 'HT', kt_ngan_hang: 'KT' };
// Task 4B: STK → ô ngân hàng tương ứng cho dòng "Kiểm tra lại".
const NGAN_HANG_CUA_STK: Partial<Record<TruongHoSo, TruongHoSo>> = {
  so_tai_khoan: 'ngan_hang',
  ht_so_tai_khoan: 'ht_ngan_hang',
  kt_so_tai_khoan: 'kt_ngan_hang',
};

// Khối Hiệu trưởng / Kế toán: mỗi người 2 hàng (HT không có SĐT trong form gốc).
const HANG_HT_KT: readonly {
  hoTen: TruongHoSo;
  sdt?: TruongHoSo;
  mst: TruongHoSo;
  stk: TruongHoSo;
  nganHang: TruongHoSo;
}[] = [
  { hoTen: 'ht_ho_ten', mst: 'ht_mst', stk: 'ht_so_tai_khoan', nganHang: 'ht_ngan_hang' },
  { hoTen: 'kt_ho_ten', sdt: 'kt_sdt', mst: 'kt_mst', stk: 'kt_so_tai_khoan', nganHang: 'kt_ngan_hang' },
];
// MST cá nhân = số CCCD: đúng 12 chữ số.
const DO_DAI_TOI_DA: Partial<Record<TruongHoSo, number>> = { ht_mst: 12, kt_mst: 12 };
const truong = (ma: TruongHoSo) => TRUONG_HO_SO.find((t) => t.ma === ma)!;

const dinhDangDong = (n: number) => `${n.toLocaleString('vi-VN')} VNĐ`;

/** Task 5: lời giới thiệu Phần 5 (Google Form) ở nhóm Hiệu trưởng và kế toán. */
function GioiThieuHtKt() {
  return (
    <Stack gap={4}>
      <Text size="sm">
        Để hỗ trợ Quý Thầy/Cô trong công tác quản lý và thực hiện các thủ tục tài chính, Trường Đại học Sư phạm Thành
        phố Hồ Chí Minh xin gửi mức kinh phí hỗ trợ phối hợp cụ thể như sau:
      </Text>
      <List size="sm" withPadding>
        <List.Item>Hiệu trưởng: {dinhDangDong(MUC_CHI_HO_TRO.hieu_truong)}</List.Item>
        <List.Item>
          Cán bộ thực hiện hợp đồng, thanh quyết toán/Kế toán: {dinhDangDong(MUC_CHI_HO_TRO.ke_toan)}
        </List.Item>
      </List>
      <Text size="sm">
        Để công tác chuyển khoản/chi trả được thuận lợi và chính xác, kính mong Quý Trường phối hợp cung cấp thông tin
        sau:
      </Text>
    </Stack>
  );
}

/** Dòng tự soát dưới ô STK khi đã nhập hợp lệ. */
function KiemTraLaiStk({ stk, nganHang }: { stk: string; nganHang: string }) {
  const v = boKhoangTrang(stk);
  if (!v || !MAU_STK.test(v)) return null;
  return (
    <Text size="xs" c="dimmed" style={{ overflowWrap: 'anywhere' }}>
      Kiểm tra lại: {v} — {nganHang.trim() || 'chưa chọn ngân hàng'}
    </Text>
  );
}

function formTuPhanHoi(d: HoSoDonViPhanHoi): HoSoDonViForm {
  const form = hoSoFormTrong();
  for (const t of TEN_TRUONG_HO_SO) form[t] = d.ho_so?.[t] ?? '';
  form.diem_hoc_truc_tiep = d.ho_so?.diem_hoc_truc_tiep ?? false;
  // Gợi ý tên trường theo danh mục đơn vị khi chưa khai.
  if (!form.ten_truong) form.ten_truong = d.goi_y.ten_truong;
  return form;
}

/** Hồ sơ đơn vị của trường (issue #63, ADR 0015 M4, U2, X4, T2): khai một lần, dùng mọi chương trình,
 * sửa bất cứ lúc nào; lưu nháp được khi chưa đủ (chỉ chặn sai định dạng). */
export default function HoSoDonVi() {
  const { data, isLoading, isError, error, refetch, isFetching } = useHoSoDonVi();

  return (
    <Container size="lg" py="lg" px="md">
      <Stack gap="md">
        <div>
          <Button component={Link} to="/trang-chu" variant="subtle" size="compact-sm" px={0}>
            ← Trang chủ
          </Button>
          <Title order={1} size="h3">
            Hồ sơ đơn vị
          </Title>
          <Text size="sm" c="dimmed">
            Khai một lần, dùng cho mọi chương trình. Sửa được bất cứ lúc nào.
          </Text>
        </div>

        {isLoading && (
          <Stack gap="md" aria-label="Đang tải">
            <Skeleton height={240} radius="md" />
            <Skeleton height={240} radius="md" />
          </Stack>
        )}

        {isError && (
          <Alert color="red" title="Không tải được hồ sơ đơn vị">
            <Stack gap="sm" align="flex-start">
              <Text size="sm">{thongDiepLoiChung(error)}</Text>
              <Button size="sm" variant="light" color="red" onClick={() => refetch()} loading={isFetching}>
                Thử lại
              </Button>
            </Stack>
          </Alert>
        )}

        {data && <FormHoSo data={data} />}
      </Stack>
    </Container>
  );
}

/** Task 6: kết quả lần lưu gần nhất — hiện Alert xanh nổi bật đầu trang. */
type DaLuu = { luc: string; tinhTrang: HoSoDonViPhanHoi['tinh_trang'] };

function nhanDaLuu(d: DaLuu): { tieuDe: string; tinhTrang: string } {
  const thieu = d.tinhTrang.thieu.map((t) => NHAN_TRUONG_HO_SO[t]).join(', ');
  return {
    tieuDe: `Đã lưu hồ sơ đơn vị lúc ${dinhDangGio(d.luc)} ${dinhDangNgay(d.luc)}`,
    tinhTrang: d.tinhTrang.du
      ? 'Tình trạng: Đủ thông tin.'
      : `Tình trạng: Còn thiếu ${d.tinhTrang.so_thieu} mục: ${thieu}.`,
  };
}

/** Cuộn mượt tới phần tử (tôn trọng prefers-reduced-motion). */
function cuonToi(el: Element | null | undefined) {
  const giamChuyenDong = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el?.scrollIntoView?.({ behavior: giamChuyenDong ? 'auto' : 'smooth', block: 'start' });
}

/** Task 6: 2 chế độ — XEM (đã có hồ sơ: chỉ đọc, nút "Sửa hồ sơ") và SỬA (thanh Hủy / Lưu dính dưới). */
function FormHoSo({ data }: { data: HoSoDonViPhanHoi }) {
  const luu = useLuuHoSoDonVi();
  const daCoHoSo = data.ho_so !== null;
  const [dangSua, setDangSua] = useState(!daCoHoSo);
  const [daLuu, setDaLuu] = useState<DaLuu | null>(null);
  const [loiChung, setLoiChung] = useState<string | null>(null);
  // Đổi khi tải lại giá trị đã lưu (Lưu / Hủy) → dựng lại ô ngân hàng (trạng thái "Khác" nội bộ).
  const [phien, setPhien] = useState(0);
  const alertRef = useRef<HTMLDivElement>(null);
  const canFocus = useRef(false);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setFocus,
    watch,
    formState: { errors, isDirty },
  } = useForm<HoSoDonViForm>({ resolver: zodResolver(hoSoDonViSchema), defaultValues: formTuPhanHoi(data) });
  const giaTri = watch();
  const maQhns = giaTri.ma_qhns;
  const xem = !dangSua;

  // Rời trang khi còn thay đổi chưa lưu → hộp xác nhận trong trang (data router).
  const chan = useBlocker(
    ({ currentLocation, nextLocation }) => dangSua && isDirty && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (dangSua && canFocus.current) {
      canFocus.current = false;
      setFocus('ten_truong');
    }
  }, [dangSua, setFocus]);

  useEffect(() => {
    if (daLuu) cuonToi(alertRef.current);
  }, [daLuu]);

  function batDauSua() {
    setDaLuu(null);
    canFocus.current = true;
    setDangSua(true);
  }

  function huy() {
    reset(formTuPhanHoi(data));
    setLoiChung(null);
    setPhien((p) => p + 1);
    setDangSua(false);
  }

  function baoLoi(err: unknown) {
    setLoiChung(thongDiepLoiChung(err));
    let dau = true;
    for (const [field, message] of Object.entries(loiFieldsThanhMap(err))) {
      if (!(TEN_TRUONG_HO_SO as readonly string[]).includes(field)) continue;
      // Ô lỗi đầu tiên được focus → trình duyệt cuộn tới.
      setError(field as TruongHoSo, { message }, { shouldFocus: dau });
      dau = false;
    }
  }

  function onSubmit(v: HoSoDonViForm) {
    setLoiChung(null);
    luu.mutate(chuanHoaHoSo(v), {
      onSuccess: (kq) => {
        reset(formTuPhanHoi(kq));
        setPhien((p) => p + 1);
        setDangSua(false);
        setDaLuu({ luc: kq.ho_so?.updated_at ?? new Date().toISOString(), tinhTrang: kq.tinh_trang });
      },
      onError: baoLoi,
    });
  }

  const nhan = daLuu ? nhanDaLuu(daLuu) : null;

  /** Một ô nhập của hồ sơ (chọn ngân hàng / ngân hàng + chi nhánh / ô chữ). */
  function oNhap(t: (typeof TRUONG_HO_SO)[number], ngang = false) {
    // Hậu cần chỉ bắt buộc khi đã chọn "Trường là điểm học trực tiếp".
    const batBuoc = batBuocVoi(t, giaTri.diem_hoc_truc_tiep);
    const chung = {
      ...register(t.ma),
      label: t.nhan,
      description: t.goi_y,
      // Ô ngắn: gợi ý dưới ô để các cột cùng hàng thẳng nhau. Ô nhiều dòng (chiếm cả hàng): gợi ý trên ô.
      inputWrapperOrder: (t.kieu === 'textarea'
        ? ['label', 'description', 'input', 'error']
        : ['label', 'input', 'description', 'error']) as ('label' | 'input' | 'description' | 'error')[],
      withAsterisk: batBuoc,
      error: errors[t.ma]?.message,
      // XEM: chỉ đọc, nền xám nhạt (variant filled), chữ vẫn rõ — không dùng disabled (bị mờ).
      readOnly: xem,
      variant: xem ? 'filled' : 'default',
    };
    return (
      <>
        {t.ma === 'ngan_hang' ? (
          <Controller
            control={control}
            name={t.ma}
            render={({ field }) => (
              <ChonNganHang
                key={phien}
                label={t.nhan}
                withAsterisk={batBuoc}
                readOnly={xem}
                value={field.value}
                onChange={field.onChange}
                error={errors[t.ma]?.message}
              />
            )}
          />
        ) : NGAN_HANG_CHI_NHANH[t.ma] ? (
          <Controller
            control={control}
            name={t.ma}
            render={({ field }) => (
              <NganHangChiNhanh
                ngang={ngang}
                key={phien}
                nhan={t.nhan}
                nhanNgan={NGAN_HANG_CHI_NHANH[t.ma]!}
                withAsterisk={batBuoc}
                readOnly={xem}
                value={field.value}
                onChange={field.onChange}
                error={errors[t.ma]?.message}
              />
            )}
          />
        ) : t.kieu === 'textarea' ? (
          <Textarea {...chung} autosize minRows={2} />
        ) : (
          <TextInput
            {...chung}
            inputMode={NHAP_SO.has(t.ma) ? 'numeric' : t.dinh_dang === 'email' ? 'email' : undefined}
            maxLength={DO_DAI_TOI_DA[t.ma]}
            autoComplete="off"
          />
        )}
      </>
    );
  }

  return (
    // XEM: Enter trong ô chỉ đọc không được gửi form.
    <form onSubmit={dangSua ? handleSubmit(onSubmit) : (e) => e.preventDefault()} noValidate>
      <Stack gap="md">
        {daLuu && nhan && (
          <Alert
            ref={alertRef}
            color="green"
            variant="filled"
            icon={<span aria-hidden>✓</span>}
            title={nhan.tieuDe}
            withCloseButton
            closeButtonLabel="Đóng thông báo đã lưu"
            onClose={() => setDaLuu(null)}
            style={{ scrollMarginTop: 16 }}
          >
            <Text size="sm" c="white">
              {nhan.tinhTrang}
            </Text>
            <Text size="sm" c="white">
              Bấm "Sửa hồ sơ" nếu cần thay đổi.
            </Text>
          </Alert>
        )}

        <Paper withBorder radius="md" p="md" role="status" aria-label="Tình trạng hồ sơ">
          <Stack gap={4}>
            <Group gap="xs">
              <Text fw={600}>Tình trạng:</Text>
              <BadgeHoSo data={data} />
            </Group>
            {data.ho_so && <MucConThieu data={data} />}
          </Stack>
        </Paper>

        {xem && (
          <Group justify="space-between" align="center" gap="sm">
            <Text size="sm">Hồ sơ đang ở chế độ xem.</Text>
            <Button type="button" onClick={batDauSua} w={{ base: '100%', sm: 'auto' }}>
              Sửa hồ sơ
            </Button>
          </Group>
        )}

        {NHOM_HO_SO.map((nhom) => (
          <Paper key={nhom.ma} withBorder radius="md" p="md" component="section" aria-labelledby={`nhom-${nhom.ma}`}>
            <Stack gap="sm">
              <Title order={2} size="h4" id={`nhom-${nhom.ma}`}>
                {nhom.ten}
              </Title>
              {nhom.ma === 'ht_kt' && <GioiThieuHtKt />}
              {nhom.ma === 'ht_kt' ? (
                // Mỗi người 2 hàng, lưới 3 cột thẳng nhau giữa HT và KT:
                // Họ tên | SĐT (HT để trống) | MST, rồi STK | Ngân hàng | Chi nhánh.
                <Stack gap="md">
                  {HANG_HT_KT.map((hang, i) => (
                    <Stack key={hang.stk} gap={4}>
                      {i > 0 && <Divider mb="sm" />}
                      <Grid gutter="md">
                        <Grid.Col span={{ base: 12, sm: 6, lg: 4 }}>{oNhap(truong(hang.hoTen))}</Grid.Col>
                        {hang.sdt && <Grid.Col span={{ base: 12, sm: 6, lg: 4 }}>{oNhap(truong(hang.sdt))}</Grid.Col>}
                        <Grid.Col span={{ base: 12, sm: 6, lg: 4 }} offset={{ base: 0, lg: hang.sdt ? 0 : 4 }}>
                          {oNhap(truong(hang.mst))}
                        </Grid.Col>
                        <Grid.Col span={{ base: 12, sm: 6, lg: 4 }}>{oNhap(truong(hang.stk))}</Grid.Col>
                        <Grid.Col span={{ base: 12, lg: 8 }}>{oNhap(truong(hang.nganHang), true)}</Grid.Col>
                      </Grid>
                      <KiemTraLaiStk stk={giaTri[hang.stk]} nganHang={giaTri[hang.nganHang]} />
                    </Stack>
                  ))}
                </Stack>
              ) : (
                <>
                  {nhom.ma === 'hau_can' && (
                    // XEM: ô đánh dấu không có chế độ chỉ đọc → disabled (vẫn thấy rõ đã chọn hay chưa).
                    <Controller
                      control={control}
                      name="diem_hoc_truc_tiep"
                      render={({ field }) => (
                        <Checkbox
                          ref={field.ref}
                          name={field.name}
                          checked={field.value}
                          onChange={(e) => field.onChange(e.currentTarget.checked)}
                          onBlur={field.onBlur}
                          label="Trường là điểm học trực tiếp"
                          disabled={xem}
                        />
                      )}
                    />
                  )}
                  {/* Ô ngắn xếp lưới trên màn rộng (1 cột trên điện thoại); ô nhiều dòng chiếm cả hàng.
                      Hậu cần chỉ hiện khi là điểm học trực tiếp — bỏ chọn thì ẩn, giá trị đã khai vẫn giữ. */}
                  <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md" verticalSpacing="sm">
                    {TRUONG_HO_SO.filter(
                      (t) => t.nhom === nhom.ma && (t.nhom !== 'hau_can' || giaTri.diem_hoc_truc_tiep),
                    ).map((t) => (
                      <Stack key={t.ma} gap="xs" style={t.kieu === 'textarea' ? { gridColumn: '1 / -1' } : undefined}>
                        {oNhap(t)}
                        {NGAN_HANG_CUA_STK[t.ma] && (
                          <KiemTraLaiStk stk={giaTri[t.ma]} nganHang={giaTri[NGAN_HANG_CUA_STK[t.ma]!]} />
                        )}
                      </Stack>
                    ))}
                  </SimpleGrid>
                </>
              )}
              {/* Hộp chuyển khoản là một hàng riêng dưới lưới — đặt trong ô QHNS sẽ kéo cao cả hàng. */}
              {TRUONG_HO_SO.some((t) => t.nhom === nhom.ma && t.ma === 'ma_qhns') && (
                <ThongTinChuyenKhoan maQhns={maQhns} />
              )}
            </Stack>
          </Paper>
        ))}

        {loiChung && <Alert color="red">{loiChung}</Alert>}
        {dangSua && (
          // SỬA: thanh hành động dính dưới cùng (mọi cỡ màn) để luôn thấy Hủy / Lưu.
          <Box
            pos="sticky"
            bottom={0}
            py="sm"
            style={{ zIndex: 2, background: tokenKhac.bg, borderTop: `1px solid ${tokenKhac.border}` }}
          >
            <Group justify="space-between" align="center" gap="sm">
              <Stack gap={2}>
                {isDirty && (
                  <Text size="sm" fw={600} c="orange.9">
                    Có thay đổi chưa lưu
                  </Text>
                )}
                <Text size="xs" c="dimmed">
                  Lưu được khi chưa điền đủ; ô có dấu * cần điền để hồ sơ "Đủ thông tin".
                </Text>
              </Stack>
              <Group gap="sm" wrap="nowrap" w={{ base: '100%', sm: 'auto' }}>
                {daCoHoSo && (
                  <Button type="button" variant="default" onClick={huy} style={{ flex: 1 }}>
                    Hủy
                  </Button>
                )}
                <Button type="submit" loading={luu.isPending} style={{ flex: 1 }}>
                  Lưu hồ sơ
                </Button>
              </Group>
            </Group>
          </Box>
        )}
      </Stack>

      <Modal opened={chan.state === 'blocked'} onClose={() => chan.reset?.()} title="Rời trang khi chưa lưu?" centered>
        <Stack gap="sm">
          <Text size="sm">Hồ sơ đơn vị có thay đổi chưa lưu. Rời trang sẽ bỏ các thay đổi này.</Text>
          <Group justify="flex-end" gap="sm">
            <Button variant="default" onClick={() => chan.reset?.()}>
              Ở lại
            </Button>
            <Button color="red" onClick={() => chan.proceed?.()}>
              Rời trang, bỏ thay đổi
            </Button>
          </Group>
        </Stack>
      </Modal>
    </form>
  );
}
