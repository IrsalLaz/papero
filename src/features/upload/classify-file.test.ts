import { describe, expect, it } from 'vitest';
import { classifyFile } from './classify-file';

describe('classifyFile', () => {
  it.each([
    ['tugas.pdf', 'application/pdf', 'pdf'],
    ['SCAN.PDF', '', 'pdf'],
    ['foto.jpg', 'image/jpeg', 'image'],
    ['foto.jpeg', '', 'image'],
    ['layar.png', 'image/png', 'image'],
    ['gambar.webp', '', 'image'],
    ['iphone.HEIC', '', 'heic'],
    ['iphone.heif', 'image/heif', 'heic'],
    [
      'surat.docx',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'docx',
    ],
    ['surat-lama.doc', 'application/msword', 'unsupported'],
    ['data.xlsx', '', 'unsupported'],
    ['catatan.txt', 'text/plain', 'unsupported'],
  ])('classifies %s (%s) as %s', (name, type, expected) => {
    expect(classifyFile({ name, type })).toBe(expected);
  });
});
