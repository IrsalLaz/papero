export type FileKind = 'pdf' | 'image' | 'docx' | 'heic' | 'unsupported';

/** PRD F01: larger files still import, but the user is warned about speed. */
export const LARGE_FILE_BYTES = 50 * 1024 * 1024;

/** PRD F01: larger documents still import, but the user is warned about speed. */
export const LARGE_DOCUMENT_PAGES = 100;

/** Value for `<input type="file" accept>`. */
export const ACCEPTED_FILE_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.pdf',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.heic',
  '.heif',
  '.docx',
].join(',');

const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const DOCX_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** Classifies by MIME type first, then by extension because some systems leave `type` empty. */
export function classifyFile(file: Pick<File, 'name' | 'type'>): FileKind {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();

  if (type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (IMAGE_MIME_TYPES.has(type) || /\.(jpe?g|png|webp)$/.test(name)) return 'image';
  if (type === 'image/heic' || type === 'image/heif' || /\.hei[cf]$/.test(name)) return 'heic';
  if (type === DOCX_MIME_TYPE || name.endsWith('.docx')) return 'docx';
  return 'unsupported';
}
