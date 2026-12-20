<img src="public/favicon.svg" alt="White folded-paper logo with a green folded corner on a dark blue square" width="72">

# Papero

**Scan. Clean. Sign. Done.**

Everything you need to make your documents look better, all in one place. Clean, edit, sign, and export your documents directly in your browser. **Your files never leave your device.**

| Before                                                                             | After                                                                           |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| ![A photo of a letter lying at an angle on a wooden table](docs/images/before.png) | ![The same letter, cropped, straightened and evenly lit](docs/images/after.png) |

_The photo on the left becomes the page on the right as soon as you add it. The letter is made up._

## Main features

- **Opens** PDF (including password-protected ones), Word (.docx), JPG, PNG, WEBP, and HEIC files. Several files can be combined into one document.
- **Works on several documents at once**: start a new document at any time and switch between them, each with its own pages and undo history.
- **Compares before and after**: one switch shows the page as you uploaded it, next to the edited result.
- **Zooms in** up to 400%, also while cropping, annotating, or signing.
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

### 1. Open your files

Click **Choose files** or drag files onto the page. Photos of a document are cropped, straightened, and cleaned up automatically; a notification lets you undo that.

![The start screen with the file picker](docs/images/start.png)

Use **Add files** in the top bar to append more files to the document that is open.

### 2. Edit a page

Pick a page in the page strip, then choose a tool from the toolbar:

| Tool        | Shortcut | Use it to                                                                                                |
| ----------- | -------- | -------------------------------------------------------------------------------------------------------- |
| Crop        | `C`      | Drag the corners to cut away the edges, with a free or fixed aspect ratio                                |
| Perspective | `P`      | Drag four corners to the paper's edges, or use **Detect edges**, to straighten a photo taken at an angle |
| Rotate      | `R`      | Rotate in 90° steps, or straighten a slightly tilted photo                                               |
| Filter      | `F`      | Choose a colour filter and adjust brightness and contrast                                                |
| Scan effect | `S`      | Make the page look like it came out of a scanner                                                         |
| Annotate    | `T`      | Add text, write with the pen, highlight, or cover something with whiteout                                |
| Signature   | `G`      | Draw or upload a signature, then place it on the page                                                    |
| Position    | `L`      | Set the margin and how the page fits on the paper (also in the page menu)                                |

Filter, Scan effect, Rotate, and Position can be applied to all pages at once. Click **Done** or press `Esc` to close a tool.

**Perspective:** put the four corners on the edges of the paper.

![The perspective tool with a handle on each corner of the paper](docs/images/perspective.png)

**Filter:** each option shows a preview of your own page.

![The filter panel with five previews](docs/images/filter.png)

**Signature:** draw one or upload a photo of one, then drag it into place.

![A signature being placed on the page](docs/images/signature.png)

### 3. Check the result

- **Before / After**, at the top right of the page, switches between the page as you uploaded it and the edited result. It is off on pages without edits, and while a tool that draws on the page is open.
- **Zoom**, at the top left, goes from fit to 400%. You can also pinch, or hold `Ctrl` and scroll. Click the percentage to fit the page on screen again.

![A page at 300% zoom](docs/images/zoom.png)

### 4. Manage pages

- **Delete** a page with the bin on its thumbnail, or press `Delete`. A notification lets you undo it.
- **Reorder** pages by dragging a thumbnail (long-press it on a touch screen).
- Open the page menu (**⋮**) below the page to move or duplicate it.

### 5. Export

Click **Export** (or press `Ctrl+S`), choose PDF or images, the paper size, orientation, and quality, then click **Download**. The file size is shown before you download.

![The export dialog](docs/images/export.png)

### 6. Work on several documents

Click **New document** to start over at the upload screen without losing the current document. **My documents** lists everything that is open in this tab. On a phone, tap the arrow at the top left to get to the list and its **New document** button.

![The list of documents](docs/images/documents.png)

Documents only live in this browser tab: **closing or reloading it removes them**, so export first.

### On a phone

The same tools sit at the bottom of the screen, within reach of your thumb.

<img src="docs/images/phone.png" alt="The editor on a phone" width="280">

### Keyboard shortcuts

| Keys                                  | Action                                                                |
| ------------------------------------- | --------------------------------------------------------------------- |
| `Ctrl+Z` / `Ctrl+Shift+Z` or `Ctrl+Y` | Undo / redo                                                           |
| `Ctrl+S`                              | Open the export dialog                                                |
| `Page Up` / `Page Down`               | Previous / next page                                                  |
| `Alt+↑` / `Alt+↓`                     | Move the selected page earlier / later                                |
| `B`                                   | Switch between before and after                                       |
| `+` / `-` / `0`                       | Zoom in / zoom out / fit to screen                                    |
| `Ctrl` + scroll                       | Zoom in or out at the cursor                                          |
| `Delete`                              | Delete the selected page, or the selected annotation while annotating |
| `Esc`                                 | Deselect an annotation, or close the active tool                      |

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

`pnpm build` produces a static site in `dist/` that can be hosted anywhere, such as Cloudflare, Vercel, or Netlify. The repository is set up for Cloudflare's free plan (`wrangler.jsonc` and `public/_headers`); the steps are in [docs/deploy-plan.md](docs/deploy-plan.md) (in Indonesian).

- The Content Security Policy is added to `index.html` at build time.
- `frame-ancestors` does not work in a `<meta>` tag, so it has to be an HTTP header: `Content-Security-Policy: frame-ancestors 'none'`. `public/_headers` sets it on Cloudflare; set it yourself on other hosts.
- Serve `/assets/*` with `Cache-Control: public, max-age=31536000, immutable`, as `public/_headers` does. Open tabs rely on it to keep working after you deploy a new version.
- `img-src` allows `data:` URLs: Word pages are drawn from SVG images, and Chrome only lets the app read those pixels when the SVG comes from a data URL. Data URLs never make a network request.

## License

Not decided yet.
