import { describe, expect, it } from 'vitest';
import { buildInventoryPdf, type SheetItem } from '../src/data/inventoryPdf';

const pdfText = (bytes: Uint8Array) => Buffer.from(bytes).toString('latin1');

describe('inventory sheet PDF', () => {
  it('lists names and serials, draws checkboxes, and embeds pictures', () => {
    const items: SheetItem[] = [
      {
        name: 'Double bed',
        serialNumber: 'SN-123',
        room: 'Room 2 - Osu hostel',
        category: 'Furniture',
        photo: { bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), width: 400, height: 300 },
      },
      { name: 'Fan (broken) [left]', serialNumber: null, room: 'Room 3 - Osu hostel', category: null },
    ];
    const pdf = buildInventoryPdf(items, 'Generated 24 Dec 2026');
    const text = pdfText(pdf);
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(text).toContain('(Double bed)');
    expect(text).toContain('(Serial: SN-123)');
    expect(text).toContain('(Serial: none)');
    expect(text).toContain('(Fan \\(broken\\) [left])');
    expect(text).toContain(' re S'); // checkbox outline
    expect(text).toContain('/Subtype /Image');
    expect(text).toContain('/Im0 Do');
    expect(text).toContain('/Count 1');
  });

  it('spreads many items across pages with a valid xref table', () => {
    const items: SheetItem[] = Array.from({ length: 30 }, (_, index) => ({
      name: `Item ${index + 1}`,
      serialNumber: null,
      room: null,
      category: null,
    }));
    const pdf = buildInventoryPdf(items, 'Generated 24 Dec 2026');
    const text = pdfText(pdf);
    expect(text.match(/\/Type \/Page\b/g)).toHaveLength(3);
    expect(text).toContain('/Count 3');

    const xrefAt = Number(text.match(/startxref\n(\d+)/)?.[1]);
    expect(text.slice(xrefAt, xrefAt + 4)).toBe('xref');
    expect(text).toContain('0000000000 65535 f');
  });
});
