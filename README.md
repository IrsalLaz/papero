# pdf-scan-like

A web app for tidying up photographed or scanned documents, signing them, and exporting them as PDF or images. **Everything runs in your browser**: your files are never uploaded to a server.

> `pdf-scan-like` is a working name; the product name is not final yet.

## What it does

- **Opens** PDF (including password-protected ones), Word (.docx), JPG, PNG, WEBP, and HEIC files. Several files can be combined into one document.
- **Tidies up photos automatically**: when you add a photo of a document, it is cropped to the paper's edges and given the Paper filter.
- **Fixes the page**: crop, perspective correction (with automatic edge detection), rotate, straighten a tilted photo, and position the page on A4, F4, or Letter paper.
- **Cleans up the colours** with the Original, Paper, White, Black & white, and Grey filters, plus brightness and contrast.
- **Makes a document look scanned** with grain, dust specks, a slight tilt, and a light blur.
- **Annotates**: text, pen, highlighter, and whiteout.
- **Signs**: draw a signature or upload a photo of one. Its white background is removed automatically, and you can save it on your device for later.
- **Manages pages**: reorder, duplicate, and delete pages, with undo and redo.
- **Exports** to PDF (A4, F4, Letter, or the original size) or to JPG/PNG. A multi-page image export downloads as a ZIP file.

The interface is available in Indonesian and English and works on both phones and desktops.

## Privacy

- Files are read straight from your device, processed in memory, and the result is downloaded back to your device.
- The server only hosts the app itself; no backend ever receives your documents.
- All fonts, scripts, and libraries are hosted with the app, so nothing is loaded from third-party CDNs.
- A Content Security Policy only allows network connections to the app's own origin.

## How to use it

1. **Open files.** Click **Choose files** or drag files onto the page. Use **Add files** to append more files to the same document.
2. **Pick a page** in the page strip, then choose a tool from the toolbar:

   | Tool | Shortcut | Use it to |
   | --- | --- | --- |
   | Crop | `C` | Drag the corners to cut away the edges, with a free or fixed aspect ratio |
   | Perspective | `P` | Drag four corners to the paper's edges, or use **Detect edges**, to straighten a photo taken at an angle |
   | Rotate | `R` | Rotate in 90° steps, or straighten a slightly tilted photo |
   | Filter | `F` | Choose a colour filter and adjust brightness and contrast |
   | Scan effect | `S` | Make the page look like it came out of a scanner |
   | Annotate | `T` | Add text, write with the pen, highlight, or cover something with whiteout |
   | Signature | `G` | Draw or upload a signature, then place it on the page |
   | Position | `L` | Set the margin and how the page fits on the paper (also in the page menu) |

   Most tools offer **Apply to all pages**. Click **Done** or press `Esc` to close a tool.
3. **Manage pages** from the page strip: drag a thumbnail (or long-press it on a touch screen) to reorder pages, or open its menu to move, duplicate, or delete it.
4. **Export.** Click **Export** (or press `Ctrl+S`), choose PDF or images, the paper size, orientation, and quality, then click **Download**.

### Keyboard shortcuts

| Keys | Action |
| --- | --- |
| `Ctrl+Z` / `Ctrl+Shift+Z` or `Ctrl+Y` | Undo / redo |
| `Ctrl+S` | Open the export dialog |
| `Page Up` / `Page Down` | Previous / next page |
| `Alt+↑` / `Alt+↓` | Move the selected page earlier / later |
| `Delete` | Delete the selected page, or the selected annotation while annotating |
| `Esc` | Deselect an annotation, or close the active tool |

On a Mac, use `Cmd` instead of `Ctrl`.

### Good to know

- **Vector quality is kept.** PDF pages with no crop, perspective, filter, or scan effect are copied as they are, so their text stays sharp and selectable. Edited pages and pages with the scan effect are exported as images.
- **Word files are converted previews.** Layout and fonts may differ slightly from Word. For an exact result, save the file as a PDF from Word first.
- **HEIC photos** open in browsers that can read them (Safari). In other browsers, convert them to JPG first. On an iPhone, go to Settings › Camera › Formats › Most Compatible.
- **Exporting a password-protected PDF** produces a file without a password.

## Running it locally

Requires Node.js 22.13 or later (Node.js 24 LTS recommended). pnpm runs through `npx`, so it does not need to be installed globally.

```bash
npx -y pnpm@12.16.1 install
npx -y pnpm@12.16.1 dev        # http://localhost:5173
```

To try the production build, which is what users get (including its Content Security Policy):

```bash
npx -y pnpm@12.16.1 build
npx -y pnpm@12.16.1 preview    # http://localhost:4173
```

To open the app on a phone on the same Wi-Fi network, add `--host` (for example, `npx -y pnpm@12.16.1 dev --host`), then open the "Network" address shown in the terminal.

## Hosting

`pnpm build` produces a static site in `dist/` that can be hosted anywhere, such as Cloudflare Pages, Vercel, or Netlify.

- The Content Security Policy is added to `index.html` at build time.
- `frame-ancestors` does not work in a `<meta>` tag, so set it as an HTTP header on your host: `Content-Security-Policy: frame-ancestors 'none'`.
- `img-src` allows `data:` URLs: Word pages are drawn from SVG images, and Chrome only lets the app read those pixels when the SVG comes from a data URL. Data URLs never make a network request.

## License

Not decided yet.
