// pdf.js draws the pages. It loads with the first PDF: half a megabyte, with its worker.
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { PX_PER_POINT, type Size } from './view';

export type Pdf = { doc: PDFDocumentProxy; title: string | undefined; sizes: Size[] };

export async function openPdf(url: string): Promise<Pdf> {
  const [pdfjs, { default: worker }] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  const doc = await pdfjs.getDocument({ data: await res.arrayBuffer() }).promise;
  const [{ info }, sizes] = await Promise.all([
    doc.getMetadata(),
    Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1).then((p) => p.getViewport({ scale: 1 })))),
  ]);
  return { doc, title: (info as { Title?: string }).Title, sizes: sizes.map((v) => ({ w: v.width, h: v.height })) };
}

const drawing = new WeakMap<HTMLCanvasElement, RenderTask>();

/** Draws page `n` (from 0) `cssWidth` px wide, sharp on a high-density screen. */
export async function drawPage(pdf: Pdf, n: number, canvas: HTMLCanvasElement, cssWidth: number): Promise<void> {
  const page = await pdf.doc.getPage(n + 1);
  drawing.get(canvas)?.cancel(); // not before the await: two calls must never draw on one canvas at once
  const viewport = page.getViewport({ scale: (cssWidth / pdf.sizes[n].w) * devicePixelRatio });
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const task = page.render({ canvas, viewport });
  drawing.set(canvas, task);
  try {
    await task.promise;
  } catch (e) {
    if ((e as Error).name !== 'RenderingCancelledException') throw e;
  }
}

/** A page's size on screen at a scale. */
export const pageSize = (page: Size, scale: number): Size => ({ w: page.w * scale * PX_PER_POINT, h: page.h * scale * PX_PER_POINT });
