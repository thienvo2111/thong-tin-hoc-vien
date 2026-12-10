import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Group, Loader, Modal, Paper, Stack, Text, Title } from '@mantine/core';
import { useMutation, useQuery } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { taiMauHopDong } from '@/api/hopDong';
import { thongDiepLoiChung } from '@/lib/loiApi';
import { taiFileTuBlob } from '@/lib/taiFile';

// Mẫu hợp đồng NLS (Hợp đồng + Biên bản nghiệm thu – thanh lý + Mẫu 08a) do server điền sẵn thông tin trường.
// Xem trước = hiển thị chính file .docx đó (docx-preview, tải khi mở) → xem gì tải nấy.

/** Trường thấy thẻ Mẫu hợp đồng (xem trước + tải về). 2026-12-04 tạm ẩn; 2026-12-10 mở lại. false = chỉ Quản trị. */
export const HIEN_MAU_HOP_DONG_CHO_TRUONG = true;

/** "Trường THCS Đông Hòa" → "hop-dong-truong-thcs-dong-hoa.docx" */
export function tenFileMauHopDong(ten: string): string {
  const slug = ten
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `hop-dong-${slug || 'truong'}.docx`;
}

/** tenGoiY: tên trường (Quản trị) hoặc tên đợt (trường) — chỉ để đặt tên file tải về. */
export function MauHopDong({ url, tenGoiY }: { url: string; tenGoiY: string }) {
  const [xem, setXem] = useState(false);
  const tenFile = tenFileMauHopDong(tenGoiY);
  const tai = useMutation({
    mutationFn: async () => taiFileTuBlob(await taiMauHopDong(url), tenFile),
    onError: (err) => notifications.show({ color: 'red', message: thongDiepLoiChung(err) }),
  });

  return (
    <Paper withBorder radius="md" p="md" component="section" aria-labelledby="mau-hop-dong">
      <Stack gap="sm">
        <Title id="mau-hop-dong" order={2} size="h4">
          Mẫu hợp đồng
        </Title>
        <Text size="sm">
          Hợp đồng, Biên bản nghiệm thu và thanh lý, Mẫu 08a theo mẫu của Trường Đại học Sư phạm Thành phố Hồ Chí Minh,
          điền sẵn thông tin Trường đã khai và số liệu hiện tại. Số hợp đồng và ngày ký do Trường ĐHSP TP.HCM điền khi
          ký.
        </Text>
        <Group gap="sm">
          <Button variant="light" onClick={() => setXem(true)}>
            Xem trước
          </Button>
          <Button variant="default" loading={tai.isPending} onClick={() => tai.mutate()}>
            Tải về (.docx)
          </Button>
        </Group>
      </Stack>
      <Modal opened={xem} onClose={() => setXem(false)} title="Xem trước mẫu hợp đồng" size="xl">
        {xem && <XemTruoc url={url} onTai={() => tai.mutate()} dangTai={tai.isPending} />}
      </Modal>
    </Paper>
  );
}

function XemTruoc({ url, onTai, dangTai }: { url: string; onTai: () => void; dangTai: boolean }) {
  const khung = useRef<HTMLDivElement>(null);
  const [loiHienThi, setLoiHienThi] = useState(false);
  // Không giữ cache: mỗi lần mở lấy bản mới theo hồ sơ/danh sách hiện tại.
  const file = useQuery({
    queryKey: ['mau-hop-dong', url],
    queryFn: () => taiMauHopDong(url),
    gcTime: 0,
    retry: false,
  });

  useEffect(() => {
    const el = khung.current;
    if (!file.data || !el) return;
    let huy = false;
    import('docx-preview')
      .then(({ renderAsync }) => {
        if (huy) return undefined;
        return renderAsync(file.data, el, undefined, {
          inWrapper: true,
          ignoreLastRenderedPageBreak: true,
          experimental: false,
        });
      })
      .catch(() => !huy && setLoiHienThi(true));
    return () => {
      huy = true;
      el.innerHTML = '';
    };
  }, [file.data]);

  return (
    <Stack gap="sm">
      <Group justify="flex-end">
        <Button variant="default" size="xs" loading={dangTai} onClick={onTai}>
          Tải về (.docx)
        </Button>
      </Group>
      {file.isPending && (
        <Group gap="xs" aria-label="Đang tải mẫu hợp đồng">
          <Loader size="sm" />
          <Text size="sm">Đang tải…</Text>
        </Group>
      )}
      {file.isError && <Alert color="red">{thongDiepLoiChung(file.error)}</Alert>}
      {loiHienThi && (
        <Alert color="orange">
          Không hiển thị được bản xem trước trên trình duyệt này. Thầy/Cô bấm Tải về để mở bằng Word.
        </Alert>
      )}
      <div ref={khung} aria-label="Nội dung mẫu hợp đồng" style={{ overflowX: 'auto' }} />
    </Stack>
  );
}
