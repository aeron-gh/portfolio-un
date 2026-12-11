---
sidebar_position: 16
title: Document Viewer
---

# Document Viewer

A copy of **Papers 50.2**, the document viewer Ubuntu 26.04 ships as "Document Viewer" (package
`papers 50.2-0ubuntu0.1`). Labels, sizes and rules come from its source (`pps-window.blp`,
`pps-document-view.blp`, `pps-view.c`, `papers.css`) and libadwaita 1.9. The pages are drawn by
[pdf.js](https://mozilla.github.io/pdf.js/), Mozilla's PDF reader.

| File | Job |
| --- | --- |
| `DocumentViewer.svelte` | The window: start, loading and error pages, the sidebar, the pages, menus and keys |
| `view.ts` | Sizing and zoom steps, where each page sits, which page is current, the window title |
| `pdf.ts` | Loads pdf.js on demand, opens a file and draws a page into a canvas |

## What works, and what is greyed out

| Works | Greyed out, and why |
| --- | --- |
| Opening a PDF from the desktop, Files, or **Open…** (Ctrl+O) through the file chooser | **Print…**, **Fullscreen**, **Present as Slideshow**, **Sign Digitally…** |
| Thumbnails in the sidebar; F9 or the button hides it | **Open With…**, **Save As…**, **Document Properties** |
| The page entry and "of N"; n, p, Ctrl+Page Up/Down, Ctrl+Home/End | **Continuous**, **Dual**, **Odd Pages Left**, **Right to Left**, **Rotate** (shown in their default state) |
| Zoom in and out (+, -, the round buttons), Ctrl+0, and w, f, a for the fit modes | Find, the outline, annotations: not built yet |
| Night Mode (Ctrl+I) and **Open a Copy** | **Keyboard Shortcuts**, **Help**, **About** |

## Behaviour worth knowing

- **Titles.** The window takes the PDF's own title when it has one: `Sample Document – Resume.pdf`. Without one it is
  just the file name. Like Papers, it drops endings such as `.doc` and prefixes such as `Microsoft Word - `.
- **Sizing.** A document opens in "automatic" mode: a portrait page fills the width, a landscape page fits whole.
  Pages sit 12px apart. Each zoom step is ×1.2 and leaves automatic mode; **Fit Automatically** appears and brings it
  back. The largest zoom is the one Papers allows with its 200 MB page cache.
- **The sidebar** is shown when the window is wider than 720px, and floats over the pages below that. The page entry
  hides at 540px and less.
- **One document per window.** Open… in a window that shows a document opens a new window, as Papers does.
- **Your resume.** When `public/resume.pdf` exists, `Resume.pdf` sits on the desktop and opens here.

## Size

pdf.js is large: about 132 KB, plus a 378 KB worker (a script that runs in the background). Both load only when the
first PDF opens, never at start. The window itself is under 6 KB.
