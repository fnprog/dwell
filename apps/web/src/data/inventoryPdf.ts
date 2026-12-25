export interface SheetItem {
  name: string;
  serialNumber: string | null;
  room: string | null;
  category: string | null;
  photo?: { bytes: Uint8Array; width: number; height: number } | null;
}

const PAGE_W = 595;
const PAGE_H = 842;
const LEFT = 40;
const RIGHT = 555;
const ROW_H = 62;
const BOTTOM = 48;
const PHOTO_SIZE = 46;

/** Helvetica only covers WinAnsi; fold common punctuation and accents to plain ASCII. */
function ascii(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u00b7/g, '-')
    .replace(/[^\x20-\x7e]/g, '?')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeText(value: string): string {
  return ascii(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function fit(value: string, maxChars: number): string {
  const plain = ascii(value);
  return plain.length <= maxChars ? plain : `${plain.slice(0, Math.max(0, maxChars - 3))}...`;
}

function text(x: number, y: number, value: string, size: number, bold = false, gray = false): string {
  const color = gray ? '0.38 0.36 0.32 rg' : '0.08 0.08 0.07 rg';
  return `${color} BT /${bold ? 'F2' : 'F1'} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${escapeText(value)}) Tj ET`;
}

interface Row {
  item: SheetItem;
  top: number;
  photoIndex: number | null;
}

interface SheetPage {
  rows: Row[];
}

function chunkPages(items: SheetItem[]): { pages: SheetPage[]; photos: NonNullable<SheetItem['photo']>[] } {
  const pages: SheetPage[] = [];
  const photos: NonNullable<SheetItem['photo']>[] = [];
  let rows: Row[] = [];
  let top = 736;
  for (const item of items) {
    if (top - ROW_H < BOTTOM) {
      pages.push({ rows });
      rows = [];
      top = 754;
    }
    let photoIndex: number | null = null;
    if (item.photo) {
      photoIndex = photos.length;
      photos.push(item.photo);
    }
    rows.push({ item, top, photoIndex });
    top -= ROW_H;
  }
  if (rows.length > 0 || pages.length === 0) pages.push({ rows });
  return { pages, photos };
}

function pageContent(page: SheetPage, index: number, date: string): string {
  const parts: string[] = [];
  if (index === 0) {
    parts.push(text(LEFT, 792, 'Inventory sheet', 22, true));
    parts.push(text(LEFT, 771, `${date} - tick each box as items enter the house.`, 9, false, true));
    parts.push('0.8 0.78 0.72 RG 0.7 w 40 757 m 555 757 l S');
  } else {
    parts.push(text(LEFT, 792, 'Inventory sheet - continued', 12, true));
    parts.push('0.8 0.78 0.72 RG 0.7 w 40 778 m 555 778 l S');
  }

  for (const { item, top, photoIndex } of page.rows) {
    const bottom = top - ROW_H;
    parts.push(`0.86 0.84 0.79 RG 0.5 w ${LEFT} ${bottom} m ${RIGHT} ${bottom} l S`);
    // Checkbox to tick when the item is seen in the house.
    parts.push(`0.15 0.15 0.13 RG 0.8 w 44 ${top - 38} 13 13 re S`);

    let textX = 68;
    if (photoIndex !== null && item.photo) {
      const photo = item.photo;
      const scale = Math.min(PHOTO_SIZE / photo.width, PHOTO_SIZE / photo.height);
      const width = photo.width * scale;
      const height = photo.height * scale;
      const x = 64 + (PHOTO_SIZE - width) / 2;
      const y = top - 54 + (PHOTO_SIZE - height) / 2;
      parts.push(`q ${width.toFixed(2)} 0 0 ${height.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im${photoIndex} Do Q`);
      textX = 122;
    }

    const maxChars = Math.floor((RIGHT - textX) / 6.3);
    parts.push(text(textX, top - 22, fit(item.name, maxChars), 12, true));
    parts.push(text(textX, top - 37, fit(item.serialNumber ? `Serial: ${item.serialNumber}` : 'Serial: none', Math.floor(maxChars * 1.3)), 9, false, true));
    const meta = [item.room, item.category].filter(Boolean).join(' - ');
    if (meta) parts.push(text(textX, top - 50, fit(meta, Math.floor(maxChars * 1.45)), 8, false, true));
  }
  return parts.join('\n');
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

const bytes = (value: string): Uint8Array => new TextEncoder().encode(value);

export function buildInventoryPdf(items: SheetItem[], dateLabel: string): Uint8Array {
  const { pages, photos } = chunkPages(items);
  const pageCount = pages.length;
  const imageStart = 5 + pageCount * 2;

  const objects: Uint8Array[] = [];
  objects.push(bytes('<< /Type /Catalog /Pages 2 0 R >>'));
  const kids = pages.map((_, index) => `${5 + index * 2} 0 R`).join(' ');
  objects.push(bytes(`<< /Type /Pages /Kids [${kids}] /Count ${pageCount} >>`));
  objects.push(bytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'));
  objects.push(bytes('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'));

  const xObject = photos.map((_, index) => `/Im${index} ${imageStart + index} 0 R`).join(' ');
  const resources = `<< /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${xObject} >> >>`;

  pages.forEach((page, index) => {
    const content = pageContent(page, index, dateLabel);
    const contentBytes = bytes(content);
    objects.push(
      bytes(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources ${resources} /Contents ${6 + index * 2} 0 R >>`,
      ),
    );
    objects.push(
      concatBytes([
        bytes(`<< /Length ${contentBytes.length} >>\nstream\n`),
        contentBytes,
        bytes('\nendstream'),
      ]),
    );
  });

  for (const photo of photos) {
    objects.push(
      concatBytes([
        bytes(
          `<< /Type /XObject /Subtype /Image /Width ${photo.width} /Height ${photo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${photo.bytes.length} >>\nstream\n`,
        ),
        photo.bytes,
        bytes('\nendstream'),
      ]),
    );
  }

  const output: Uint8Array[] = [bytes('%PDF-1.4\n')];
  let offset = output[0]!.length;
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(offset);
    const head = bytes(`${index + 1} 0 obj\n`);
    const tail = bytes('\nendobj\n');
    output.push(head, body, tail);
    offset += head.length + body.length + tail.length;
  });

  const xrefOffset = offset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const value of offsets) xref += `${String(value).padStart(10, '0')} 00000 n \n`;
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  output.push(bytes(xref));
  return concatBytes(output);
}
