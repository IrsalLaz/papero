import { describe, expect, it } from 'vitest';
import { baseFileName, pageFileName } from './file-names';

describe('baseFileName', () => {
  it.each([
    ['laporan-tugas.pdf', 'laporan-tugas'],
    ['Foto KTP.final.jpeg', 'Foto KTP.final'],
    ['a/b\\c:d*e?.png', 'a-b-c-d-e-'],
    ['  spasi   ganda .pdf', 'spasi ganda'],
    ['tanpa-ekstensi', 'tanpa-ekstensi'],
    ['...pdf', 'dokumen'],
    ['', 'dokumen'],
    [undefined, 'dokumen'],
  ])('turns %j into %j', (name, expected) => {
    expect(baseFileName(name, 'dokumen')).toBe(expected);
  });

  it('caps very long names', () => {
    expect(baseFileName(`${'a'.repeat(300)}.pdf`, 'dokumen')).toHaveLength(100);
  });
});

describe('pageFileName', () => {
  it('pads numbers so files sort in page order', () => {
    expect(pageFileName('scan', 0, 3, 'jpg')).toBe('scan-01.jpg');
    expect(pageFileName('scan', 99, 120, 'png')).toBe('scan-100.png');
    expect(pageFileName('scan', 4, 120, 'png')).toBe('scan-005.png');
  });
});
