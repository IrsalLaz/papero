import type { HElement, Options } from 'docx-preview';
import { type PageFrame, pageSlices, sectionFrame } from './page-slices';

export interface DocxPage {
  png: Blob;
  /** Pixels. */
  width: number;
  height: number;
  /** The page width in PDF points, so export keeps Word's paper size. */
  widthPt: number;
}

/** Pages are drawn at twice the CSS size, about 192 dpi: sharp text without huge images. */
const SCALE = 2;
/** Sections are measured small; only the bottom edge of their content is needed. */
const MEASURE_SCALE = 0.25;
/** Content further down a single section is cut off (about 20 A4 pages). */
const MAX_SECTION_HEIGHT = 22_000;
const PT_PER_PX = 72 / 96;

/** docx-preview frames sections like a print preview; pages need only the white sheet. */
const PAGE_STYLE = `
.docx-wrapper { background: transparent !important; padding: 0 !important; display: block !important; }
.docx-wrapper > section.docx { margin: 0 !important; box-shadow: none !important; }`;

/**
 * Renders a .docx into page images, entirely on this device (PRD F03).
 *
 * docx-preview builds HTML; the strict CSP blocks the inline styles it relies on, so the HTML is
 * built in a detached document and drawn through an SVG image, where the styles do apply.
 */
export async function renderDocx(
  data: Blob,
  onPage?: (pageNumber: number) => void,
): Promise<DocxPage[]> {
  const { parseAsync, renderDocument } = await import('docx-preview');
  const inert = document.implementation.createHTMLDocument('');
  const options: Partial<Options> = {
    // Data URLs: an SVG image cannot load blob URLs for pictures and fonts.
    useBase64URL: true,
    // Where Word recorded its own page breaks, follow them.
    ignoreLastRenderedPageBreak: false,
    renderComments: false,
    renderChanges: false,
    h: (node) => build(inert, node),
  };
  const nodes = await renderDocument(await parseAsync(data, options), options);

  const styles = nodes
    .filter((node) => node.nodeName === 'STYLE')
    .map((node) => node.textContent ?? '')
    .join('\n');
  const wrapper = nodes.find(
    (node): node is Element => node instanceof Element && node.classList.contains('docx-wrapper'),
  );
  const sections = wrapper ? [...wrapper.children].filter((el) => el.tagName === 'SECTION') : [];

  const pages: DocxPage[] = [];
  for (const section of sections) {
    const style = (section as HTMLElement).style;
    const frame = sectionFrame(style.width, style.minHeight);
    const markup = sectionMarkup(section, styles);
    const contentHeight = await measureHeight(markup, frame.width);
    for (const top of pageSlices(contentHeight, frame.height)) {
      pages.push(await drawPage(markup, frame, top));
      onPage?.(pages.length);
    }
  }
  return pages;
}

/** docx-preview's element factory, creating nodes in `doc` instead of the live document. */
function build(doc: Document, node: HElement | Node | string): Node {
  if (typeof node === 'string') return doc.createTextNode(node);
  if (node instanceof Node) return node;
  const { ns, tagName, className, style, children, ...props } = node;
  if (tagName === '#fragment') {
    const fragment = doc.createDocumentFragment();
    for (const child of children ?? []) fragment.appendChild(build(doc, child));
    return fragment;
  }
  if (tagName === '#comment') return doc.createComment(String(children?.[0] ?? ''));

  const element = ns ? doc.createElementNS(ns, tagName) : doc.createElement(tagName);
  if (className) element.setAttribute('class', className);
  if (typeof style === 'string') element.setAttribute('style', style);
  else if (style) Object.assign((element as HTMLElement).style, style);
  for (const [key, value] of Object.entries(props)) {
    if (value !== undefined) Reflect.set(element, key, value);
  }
  for (const child of children ?? []) element.appendChild(build(doc, child));
  return element;
}

function sectionMarkup(section: Element, styles: string): string {
  const doc = section.ownerDocument;
  const root = doc.createElement('div');
  root.className = 'docx-wrapper';
  const style = doc.createElement('style');
  style.textContent = styles + PAGE_STYLE;
  root.append(style, section.cloneNode(true));
  return new XMLSerializer().serializeToString(root);
}

/** An SVG showing `height` CSS pixels of the section from `top`, drawn at `scale`. */
function svg(markup: string, width: number, top: number, height: number, scale: number): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(width * scale)}" ` +
    `height="${Math.round(height * scale)}" viewBox="0 ${top} ${width} ${height}">` +
    `<foreignObject x="0" y="0" width="${width}" height="${MAX_SECTION_HEIGHT}">${markup}` +
    '</foreignObject></svg>'
  );
}

async function drawSvg(source: string, background?: string): Promise<HTMLCanvasElement> {
  const image = new Image();
  // A data URL, not a blob URL: Chrome taints the canvas for a foreignObject SVG from a blob URL,
  // and the pixels must be read back.
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(image, 0, 0);
  return canvas;
}

/** The section's height in CSS pixels: the lowest painted row of its white sheet. */
async function measureHeight(markup: string, width: number): Promise<number> {
  const canvas = await drawSvg(svg(markup, width, 0, MAX_SECTION_HEIGHT, MEASURE_SCALE));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas unavailable');
  const {
    data,
    width: columns,
    height: rows,
  } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let last = 0;
  for (let row = rows - 1; row >= 0 && last === 0; row--) {
    for (let column = 0; column < columns; column++) {
      if ((data[(row * columns + column) * 4 + 3] ?? 0) > 0) {
        last = row + 1;
        break;
      }
    }
  }
  canvas.width = 0;
  return last / MEASURE_SCALE;
}

async function drawPage(markup: string, frame: PageFrame, top: number): Promise<DocxPage> {
  const canvas = await drawSvg(svg(markup, frame.width, top, frame.height, SCALE), '#ffffff');
  try {
    const png = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('encode failed'))),
        'image/png',
      ),
    );
    return { png, width: canvas.width, height: canvas.height, widthPt: frame.width * PT_PER_PX };
  } finally {
    canvas.width = 0;
  }
}
