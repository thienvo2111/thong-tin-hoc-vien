// Đọc file mẫu Word (backend/templates/hop-dong-nls.docx, chạy từ thư mục backend như storage/) và điền ô {{khoa}}.
import { readFile } from 'fs/promises';
import * as path from 'path';
import * as JSZip from 'jszip';
import { dienXml } from './mau-hop-dong';

export const DUONG_DAN_MAU_NLS = path.resolve(
  process.cwd(),
  'templates',
  'hop-dong-nls.docx',
);

let mau: Promise<Buffer> | null = null;

/** Mẫu đọc 1 lần rồi giữ trong bộ nhớ (~50 KB); đọc lỗi thì lần sau thử lại. */
function docMau(): Promise<Buffer> {
  mau ??= readFile(DUONG_DAN_MAU_NLS).catch((e: unknown) => {
    mau = null;
    throw e;
  });
  return mau;
}

export async function taoFileHopDong(
  giaTri: Record<string, string>,
): Promise<Buffer> {
  const zip = await JSZip.loadAsync(await docMau());
  const tep = zip.file('word/document.xml');
  if (!tep) throw new Error('Mẫu hợp đồng thiếu word/document.xml');
  // createFolders: false — không sinh mục 'word/' riêng trong ZIP (Word Online/SharePoint có lúc từ chối file có mục thư mục).
  zip.file('word/document.xml', dienXml(await tep.async('string'), giaTri), {
    createFolders: false,
  });
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
