const UNSAFE_CHARACTERS = /[\\/:*?"<>|]+/g;
const MAX_LENGTH = 100;

/** A file name without extension that every OS accepts, derived from a source file's name. */
export function baseFileName(name: string | undefined, fallback: string): string {
  const printable = [...(name ?? '')].filter((char) => char.charCodeAt(0) >= 32).join('');
  const cleaned = printable
    .replace(/\.[^.]+$/, '')
    .replace(UNSAFE_CHARACTERS, '-')
    .replace(/\s+/g, ' ')
    .trim()
    // Windows rejects names that end in a dot or space.
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, MAX_LENGTH)
    .trim();
  return cleaned || fallback;
}

/** Numbered entry names so pages sort correctly: scan-01.jpg … scan-12.jpg. */
export function pageFileName(
  base: string,
  index: number,
  total: number,
  extension: string,
): string {
  const digits = Math.max(2, String(total).length);
  return `${base}-${String(index + 1).padStart(digits, '0')}.${extension}`;
}
