import type { PDFDocumentProxy } from 'pdfjs-dist';
import { describe, expect, it, vi } from 'vitest';
import { PasswordCancelledError } from '@/core/pdf/open-pdf';
import { LARGE_DOCUMENT_PAGES, LARGE_FILE_BYTES } from './classify-file';
import { type ImportDeps, importFiles } from './import-files';

const fakePdf = {} as PDFDocumentProxy;

function makeDeps(overrides: Partial<ImportDeps> = {}): ImportDeps {
  return {
    openPdf: vi.fn(async () => ({ pdf: fakePdf })),
    readPageSizes: vi.fn(async () => [
      { width: 595, height: 842 },
      { width: 842, height: 595 },
    ]),
    readImageSize: vi.fn(async () => ({ width: 1200, height: 1600 })),
    renderDocx: vi.fn(async () => [
      { png: new Blob(['1']), width: 1632, height: 2112, widthPt: 612 },
      { png: new Blob(['2']), width: 1632, height: 2112, widthPt: 612 },
    ]),
    decodeHeic: vi.fn(async () => new Blob(['jpeg'], { type: 'image/jpeg' })),
    registerSource: vi.fn(),
    ...overrides,
  };
}

function file(name: string, type = '', size?: number): File {
  const result = new File(['x'], name, { type });
  if (size !== undefined) Object.defineProperty(result, 'size', { value: size });
  return result;
}

const options = { existingPageCount: 0, requestPassword: async () => null };

describe('importFiles', () => {
  it('creates one page per PDF page and one per image, in file order', async () => {
    const deps = makeDeps();
    const { pages, issues } = await importFiles(
      [file('a.pdf', 'application/pdf'), file('b.jpg', 'image/jpeg')],
      options,
      deps,
    );

    expect(issues).toEqual([]);
    expect(pages.map((page) => page.source)).toEqual([
      expect.objectContaining({ kind: 'pdf', pageIndex: 0, width: 595, height: 842 }),
      expect.objectContaining({ kind: 'pdf', pageIndex: 1, width: 842, height: 595 }),
      expect.objectContaining({ kind: 'image', width: 1200, height: 1600 }),
    ]);
    expect(deps.registerSource).toHaveBeenCalledTimes(2);
    expect(new Set(pages.map((page) => page.id)).size).toBe(3);
  });

  it('reports unsupported formats without importing them', async () => {
    const { pages, issues } = await importFiles([file('data.xlsx')], options, makeDeps());

    expect(pages).toEqual([]);
    expect(issues).toEqual([{ kind: 'unsupported', fileName: 'data.xlsx' }]);
  });

  it('turns each Word page into an image page that keeps its print size', async () => {
    const onConvertProgress = vi.fn();
    const deps = makeDeps({
      renderDocx: vi.fn(async (_file, onPage) => {
        onPage?.(1);
        return [{ png: new Blob(['1']), width: 1632, height: 2112, widthPt: 612 }];
      }),
    });

    const { pages, issues } = await importFiles(
      [file('surat.docx')],
      { ...options, onConvertProgress },
      deps,
    );

    expect(pages.map((page) => page.source)).toEqual([
      expect.objectContaining({ kind: 'image', width: 1632, height: 2112, dpi: 192 }),
    ]);
    expect(issues).toEqual([{ kind: 'docx-converted', fileName: 'surat.docx' }]);
    expect(onConvertProgress).toHaveBeenCalledWith('surat.docx', 1);
  });

  it('reports a Word file that cannot be converted as unreadable', async () => {
    const deps = makeDeps({
      renderDocx: vi.fn(async () => {
        throw new Error('not a zip');
      }),
    });

    const { issues } = await importFiles([file('rusak.docx')], options, deps);

    expect(issues).toEqual([{ kind: 'unreadable', fileName: 'rusak.docx' }]);
  });

  it('imports HEIC photos where the browser decodes them, and explains otherwise', async () => {
    const decoded = await importFiles([file('foto.heic')], options, makeDeps());
    expect(decoded.pages).toHaveLength(1);
    expect(decoded.issues).toEqual([]);

    const deps = makeDeps({
      decodeHeic: vi.fn(async () => {
        throw new Error('unsupported');
      }),
    });
    const refused = await importFiles([file('IMG_0001.HEIC')], options, deps);
    expect(refused.pages).toEqual([]);
    expect(refused.issues).toEqual([{ kind: 'heic-unsupported', fileName: 'IMG_0001.HEIC' }]);
  });

  it('reports a cancelled password prompt separately from unreadable files', async () => {
    const deps = makeDeps({
      openPdf: vi.fn(async () => {
        throw new PasswordCancelledError();
      }),
      readImageSize: vi.fn(async () => {
        throw new Error('decode failed');
      }),
    });

    const { pages, issues } = await importFiles(
      [file('rahasia.pdf'), file('rusak.png')],
      options,
      deps,
    );

    expect(pages).toEqual([]);
    expect(issues).toEqual([
      { kind: 'password-cancelled', fileName: 'rahasia.pdf' },
      { kind: 'unreadable', fileName: 'rusak.png' },
    ]);
  });

  it('asks for a password by file name and keeps it with the source for export', async () => {
    const requestPassword = vi.fn(async () => 'secret');
    const deps = makeDeps({
      openPdf: vi.fn(async (_bytes, ask) => ({
        pdf: fakePdf,
        password: (await ask('required')) ?? undefined,
      })),
    });

    await importFiles([file('kontrak.pdf')], { ...options, requestPassword }, deps);

    expect(requestPassword).toHaveBeenCalledWith('kontrak.pdf', 'required');
    expect(deps.registerSource).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'pdf', name: 'kontrak.pdf', password: 'secret' }),
    );
  });

  it('still imports large files but warns about them', async () => {
    const { pages, issues } = await importFiles(
      [file('besar.jpg', 'image/jpeg', LARGE_FILE_BYTES + 1)],
      options,
      makeDeps(),
    );

    expect(pages).toHaveLength(1);
    expect(issues).toEqual([{ kind: 'large-file', fileName: 'besar.jpg' }]);
  });

  it('warns once when the document grows past the page limit', async () => {
    const deps = makeDeps();
    const nearLimit = { ...options, existingPageCount: LARGE_DOCUMENT_PAGES - 1 };

    const first = await importFiles([file('a.pdf')], nearLimit, deps);
    expect(first.issues).toEqual([{ kind: 'large-document', pageCount: LARGE_DOCUMENT_PAGES + 1 }]);

    const pastLimit = { ...options, existingPageCount: LARGE_DOCUMENT_PAGES + 1 };
    const second = await importFiles([file('b.pdf')], pastLimit, deps);
    expect(second.issues).toEqual([]);
  });
});
